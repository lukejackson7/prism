import test from 'node:test';
import assert from 'node:assert/strict';
process.env.DATABASE_PATH=':memory:';
const {db,migrateCore}=await import('./db.js');
const {initProspects}=await import('./prospects.js');
const {initIntelligence,intelligenceSettings}=await import('./intelligence.js');
const {discoveryEstimate,discoverBusinesses,validateCandidates,prepareMarket}=await import('./discovery.js');
const {evidence}=await import('./intelligenceStore.js');
const {requestSearch}=await import('./intelligenceProviders.js');
const {selectAddress}=await import('./crawlNetwork.js');
const {normalize,providerFailure}=await import('./intelligenceProviders.js');
const {newDiagnostics,readDiscoveryDiagnostics,parseDiscovery,sourceKey}=await import('./discovery.js');
const row=(sql:string,...args:unknown[])=>db.prepare(sql).get(...args) as Record<string,any>;
migrateCore();initProspects();initIntelligence();
const request={industry:'Roofing',location:'Austin',service:'Roof repair',count:10};
const business={business_name:'Actual Roofing',website:'https://actual.example/',industry:'Roofing',geographic_service_area:'Austin',observed_services:['Roof repair'],source_urls:['https://actual.example/']};
const transport=async()=>({status:200,headers:{},body:'<html><body>Actual Roofing provides roof repair in Austin</body></html>'});
function setup(){
  process.env.OPENAI_API_KEY='test-only-no-real-requests';
  db.prepare("UPDATE intelligence_providers SET enabled=1,model='test-model',pricing_confirmed=1,input_rate=1,output_rate=2,search_rate=.01,tokens=1024,budget=2 WHERE provider='openai'").run();
}
test('discovery rejects missing key, unconfirmed pricing, missing approval and stale quotes without spending',async()=>{
  delete process.env.OPENAI_API_KEY;assert.throws(()=>discoveryEstimate(request),/OPENAI_API_KEY/);setup();
  db.prepare("UPDATE intelligence_providers SET pricing_confirmed=0 WHERE provider='openai'").run();assert.throws(()=>discoveryEstimate(request),/pricing/);setup();
  await assert.rejects(()=>discoverBusinesses(request),/true/);
  const quote=discoveryEstimate(request);
  db.prepare('UPDATE intelligence_limits SET daily=3 WHERE id=1').run();
  await assert.rejects(()=>discoverBusinesses({...request,approved:true,token:quote.token}),/expired/);
  assert.equal(row('SELECT count(*) n FROM provider_usage').n,0);
  db.prepare('UPDATE intelligence_limits SET daily=2 WHERE id=1').run();
});
test('safe sourced discovery, persistent deduplication, shared budgets, caching and visibility isolation',async()=>{
  setup();let calls=0;
  const deps={transport,search:async()=>{calls++;return {model:'test-model',complete:true,searches:1,answer:JSON.stringify({businesses:[business,business,{...business,website:'http://127.0.0.1/'}]}),citations:['https://actual.example/'],sources:['https://actual.example/'],input:100,output:100,reported:null};}};
  const quote=discoveryEstimate(request);assert.equal(quote.allowed,true);assert.ok(quote.estimate>0);
  const result=await discoverBusinesses({...request,approved:true,token:quote.token},deps);
  assert.equal(result.status,'discovered');assert.equal(calls,1);
  const candidates=db.prepare('SELECT * FROM discovery_queue').all() as Record<string,any>[];assert.equal(candidates.length,1);
  const payload=JSON.parse(candidates[0].payload);assert.deepEqual(payload.service_categories,[]);assert.equal(payload.location,'');assert.equal(payload.discovery_confidence,'Website-supported identity');
  assert.equal(evidence(result.market_id).length,0,'discovery must never become visibility evidence');
  assert.ok(intelligenceSettings().usage[0].committed>=quote.estimate);
  const equivalent={...request,industry:' roofing ',location:'AUSTIN'};
  const cachedQuote=discoveryEstimate(equivalent);assert.equal(cachedQuote.estimate,0);
  assert.equal((await discoverBusinesses({...equivalent,approved:true,token:cachedQuote.token},deps)).cached,true);assert.equal(calls,1);
  const second={...request,count:25};const next=discoveryEstimate(second);
  await discoverBusinesses({...second,approved:true,token:next.token},deps);assert.equal(calls,2);assert.equal(row('SELECT count(*) n FROM discovery_queue').n,1);
  db.prepare('UPDATE intelligence_limits SET daily=.001 WHERE id=1').run();
  const blocked=discoveryEstimate({...request,count:50});assert.equal(blocked.allowed,false);
  await assert.rejects(()=>discoverBusinesses({...request,count:50,approved:true,token:blocked.token},deps),/budget/);assert.equal(calls,2);
  db.prepare('UPDATE intelligence_limits SET daily=2 WHERE id=1').run();
  const a=prepareMarket('Roofing','Austin','Roof repair'),b=prepareMarket('Roofing','Austin','Roof repair');assert.deepEqual(a,b);
});
test('failures and interrupted requests retain reservations and are never retried automatically',async()=>{
  setup();const fields={...request,location:'Dallas'};let calls=0;
  const q=discoveryEstimate(fields);
  const deps={transport,search:async()=>{calls++;throw new Error('network interrupted');}};
  const result=await discoverBusinesses({...fields,approved:true,token:q.token},deps);
  assert.equal(result.status,'failed');assert.equal(result.reserved,q.estimate);assert.equal(result.estimated,null);
  const again=discoveryEstimate(fields);await discoverBusinesses({...fields,approved:true,token:again.token},deps);assert.equal(calls,1);
  db.prepare("UPDATE provider_responses SET status='pending' WHERE id=?").run(result.id);initIntelligence();
  assert.equal(row('SELECT status FROM provider_responses WHERE id=?',result.id).status,'interrupted');
  assert.equal(row('SELECT reserved FROM provider_usage WHERE run_id=?',result.id).reserved,q.estimate);
});
test('candidate validation retains incomplete source evidence for review and rejects unsafe URLs and redirects',async()=>{
  const data=[business,{...business,website:'http://169.254.169.254/'},{...business,website:'https://user:pass@actual.example/'},{...business,website:'https://invented.example/',source_urls:['https://invented.example/']}];
  let checks=0;
  const results=await validateCandidates(JSON.stringify({businesses:data}),['https://actual.example/'],10,async()=>{checks++;return transport();});
  assert.equal(results.length,2);assert.equal(checks,2);assert.equal(results[1].discovery_confidence,'Unverified candidate');assert.deepEqual(results[1].source_urls,[]);
  assert.equal((await validateCandidates(JSON.stringify({businesses:[business]}),['https://actual.example/'],10,async()=>({status:302,headers:{location:'http://localhost'},body:''}))).length,0);
  assert.throws(()=>selectAddress([{address:'127.0.0.1',family:4}]),/Non-public/);
  assert.throws(()=>selectAddress([{address:'8.8.8.8',family:4},{address:'10.0.0.1',family:4}]),/Non-public/);
});
test('OpenAI discovery uses bounded Responses web search with source inclusion and no retries',async()=>{
  setup();const original=globalThis.fetch;let calls=0;
  globalThis.fetch=(async(url,options)=>{calls++;assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(String(options?.body));assert.equal(body.max_tool_calls,3);assert.equal(body.max_output_tokens,1024);assert.equal(body.tool_choice,'required');assert.equal(body.store,false);assert.deepEqual(body.include,['web_search_call.action.sources']);return new Response(JSON.stringify({status:'completed',output:[{type:'web_search_call',status:'completed',action:{sources:[{url:'https://actual.example/'}]}},{type:'message',content:[{type:'output_text',text:'{}'}]}],usage:{input_tokens:100,output_tokens:20}}));}) as typeof fetch;
  try{const r=await requestSearch('openai','test-model','Discover businesses',1024,true);assert.deepEqual(r.sources,['https://actual.example/']);assert.deepEqual(r.citations,[]);assert.equal(calls,1);}finally{globalThis.fetch=original;delete process.env.OPENAI_API_KEY;}
});

