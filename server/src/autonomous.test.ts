import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {createApp} from './app.js';
import {db} from './db.js';
import {one,rows,write} from './intelligenceStore.js';
import {inspectPage} from './crawlEvidence.js';
import {discoverBusinesses} from './discovery.js';
import {requestSearch} from './intelligenceProviders.js';
import {analysisSchema,groundAnalysis} from './optimization.js';
import {parseAnalysis} from './aiResponse.js';
import {sameArea} from './scope.js';

const keys=['services','locations','projects','cases','questions','expertise','identity-consistency','clarity','accessibility','structured-data','internal-linking'];
function fixture(url:string,name='Copper Ridge',verified=true){
  const passage=`${name}. Roof repair and Roof replacement. Serving Austin, Texas homeowners. public@example.com`;
  const claim=(value:string,excerpt=passage)=>({value,url,excerpt,confidence:'high'});
  const analysis={identity:claim(name),services:[claim('Roof repair'),claim('Roof replacement')],areas:verified?[claim('Austin, Texas')]:[],customers:[],contacts:[claim('public@example.com')],differentiators:[],conflicts:[],
    assessments:keys.map(key=>({key,status:key==='services'?'Improvement opportunity':'Insufficient evidence',problem:'The service page does not explain the next step.',why:'Customers need a clear request process.',work:'Add the supported contact address next to the service information.',difficulty:'Low',priority:'High',confidence:'high',evidence:[{url,excerpt:passage}],required:['CMS access'],materials:[{kind:'service content',content:'Contact public@example.com to ask about roof repair.'}]}))};
  const page=inspectPage(url,{status:200,headers:{},body:''},`<title>${name}</title><h1>${name}</h1><p>${passage}</p>`,false);
  return {analysis,page};
}
test('exact areas[1].value regression, malformed neighboring fields and incomplete JSON retain supported evidence',()=>{
  assert.equal(sameArea('Los Angeles, California','Los Angeles CA'),true);assert.equal(sameArea('Portland OR','Portland ME'),false);assert.equal(sameArea('Austin TX','Austin IL'),false);assert.equal(sameArea('Austin, Texas','Austin'),true);
  const {analysis,page}=fixture('https://regression.example/');
  const long=Array.from({length:35},(_,i)=>'Community '+i).join(', ');
  page.text+=' Serving '+long;
  analysis.areas.push({value:long,url:page.url,excerpt:'Serving '+long,confidence:'high'});
  const original=analysisSchema.safeParse(analysis);assert.equal(original.success,false);
  if(!original.success)assert.ok(original.error.issues.some(i=>i.path.join('.')==='areas.1.value'&&i.code==='too_big'));
  const result=groundAnalysis({...analysis,customers:[null,{value:42}],contacts:'bad array'},[page]);
  assert.equal(result.eligible,true);assert.equal(result.areas.length,36);assert.equal(result.areas.at(-1)?.value,'Community 34');
  assert.ok(result.areas.every(c=>c.excerpt==='Serving '+long||c.excerpt===analysis.areas[0].excerpt));assert.ok(result.warnings.length);
  const salvaged=groundAnalysis(parseAnalysis(JSON.stringify(analysis).slice(0,-40)),[page]);
  assert.equal(salvaged.identity?.value,'Copper Ridge');assert.equal(salvaged.services.length,2);
  const malformed=groundAnalysis({...analysis,assessments:[{key:'services',status:'Invented enum'}],identity:{...analysis.identity,confidence:'unknown'}},[page]);
  assert.equal(malformed.identity?.confidence,'medium');assert.equal(malformed.assessments.length,11);assert.equal(malformed.assessments[0].status,'Insufficient evidence');
});

