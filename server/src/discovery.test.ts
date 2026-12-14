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
  const deps={transport,search:async()=>{calls++;return {model:'test-model',complete:true,searches:1,answer:JSON.stringify({businesses:[business,business,{...business,website:'http://127.0.0.1/'}]}),citations:['https://actual.example/'],input:100,output:100,reported:null};}};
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
test('candidate validation rejects invented source URLs, unsafe URLs, private DNS and inaccessible sites',async()=>{
  const data=[business,{...business,website:'http://169.254.169.254/'},{...business,website:'https://user:pass@actual.example/'},{...business,website:'https://invented.example/',source_urls:['https://invented.example/']}];
  let checks=0;
  const results=await validateCandidates(JSON.stringify({businesses:data}),['https://actual.example/'],10,async()=>{checks++;return transport();});
  assert.equal(results.length,1);assert.equal(checks,1);
  assert.equal((await validateCandidates(JSON.stringify({businesses:[business]}),['https://actual.example/'],10,async()=>({status:302,headers:{location:'http://localhost'},body:''}))).length,0);
  assert.throws(()=>selectAddress([{address:'127.0.0.1',family:4}]),/Non-public/);
  assert.throws(()=>selectAddress([{address:'8.8.8.8',family:4},{address:'10.0.0.1',family:4}]),/Non-public/);
});
test('OpenAI discovery uses bounded Responses web search with source inclusion and no retries',async()=>{
  setup();const original=globalThis.fetch;let calls=0;
  globalThis.fetch=(async(url,options)=>{calls++;assert.equal(url,'https://api.openai.com/v1/responses');const body=JSON.parse(String(options?.body));assert.equal(body.max_tool_calls,1);assert.equal(body.max_output_tokens,1024);assert.equal(body.tool_choice,'required');assert.equal(body.store,false);assert.deepEqual(body.include,['web_search_call.action.sources']);return new Response(JSON.stringify({status:'completed',output:[{type:'web_search_call',status:'completed',action:{sources:[{url:'https://actual.example/'}]}},{type:'message',content:[{type:'output_text',text:'{}'}]}],usage:{input_tokens:100,output_tokens:20}}));}) as typeof fetch;
  try{const r=await requestSearch('openai','test-model','Discover businesses',1024,true);assert.deepEqual(r.citations,['https://actual.example/']);assert.equal(calls,1);}finally{globalThis.fetch=original;delete process.env.OPENAI_API_KEY;}
});