test('real Responses search sources remain separate from inline citations and preserve incomplete output',()=>{
  const r=normalize('openai','gpt-6-luna',{status:'completed',model:'gpt-6-luna',output:[
    {type:'web_search_call',status:'completed',action:{type:'search',sources:[{url:'https://directory.example/austin'},{url:'https://directory.example/austin'}]}},
    {type:'web_search_call',status:'failed'},
    {type:'message',content:[{type:'output_text',text:JSON.stringify({businesses:[business]}),annotations:[{type:'url_citation',url:'https://actual.example/'}]}]}
  ],usage:{input_tokens:250,output_tokens:200}});
  assert.equal(r.complete,true);assert.equal(r.searches,1);
  assert.deepEqual(r.sources,['https://directory.example/austin']);assert.deepEqual(r.citations,['https://actual.example/']);
  assert.match(r.rawOutput!,/web_search_call/);
  assert.equal(normalize('openai','gpt-6-luna',{status:'incomplete',output:[{type:'message',content:[{type:'output_text',text:'{"businesses":['}]}]}).complete,false);
});

test('directory discovery, normalized source paths, safe redirects and partial failures retain reviewable candidates',async()=>{
  const directory='https://www.directory.example/austin/roofers/?utm_source=search';
  assert.equal(sourceKey(directory),sourceKey('http://directory.example/austin/roofers#results'));
  assert.notEqual(sourceKey(directory),sourceKey('https://directory.example/unrelated'));
  const entries=[{...business,source_urls:['http://directory.example/austin/roofers']},
    {...business,business_name:'Unavailable Roofing',website:'https://unavailable.example/',source_urls:[]},
    {...business,business_name:'Blocked Roofing',website:'https://blocked.example/'},
    {business_name:'Missing website'}];
  const d=newDiagnostics(),visited:string[]=[];
  const results=await validateCandidates(JSON.stringify({businesses:entries}),[directory],10,async url=>{
    visited.push(url);
    if(url.includes('unavailable'))throw new Error('Connection timed out');
    if(url.includes('blocked'))return {status:302,headers:{location:'http://127.0.0.1/'},body:''};
    if(url==='https://actual.example/')return {status:301,headers:{location:'https://www.actual.example/home'},body:''};
    return transport();
  },d);
  assert.equal(results.length,2);assert.equal(results[0].website,'https://www.actual.example/home');
  assert.deepEqual(results[0].source_urls,[directory]);assert.equal(results[1].discovery_confidence,'Unverified candidate');
  assert.match(results[1].validation_note,/accessibility/);assert.equal(d.rawCandidates,4);assert.equal(d.parsed,3);assert.equal(d.rejected,2);
  assert.equal(visited.some(u=>u.includes('127.0.0.1')),false);assert.match(d.details.find(p=>p.name==='Blocked Roofing')!.reason,/Unsafe/);
});