test('authorized lifecycle survives absent browsers, concurrent sessions, shared multiple services, budgets and persisted recovery',async t=>{
  process.env.OPENAI_API_KEY='fixture-never-live';
  let paid=0,analysisCalls=0,searches=0,crawls=0,mode='normal',malformed=0;
  const original=globalThis.fetch;
  const app=createApp(async(url)=>{crawls++;const {page}=fixture(url,url.includes('north')?'North Peak':url.includes('uncertain')?'Uncertain':'Copper Ridge');if(url.includes('uncertain')||url.includes('public-proof'))page.text=page.text.replace('Serving Austin, Texas homeowners.','Office: Austin, Texas.');if(url.includes('authority.gov'))page.links.push('https://public-proof.example/');return {url,score:85,pages:[page],findings:[],identity:{companyName:page.companyName},limitations:[]} as any;},
    (raw,_deps,onReserved)=>discoverBusinesses(raw,{search:requestSearch,transport:async()=>({status:200,headers:{},body:'<body>Copper Ridge North Peak Uncertain</body>'})},onReserved));
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{globalThis.fetch=original;server.close();server.closeAllConnections();db.close();delete process.env.OPENAI_API_KEY;});
  t.mock.method(globalThis,'fetch',async(url:any,init?:RequestInit)=>{
    assert.equal(url,'https://api.openai.com/v1/responses','Development must never call live providers');paid++;
    const b=JSON.parse(String(init?.body));
    let answer:string;
    if(!b.tools){analysisCalls++;const pages=JSON.parse(b.input.split('Website sources: ')[1]),page=pages[0];answer=mode==='malformed'&&malformed++===0?'malformed provider JSON':JSON.stringify(fixture(page.url,page.title,!page.url.includes('uncertain')&&(!page.url.includes('public-proof')||pages.length>1)).analysis);if(page.url.includes('uncertain')||page.url.includes('public-proof'))answer=answer.replaceAll('Serving Austin, Texas homeowners.','Office: Austin, Texas.');}
    else if(String(b.input).startsWith('Independent business discovery'))answer=JSON.stringify({businesses:[['Copper Ridge','copper'],['North Peak','north'],['Uncertain','uncertain']].map(([business_name,host])=>({business_name,website:`https://${host}.example/`,source_urls:[`https://${host}.example/`]}))});
    else {searches++;
      if(mode==='credits')return Response.json({error:{code:'insufficient_quota'}},{status:429});
      if(mode==='rate'&&searches===1)return Response.json({error:{code:'rate_limit_exceeded'}},{status:429,headers:{'Retry-After':'0'}});
      if(mode==='timeout'&&searches===1)throw new Error('Fixture provider timeout; completion unknown');
      answer='No providers recommended in this successful response.';
    }
    return Response.json({status:'completed',model:b.model,usage:{input_tokens:100,output_tokens:100},output:[...(b.tools?[{type:'web_search_call',status:'completed'}]:[]),{type:'message',content:[{type:'output_text',text:answer,annotations:[]}]}]});
  });
  const root='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api';
  // Poll with fresh local connections, including when CPU-heavy fixtures outlast
  // the test server's keep-alive window. Provider requests remain fully mocked.
  const call=async(path:string,body?:unknown)=>{const r=await original(root+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json','Connection':'close'},body:JSON.stringify(body)});const data=await r.json();assert.ok(r.ok,JSON.stringify(data));if(path==='/research'){const saved=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.'+data.id)!.value);delete saved.measurementPlan;delete saved.holisticResearch;write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(saved),'research.operation.'+data.id);}return data;};
  const wait=async(id:string)=>{for(let n=0;n<600;n++){const op=await call('/research/'+id);if(['complete','partially_complete','paused'].includes(op.phase))return op;await new Promise(r=>setTimeout(r,10));}throw Error('Research stuck');};
  const start=await call('/research',{kind:'find',industry:'Roofing',location:'Austin',maxBudget:1});
  await Promise.all([call('/research/'+start.id+'/authorize',{approved:true,maxBudget:1}),call('/research/'+start.id+'/authorize',{approved:true,maxBudget:1})]);
  // Nothing polls or advances the workflow while the server performs work.
  await new Promise(r=>setTimeout(r,350));let op=await wait(start.id);
  assert.equal(op.phase,'partially_complete');assert.equal(op.results.length,3);assert.equal(op.results.filter((r:any)=>r.confirmed).length,2);
  assert.equal(searches,10,'verified businesses share the requested market questions');assert.equal(analysisCalls,3);assert.equal(crawls,4);
  assert.equal(op.groups.length,1);assert.equal(op.groups[0].versionIds.length,10);
  for(const business of op.results.filter((r:any)=>r.confirmed)){assert.equal(business.visibility.count,10);assert.equal(business.visibility.recommendationRate,0);assert.equal(business.visibility.mentionRate,0);assert.equal(business.optimizationPlan.opportunities.length,1);}
  assert.ok(op.exceptions.some((e:any)=>e.name==='Uncertain'));assert.ok(op.tasks.some((t:any)=>t.state==='review'));assert.ok(op.events.some((e:any)=>/shared AI searches/.test(e.message)));
  const before=paid;await call('/research/'+op.id);await call('/research/'+op.id+'/authorize',{approved:true,maxBudget:1});await wait(op.id);assert.equal(paid,before,'Continue reuses completed results');
  const tiny=await call('/research',{kind:'analyze',website:'https://budget.example/',maxBudget:.001});
  await call('/research/'+tiny.id+'/authorize',{approved:true,maxBudget:.001});op=await wait(tiny.id);assert.equal(op.phase,'partially_complete');assert.match(op.error,/Research budget exhausted/);
  assert.equal(op.committed,0);assert.equal(op.counts.analyzed,0);assert.ok(op.tasks.some((t:any)=>t.state==='review'&&/research budget/i.test(t.error??'')));
  const tinyCrawls=crawls;
  await call('/research/'+tiny.id+'/authorize',{approved:true,maxBudget:1});op=await wait(tiny.id);assert.equal(op.phase,'complete');assert.equal(op.results[0].visibility.count,20);assert.equal(crawls,tinyCrawls,'Increasing the budget reuses the completed website crawl');
  // Persisted legacy operation with successful crawl continues without rediscovery or re-crawl.
  const legacy=await call('/research',{kind:'analyze',website:'https://legacy.example/',maxBudget:1});
  for(let n=0;n<100;n++){if((await call('/research/'+legacy.id)).phase==='confirmation')break;await new Promise(r=>setTimeout(r,10));}
  const crawlBefore=crawls;mode='credits';await call('/research/'+legacy.id+'/authorize',{approved:true,maxBudget:1});op=await wait(legacy.id);assert.equal(op.phase,'partially_complete');assert.match(op.error,/billing|configuration/i);assert.equal(crawls,crawlBefore);
  mode='normal';await call('/research/'+legacy.id+'/authorize',{approved:true,maxBudget:1});op=await wait(legacy.id);assert.equal(op.phase,'complete','Known billing rejection can resume after credits are restored');
  mode='rate';searches=0;
  const rate=await call('/research',{kind:'analyze',website:'https://rate.example/',maxBudget:1});await call('/research/'+rate.id+'/authorize',{approved:true,maxBudget:1});op=await wait(rate.id);
  assert.equal(op.phase,'complete');assert.equal(searches,21);assert.equal(op.results[0].visibility.count,20);assert.ok(op.tasks.some((task:any)=>task.attempts===2));
  mode='timeout';searches=0;
  const timeout=await call('/research',{kind:'analyze',website:'https://timeout.example/',maxBudget:1});await call('/research/'+timeout.id+'/authorize',{approved:true,maxBudget:1});op=await wait(timeout.id);
  assert.equal(op.phase,'partially_complete');assert.equal(op.results[0].visibility.count,19);assert.equal(op.searches.failures.length,1);
  const timeoutPaid=paid;await call('/research/'+timeout.id+'/authorize',{approved:true,maxBudget:1});await wait(timeout.id);assert.equal(paid,timeoutPaid,'Uncertain timeout is never automatically repeated');
  mode='malformed';const analysisBefore=analysisCalls;
  const repair=await call('/research',{kind:'analyze',website:'https://repair.example/',maxBudget:1});await call('/research/'+repair.id+'/authorize',{approved:true,maxBudget:1});op=await wait(repair.id);
  assert.equal(op.phase,'complete');assert.equal(analysisCalls-analysisBefore,2);assert.equal(op.analysisRuns.length,2);assert.ok(op.events.some((e:any)=>e.message.includes('Repairing malformed analysis')));
  write('UPDATE intelligence_limits SET daily=10');write("UPDATE intelligence_providers SET budget=10 WHERE provider='openai'");
  mode='normal';const publicProof=await call('/research',{kind:'analyze',website:'https://public-proof.example/',maxBudget:1});
  write('UPDATE prospects SET notes=? WHERE id=?','Discovery claims awaiting operator confirmation: '+JSON.stringify({source_urls:['https://authority.gov/company']}),publicProof.items[0].id);
  await call('/research/'+publicProof.id+'/authorize',{approved:true,maxBudget:1});op=await wait(publicProof.id);
  assert.equal(op.phase,'complete',JSON.stringify({error:op.error,tasks:op.tasks}));assert.equal(op.results[0].confirmed,true);assert.ok(op.tasks.some((task:any)=>task.stage==='targeted public-source verification'&&task.state==='complete'));
  assert.equal(rows("SELECT * FROM provider_usage WHERE reserved<=0").length,0);
  // A restart reclaims queued work, and successful answers are never repeated.
  mode='normal';const saved=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.'+start.id)!.value);saved.phase='measuring';
  write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(saved),'research.operation.'+start.id);
  write("UPDATE research_jobs SET state='running',owner='previous-process' WHERE operation_id=?",start.id);
  const savedPaid=paid;createApp();op=await wait(start.id);assert.equal(op.phase,'partially_complete');assert.equal(paid,savedPaid);
});
