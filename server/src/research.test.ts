import {historicalResearch} from '../../scripts/historical-research-fixture.js';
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
import {groundAnalysis} from './optimization.js';

test('Home research persists partial results, enforces approval and budgets, shares searches, and protects report review',async t=>{
  let audits=0,paid=0,discovery=0,failSearches=false;
  const app=createApp(async(url)=>{
    audits++;if(url.includes('failed'))throw new Error('Fixture site unavailable');
    const single=url.includes('single'),name=single?'Single Fixture':'Copper Ridge',service=single?'Drain cleaning':'Roof repair',area=single?'Boston':'Austin';
    const text=`${name}. ${service}. Serving ${area} homeowners. public@copper.example`;
    const claim=(value:string)=>({value,url,excerpt:text,confidence:'high'});
    const source={identity:claim(name),services:[claim(service)],areas:[claim(area)],customers:[],contacts:[],differentiators:[],conflicts:[],assessments:[]};
    return {score:75,pages:[{url,text,title:name}],analysisSource:source,analysis:groundAnalysis(source,[{url,text,title:name}]),findings:[{key:'title',label:'Page title',status:'Confirmed issue',recommendation:'Add a title',detail:'Missing title',urls:[url]},
      {key:'services',label:'Services',status:'Needs review',recommendation:'Confirm scope',detail:'Roof repair services',urls:[url]}],
      identity:{companyName:'Copper Ridge',contactEmails:['public@copper.example'],phones:[],evidence:[{url,companyName:'Copper Ridge',services:['Roof repair services'],locations:['Serving Austin']}]},limitations:['Limited sample']} as any;
  },(raw,_deps,onReserved)=>discoverBusinesses(raw,{search:requestSearch,transport:async()=>({status:200,headers:{},body:'<body>Copper Ridge and Failed Business provide roof repair in Austin</body>'})},onReserved));
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.close();server.closeAllConnections();db.close();});
  const root='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api',localFetch=globalThis.fetch;
  const call=async(path:string,body?:unknown,method=body===undefined?'GET':'POST')=>{
    const response=await localFetch(root+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    return historicalResearch(path,{status:response.status,...await response.json()});
  };
  const waitFor=async(id:string,phase:string)=>{for(let n=0;n<100;n++){const op=await call('/research/'+id);if(op.phase===phase||phase==='complete'&&op.phase==='partially_complete')return op;await new Promise(r=>setTimeout(r,10));}throw new Error('Research did not reach '+phase);};
  const cfg=(await call('/intelligence/settings')).providers.find((p:any)=>p.provider==='openai');
  assert.equal(cfg.model,'gpt-6-luna');assert.equal(cfg.input_rate,.1);assert.equal(cfg.output_rate,.5);assert.equal(cfg.search_rate,.01);assert.equal(cfg.verified_at,'2026-12-14');assert.match(cfg.pricing_source,/developers.openai.com/);
  assert.equal((await call('/intelligence/settings')).limits,undefined);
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
    if(!isDiscovery&&(paid===3||failSearches))return new Response('{}',{status:429});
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
  assert.equal(op.results[0].visibility.count,0);assert.equal(op.results[0].visibility.score,null);assert.equal(op.results[0].visibility.recommendationRate,null);
  assert.equal(op.results[0].measurement.label,'Awaiting business confirmation');assert.ok(op.results[0].proposedServices.length);
  const tight=await call('/research',{kind:'find',industry:'Roofing',location:'Austin',maxBudget:.001});
  const tightDiscovery=await call('/research/'+tight.id+'/estimate',{});
  await call('/research/'+tight.id+'/approve',{approved:true,token:tightDiscovery.token});await waitFor(tight.id,'confirmation');
  const confirmed=[{id:first,business_name:'Copper Ridge',industry:'Roofing',location:'Austin',services:['Roof repair']},{id:failed,business_name:'Failed Business',industry:'Roofing',location:'Austin',services:['Roof repair']}];
  await call('/research/'+tight.id+'/confirm',{businesses:confirmed});
  const tightVisibility=await call('/research/'+tight.id+'/estimate',{});assert.equal(tightVisibility.allowed,false);
  assert.equal((await call('/research/'+tight.id+'/approve',{approved:true,token:tightVisibility.token})).status,400);assert.equal(paid,1);
  assert.equal((await call('/research/'+op.id+'/approve',{approved:true,token:q.token})).status,400);
  const businesses=[{id:first,business_name:'Copper Ridge',industry:'Roofing',location:'Austin',services:['Roof repair']},{id:failed,business_name:'Failed Business',industry:'Roofing',location:'Austin',services:['Roof repair']}];
  assert.equal((await call('/research/'+op.id+'/confirm',{businesses:[{...businesses[0],id:9999}]})).status,400);
  const ready=await call('/research/'+op.id+'/confirm',{businesses});assert.equal(ready.phase,'visibility_approval');assert.equal(ready.results.find((r:any)=>r.id===first).measurement.label,'Ready to measure');assert.equal(ready.results.find((r:any)=>r.id===failed).confirmed,false);
  q=await call('/research/'+op.id+'/estimate',{});assert.equal(q.quotes.length,4);assert.equal(q.allowed,true);
  assert.ok(q.quotes.every((r:any)=>!r.query.includes('Copper Ridge')));
  await call('/intelligence/settings',{daily:.001,per_run:1},'PUT');
  assert.equal((await call('/research/'+op.id+'/estimate',{})).allowed,true);assert.equal(paid,1);
  await call('/intelligence/settings',{daily:2,per_run:1},'PUT');q=await call('/research/'+op.id+'/estimate',{});
  await call('/research/'+op.id+'/approve',{approved:true,token:q.token});op=await waitFor(op.id,'complete');
  assert.equal(paid,5,'Two businesses share four search calls, not eight');assert.equal(op.searches.successful,3);
  assert.equal(op.searches.failures.length,1);assert.match(op.searches.failures[0].error,/429/);
  assert.equal(op.searches.processed,4);
  assert.equal(op.results.find((r:any)=>r.id===failed).visibility.recommendations,0);
  assert.equal(op.results.find((r:any)=>r.id===failed).visibility.recommendationRate,null);
  assert.equal(op.results.find((r:any)=>r.id===first).measurement.label,'Measurement partially complete');assert.equal(op.results.find((r:any)=>r.id===failed).visibility.count,0);
  assert.equal(op.results.find((r:any)=>r.id===first).visibility.count,3);assert.match(op.error,/unsuccessful/);assert.ok(op.committed>0);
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
  assert.equal((await call('/research/'+op.id+'/resume',{})).phase,'visibility_approval');assert.equal(paid,5);
  db.prepare("UPDATE market_runs SET requested_at='2020-01-01',cache_key=cache_key||'-old-day' WHERE campaign_id=?").run(op.groups[0].campaignId);
  assert.equal((await call('/research/'+op.id+'/estimate',{})).estimate,0,'Saved failed requests never trigger automatic retries');
  // Explicit retries quote only unsuccessful requests; successful answers remain shared.
  await call('/research/'+op.id+'/retry-measurement',{});
  const retryMeasurement=await call('/research/'+op.id+'/estimate',{});
  assert.equal(retryMeasurement.quotes.filter((q:any)=>!q.cached).length,1);
  assert.ok(retryMeasurement.estimate>0);assert.equal(paid,5);
  await call('/research/'+op.id+'/approve',{approved:true,token:retryMeasurement.token});
  op=await waitFor(op.id,'complete');assert.equal(paid,6);assert.equal(op.searches.successful,4);
  assert.equal(op.results.find((r:any)=>r.id===first).visibility.count,4);
  // Historical/manual confirmation alone cannot admit an unresolved business to purchased measurements.
  const laterBusiness=saveProspect({business_name:'Later Roofing',website:'https://later.example',industry:'Roofing'});
  const laterKey='research.operation.'+op.id;
  const laterSaved=JSON.parse((db.prepare('SELECT value FROM settings WHERE key=?').get(laterKey) as any).value);
  laterSaved.items.push({id:laterBusiness});db.prepare('UPDATE settings SET value=? WHERE key=?').run(JSON.stringify(laterSaved),laterKey);
  const later=await call('/research/'+op.id+'/confirm',{businesses:[{id:laterBusiness,business_name:'Later Roofing',industry:'Roofing',location:'Austin',services:['Roof repair']}]});
  assert.equal(later.groups.length,1);assert.equal(later.results.find((r:any)=>r.id===laterBusiness).visibility.count,0);assert.equal(later.results.find((r:any)=>r.id===laterBusiness).confirmed,false);
  assert.equal((await call('/research/'+op.id+'/estimate',{})).estimate,0);assert.equal(paid,6);
  // Total provider failure is unavailable evidence, never zero visibility.
  await call('/research/'+free.id+'/confirm',{businesses:[{id:free.results[0].id,business_name:'Single Fixture',industry:'Plumbing',location:'Boston',services:['Drain cleaning']}]});
  failSearches=true;
  const failedEstimate=await call('/research/'+free.id+'/estimate',{});
  await call('/research/'+free.id+'/approve',{approved:true,token:failedEstimate.token});
  const unavailable=await waitFor(free.id,'complete');
  assert.equal(unavailable.results[0].measurement.label,'Measurement unsuccessful');
  assert.equal(unavailable.results[0].visibility.count,0);assert.equal(unavailable.results[0].visibility.recommendationRate,null);
  assert.equal(unavailable.searches.failures.length,4);
  // A later scope edit makes successful answers ineligible, rather than zero recommendations.
  db.prepare("UPDATE prospects SET service_categories='[\"Different service\"]' WHERE id=?").run(first);
  const ineligible=await call('/research/'+op.id);
  assert.equal(ineligible.results.find((r:any)=>r.id===first).measurement.label,'No eligible observations');
  assert.equal(ineligible.results.find((r:any)=>r.id===first).visibility.recommendationRate,null);
  assert.equal((await call('/intelligence/settings/openai',{...cfg,enabled:false,pricing_confirmed:true,model:'advanced-override'},'PUT')).status,200);initIntelligence();
  assert.equal((await call('/intelligence/settings')).providers.find((p:any)=>p.provider==='openai').model,'advanced-override');
  await call('/intelligence/settings/openai/preset',{});
  assert.equal((await call('/intelligence/settings')).providers.find((p:any)=>p.provider==='openai').model,'gpt-6-luna');
});