test('common JSON wrappers, arrays and trailing commas parse without rewriting string values',()=>{
  assert.equal(parseDiscovery('```JSON\n'+JSON.stringify({businesses:[business]})+'\n```').length,1);
  assert.equal(parseDiscovery(JSON.stringify([business])).length,1);
  assert.deepEqual(parseDiscovery('Here are results: {"businesses":[{"business_name":"Comma, } text",},],} End.'),[{business_name:'Comma, } text'}]);
  assert.throws(()=>parseDiscovery('No JSON here'),/invalid JSON/);
  assert.throws(()=>parseDiscovery('{"results":[]}'),/business list/);
});

test('empty and malformed discovery persist paid output and diagnostic reasons, and retries require fresh approval and budgets',async()=>{
  setup();const fields={...request,location:'Empty fixture city'};let calls=0;
  const deps={transport,search:async()=>{calls++;return {model:'test-model',complete:true,searches:1,answer:'{"businesses":[]}',citations:[],sources:['https://directory.example/'],input:100,output:30,reported:null};}};
  const q=discoveryEstimate(fields);assert.equal(q.maxSearchCalls,3);assert.ok(q.estimate>=.03);
  const first=await discoverBusinesses({...fields,approved:true,token:q.token},deps);
  assert.equal(first.status,'discovered');assert.equal(first.diagnostics.category,'empty_results');assert.equal(first.diagnostics.apiSucceeded,true);
  assert.equal(readDiscoveryDiagnostics(first.id)!.rawCandidates,0);assert.equal(first.answer,'{"businesses":[]}');
  const retry={...fields,retryOf:first.id},fresh=discoveryEstimate(retry);assert.ok(fresh.estimate>0);assert.notEqual(fresh.token,q.token);
  await assert.rejects(()=>discoverBusinesses({...retry,approved:true,token:q.token},deps),/expired/);
  await assert.rejects(()=>discoverBusinesses({...retry,token:fresh.token},deps),/true/);assert.equal(calls,1);
  db.prepare('UPDATE intelligence_limits SET daily=.001 WHERE id=1').run();
  assert.equal(discoveryEstimate(retry).allowed,false);
  await assert.rejects(()=>discoverBusinesses({...retry,approved:true,token:discoveryEstimate(retry).token},deps),/budget/);assert.equal(calls,1);
  db.prepare('UPDATE intelligence_limits SET daily=2 WHERE id=1').run();
  const next=discoveryEstimate(retry);
  const failed=await discoverBusinesses({...retry,approved:true,token:next.token},{transport,search:async()=>{calls++;return {...await deps.search(),answer:'{"businesses":['};}});
  assert.equal(failed.status,'failed');assert.equal(failed.diagnostics.category,'invalid_format');assert.equal(failed.answer,'{"businesses":[');assert.ok(failed.reserved>0);
  const noSearchFields={...fields,location:'No search fixture'};
  const noSearch=await discoverBusinesses({...noSearchFields,approved:true,token:discoveryEstimate(noSearchFields).token},{transport,search:async()=>({...await deps.search(),searches:0})});
  assert.equal(noSearch.diagnostics.category,'failed_web_search');assert.equal(noSearch.diagnostics.webSearchExecuted,false);
});

