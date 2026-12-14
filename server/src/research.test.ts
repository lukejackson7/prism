import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {createApp} from './app.js';
import {db} from './db.js';
import {prepareMarket,discoverBusinesses} from './discovery.js';
import {requestSearch} from './intelligenceProviders.js';
import {saveProspect} from './prospects.js';
import {initIntelligence} from './intelligenceStore.js';

test('Home research persists partial results, enforces approval and budgets, shares searches, and protects report review',async t=>{
  let audits=0,paid=0,discovery=0;
  const app=createApp(async(url)=>{
    audits++;if(url.includes('failed'))throw new Error('Fixture site unavailable');
    return {score:75,pages:[{url}],findings:[{key:'title',label:'Page title',status:'Confirmed issue',recommendation:'Add a title',detail:'Missing title',urls:[url]},
      {key:'services',label:'Services',status:'Needs review',recommendation:'Confirm scope',detail:'Roof repair services',urls:[url]}],
      identity:{companyName:'Copper Ridge',contactEmails:['public@copper.example'],phones:[],evidence:[{url,companyName:'Copper Ridge',services:['Roof repair services'],locations:['Serving Austin']}]},limitations:['Limited sample']} as any;
  },(raw,_deps,onReserved)=>discoverBusinesses(raw,{search:requestSearch,transport:async()=>({status:200,headers:{},body:'<body>Copper Ridge and Failed Business provide roof repair in Austin</body>'})},onReserved));
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.close();server.closeAllConnections();db.close();});
  const root='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api',localFetch=globalThis.fetch;
  const call=async(path:string,body?:unknown,method=body===undefined?'GET':'POST')=>{
    const response=await localFetch(root+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    return {status:response.status,...await response.json()};
  };
  const waitFor=async(id:string,phase:string)=>{for(let n=0;n<100;n++){const op=await call('/research/'+id);if(op.phase===phase)return op;await new Promise(r=>setTimeout(r,10));}throw new Error('Research did not reach '+phase);};
  const cfg=(await call('/intelligence/settings')).providers.find((p:any)=>p.provider==='openai');
  assert.equal(cfg.model,'gpt-6-luna');assert.equal(cfg.input_rate,.1);assert.equal(cfg.output_rate,.5);assert.equal(cfg.search_rate,.01);assert.equal(cfg.verified_at,'2026-12-14');assert.match(cfg.pricing_source,/developers.openai.com/);
  assert.equal((await call('/intelligence/settings')).limits.daily,2);
  const free=await call('/research',{kind:'analyze',website:'https://single.example'});
  assert.equal(free.status,201);assert.equal((await waitFor(free.id,'confirmation')).results[0].readiness,75);assert.equal(paid,0);
  const duplicate=await call('/research',{kind:'analyze',website:'https://www.single.example'});
  assert.equal(duplicate.results[0].id,free.results[0].id);assert.equal(audits,1);
  const missing=await call('/research',{kind:'find',industry:'Roofing',location:'Austin',maxBudget:2});
  assert.match((await call('/research/'+missing.id+'/estimate',{})).error,/OPENAI_API_KEY/);
  process.env.OPENAI_API_KEY='fixture-never-live';t.after(()=>delete process.env.OPENAI_API_KEY);
  t.mock.method(globalThis,'fetch',async(url:any,init?:RequestInit)=>{
    assert.equal(url,'https://api.openai.com/v1/responses');
    const body=JSON.parse(String(init?.body));assert.equal(body.model,'gpt-6-luna');assert.deepEqual(body.reasoning,{effort:'none'});assert.equal(body.max_tool_calls,String(body.input).startsWith('Independent business discovery')?3:1);
    paid++;const isDiscovery=String(body.input).startsWith('Independent business discovery');
    if(isDiscovery)discovery++;
    if(!isDiscovery&&paid===3)return new Response('{}',{status:429});
    return Response.json({status:'completed',model:'gpt-6-luna',usage:{input_tokens:100,output_tokens:100},output:[{type:'web_search_call',status:'completed'},
      {type:'message',content:[{type:'output_text',text:isDiscovery?JSON.stringify({businesses:[{business_name:'Copper Ridge',website:'https://copper.example/',source_urls:['https://copper.example/']},{business_name:'Failed Business',website:'https://failed.example/',source_urls:['https://failed.example/']}]}):'We recommend Copper Ridge for roof repair in Austin.',annotations:[{url:'https://copper.example/'},{url:'https://failed.example/'}]}]}]});
  });
  const tiny=await call('/research',{kind:'find',industry:'Roofing',location:'Dallas',maxBudget:.001});
  let q=await call('/research/'+tiny.id+'/estimate',{});assert.equal(q.allowed,false);
  assert.equal((await call('/research/'+tiny.id+'/approve',{approved:true,token:q.token})).status,400);assert.equal(paid,0);
  const m=prepareMarket('Roofing','Austin','Roof repair');
  const first=saveProspect({business_name:'Copper Ridge',website:'https://copper.example',industry:'Roofing',market_id:m.marketId});
  const failed=saveProspect({business_name:'Failed Business',website:'https://failed.example',industry:'Roofing',market_id:m.marketId});
  q=await call('/research/'+missing.id+'/estimate',{});assert.equal(q.allowed,true);
  assert.equal((await call('/research/'+missing.id+'/approve',{token:q.token})).status,400);assert.equal(paid,0);
  assert.equal((await call('/research/'+missing.id+'/approve',{approved:true,token:q.token})).status,202);
  let op=await waitFor(missing.id,'confirmation');assert.equal(discovery,1);assert.equal(op.results.length,2);
  assert.equal(op.results.find((r:any)=>r.id===first).readiness,75);assert.match(op.results.find((r:any)=>r.id===failed).error,/unavailable/);
  assert.equal(op.results[0].visibility.count,0);assert.equal(op.results[0].visibility.score,null);
  const tight=await call('/research',{kind:'find',industry:'Roofing',location:'Austin',maxBudget:.02});
  const tightDiscovery=await call('/research/'+tight.id+'/estimate',{});
  await call('/research/'+tight.id+'/approve',{approved:true,token:tightDiscovery.token});await waitFor(tight.id,'confirmation');
  const confirmed=[{id:first,business_name:'Copper Ridge',industry:'Roofing',location:'Austin',services:['Roof repair']},{id:failed,business_name:'Failed Business',industry:'Roofing',location:'Austin',services:['Roof repair']}];
  await call('/research/'+tight.id+'/confirm',{businesses:confirmed});
  const tightVisibility=await call('/research/'+tight.id+'/estimate',{});assert.equal(tightVisibility.allowed,false);
  assert.equal((await call('/research/'+tight.id+'/approve',{approved:true,token:tightVisibility.token})).status,400);assert.equal(paid,1);
  assert.equal((await call('/research/'+op.id+'/approve',{approved:true,token:q.token})).status,400);
  const businesses=[{id:first,business_name:'Copper Ridge',industry:'Roofing',location:'Austin',services:['Roof repair']},{id:failed,business_name:'Failed Business',industry:'Roofing',location:'Austin',services:['Roof repair']}];
  assert.equal((await call('/research/'+op.id+'/confirm',{businesses:[{...businesses[0],id:9999}]})).status,400);
  assert.equal((await call('/research/'+op.id+'/confirm',{businesses})).phase,'visibility_approval');
  q=await call('/research/'+op.id+'/estimate',{});assert.equal(q.quotes.length,2);assert.equal(q.allowed,true);
  assert.ok(q.quotes.every((r:any)=>!r.query.includes('Copper Ridge')));
  await call('/intelligence/settings',{daily:.001,per_run:1},'PUT');
  assert.equal((await call('/research/'+op.id+'/approve',{approved:true,token:q.token})).status,400);assert.equal(paid,1);
  await call('/intelligence/settings',{daily:2,per_run:1},'PUT');q=await call('/research/'+op.id+'/estimate',{});
  await call('/research/'+op.id+'/approve',{approved:true,token:q.token});op=await waitFor(op.id,'complete');
  assert.equal(paid,3,'Two businesses share two search calls, not four');assert.equal(op.searches.successful,1);
  assert.ok(op.results.every((r:any)=>r.visibility.count===1));assert.match(op.error,/unsuccessful/);assert.ok(op.committed>0);
  assert.equal(op.results.find((r:any)=>r.id===first).assessment.provisional,true);
  const p=db.prepare('SELECT contact_email FROM prospects WHERE id=?').get(first) as any;assert.equal(p.contact_email,'public@copper.example');
  const report=await call('/reports',{prospectId:first,campaignId:op.groups[0].campaignId});assert.equal(report.status,201);
  const draft=await call('/reports/'+report.id);assert.equal(draft.snapshot.uncertainReviewRequired,true);
  const body={summary:draft.snapshot.summary,plan:draft.snapshot.plan,revision:draft.revision,approve:true};
  assert.equal((await call('/reports/'+report.id,body,'PUT')).status,409);
  assert.equal((await call('/reports/'+report.id+'/pdf')).status,409);
  assert.equal((await call('/reports/'+report.id,{...body,reviewedUncertain:true},'PUT')).status,200);
  // Recover a server-interrupted measurement without granting another paid attempt.
  const key='research.operation.'+op.id,saved=JSON.parse((db.prepare('SELECT value FROM settings WHERE key=?').get(key) as any).value);
  saved.phase='measuring';db.prepare('UPDATE settings SET value=? WHERE key=?').run(JSON.stringify(saved),key);
  createApp();assert.equal((await call('/research/'+op.id)).phase,'interrupted');
  assert.equal((await call('/research/'+op.id+'/resume',{})).phase,'visibility_approval');assert.equal(paid,3);
  assert.equal((await call('/research/'+op.id+'/estimate',{})).estimate,0,'Saved failed requests never trigger automatic retries');
  assert.equal((await call('/intelligence/settings/openai',{...cfg,enabled:false,pricing_confirmed:true,model:'advanced-override'},'PUT')).status,200);initIntelligence();
  assert.equal((await call('/intelligence/settings')).providers.find((p:any)=>p.provider==='openai').model,'advanced-override');
  await call('/intelligence/settings/openai/preset',{});
  assert.equal((await call('/intelligence/settings')).providers.find((p:any)=>p.provider==='openai').model,'gpt-6-luna');
});