test('provider failures distinguish authentication, credits, rate limits, model access and configuration',()=>{
  assert.equal(providerFailure(401).category,'invalid_credentials');
  assert.equal(providerFailure(429,'insufficient_quota').category,'insufficient_credits');
  assert.equal(providerFailure(429).category,'unknown_429');assert.equal(providerFailure(429,'rate_limit_exceeded').category,'rate_limit');
  assert.equal(providerFailure(404).category,'unsupported_model');
  assert.equal(providerFailure(400).category,'provider_configuration');
});

test('malformed successful HTTP responses retain raw output separately from authentication or search success',async()=>{
  setup();const original=globalThis.fetch;
  globalThis.fetch=(async()=>new Response('malformed provider response',{status:200})) as typeof fetch;
  try{
    await assert.rejects(()=>requestSearch('openai','test-model','Fixture',1024,true),(e:any)=>{
      assert.equal(e.category,'invalid_format');assert.equal(e.response.apiSucceeded,true);assert.equal(e.response.rawOutput,'malformed provider response');return true;
    });
  }finally{globalThis.fetch=original;}
});

test('discovery saves the precise sanitized 429 error and request ID without automatically repeating the paid request',async()=>{
  setup();const original=globalThis.fetch;let calls=0;
  const secret=process.env.OPENAI_API_KEY!;
  globalThis.fetch=(async()=>{calls++;return Response.json({error:{code:'project_spend_limit_exceeded',type:'insufficient_quota',message:'Project spending limit reached; credential '+secret}},{status:429,headers:{'x-request-id':'req_saved_fixture','retry-after':'60'}});}) as typeof fetch;
  try{
    const fields={...request,location:'429 diagnostics fixture'};
    const q=discoveryEstimate(fields);
    const result=await discoverBusinesses({...fields,approved:true,token:q.token},{search:requestSearch,transport});
    assert.equal(result.status,'failed');assert.equal(result.diagnostics.category,'spend_limit');assert.equal(result.diagnostics.apiSucceeded,false);assert.equal(result.diagnostics.webSearchExecuted,false);
    const saved=readDiscoveryDiagnostics(result.id)!;assert.equal(saved.providerError?.code,'project_spend_limit_exceeded');assert.equal(saved.providerError?.requestId,'req_saved_fixture');assert.equal(saved.providerError?.retryAfterSeconds,60);
    assert.equal(JSON.stringify(saved).includes(secret),false);assert.equal(result.error.includes(secret),false);assert.equal(calls,1);assert.equal(result.reserved,q.estimate);
    const cached=discoveryEstimate(fields);await discoverBusinesses({...fields,approved:true,token:cached.token},{search:requestSearch,transport});assert.equal(calls,1);
    const legacy={...saved,category:'rate_limit',providerError:undefined};
    db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)').run('discovery.diagnostics.99999',JSON.stringify(legacy));
    assert.equal(readDiscoveryDiagnostics(99999)!.category,'unknown_429');assert.match(readDiscoveryDiagnostics(99999)!.message,/older saved request lacks/);
  }finally{globalThis.fetch=original;}
});
