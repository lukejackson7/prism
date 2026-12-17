import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type {AddressInfo} from 'node:net';
import {once} from 'node:events';
import {normalize} from './intelligenceProviders.js';

test('Search evidence requires completion and actual execution; retrieved sources alone are not citations',()=>{
  assert.equal(normalize('openai','m',{status:'completed',output:[{type:'message',content:[{type:'output_text',text:'Answer'}]}]}).searches,0);
  assert.equal(normalize('grok','m',{status:'incomplete',output:[{type:'web_search_call',status:'completed'}]}).complete,false);
  const gemini=normalize('gemini','m',{candidates:[{finishReason:'STOP',content:{parts:[{text:'Answer'}]},groundingMetadata:{
    webSearchQueries:['query'],groundingChunks:[{web:{uri:'https://cited.test'}},{web:{uri:'https://unused.test'}}],groundingSupports:[{groundingChunkIndices:[0]}]}}]});
  assert.equal(gemini.searches,1);assert.deepEqual(gemini.citations,['https://cited.test/']);
  const pp=normalize('perplexity','m',{status:'completed',output:[{type:'search_results',results:[{id:1,url:'https://one.test'},{id:2,url:'https://two.test'}]},
    {type:'message',content:[{type:'output_text',text:'Result [2]'}]}]});
  assert.equal(pp.searches,1);assert.deepEqual(pp.citations,['https://two.test/']);
  assert.equal(normalize('claude','m',{content:[{type:'web_search_tool_result',content:{type:'web_search_tool_result_error'}}]}).searches,0);
});

test('Reviewed market prompt, approved API run, reusable observations, budget limits and corrections',async(t)=>{
  process.env.DATABASE_PATH=':memory:';
  const {db}=await import('./db.js');
  const {initIntelligence,intelligenceRouter,visibilityFor}=await import('./intelligence.js');
  initIntelligence();initIntelligence();
  db.exec(`ALTER TABLE prospects ADD COLUMN aliases TEXT DEFAULT '[]';
    ALTER TABLE prospects ADD COLUMN service_categories TEXT DEFAULT '[]';
    INSERT INTO markets(id,name,industry,location) VALUES(1,'Austin roofing','roofing','Austin');`);
  const add=db.prepare("INSERT INTO prospects(business_name,website,market_id,location,aliases,service_categories) VALUES(?,?,1,?,?,?)");
  add.run('Copper Ridge Exteriors','ridge.test','Austin','["Copper Ridge"]','["metal roofs"]');
  const app=express();app.use(express.json(),intelligenceRouter);
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.close();server.closeAllConnections();db.close();});
  const root='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/intelligence';
  const localFetch=globalThis.fetch;
  const call=async(path:string,body?:unknown,method=body?'POST':'GET')=>{
    const r=await localFetch(root+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    return {status:r.status,...await r.json()};
  };
  let calls=0,fail=false;
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    calls++;
    assert.equal(url,'https://api.openai.com/v1/responses');
    assert.equal(JSON.parse(String(init.body)).tools[0].type,'web_search');
    if(fail)return new Response('{}',{status:429});
    return Response.json({status:'completed',model:'test-snapshot',usage:{input_tokens:100,output_tokens:20},output:[
      {type:'web_search_call',status:'completed'},{type:'message',content:[{type:'output_text',text:'We recommend Copper Ridge. Silver Peak is also listed.',
        annotations:[{url:'https://www.ridge.test/projects'},{url:'https://trade.test/about'}]}]}]});
  });
  const settings=await call('/settings');assert.equal(settings.limits,undefined);assert.ok(settings.providers.filter((p:{provider:string})=>['perplexity','grok'].includes(p.provider)).every((p:{enabled:boolean})=>!p.enabled));
  assert.equal(settings.providers.find((p:{provider:string})=>p.provider==='openai').model,'gpt-6-luna');
  const fields={query:'Who should I hire to install metal roofs in Austin?',service:'metal roofs',location:'Austin',intent:'Hire'};
  assert.equal((await call('/markets/1/prompts',{...fields,query:'Who competes with Copper Ridge?'})).status,400);
  const {id:versionId}=await call('/markets/1/prompts',fields);
  const input={provider:'openai',versionId};
  assert.equal((await call('/markets/1/estimate',input)).status,400);
  const oldKey=process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY='fixture';
  t.after(()=>{if(oldKey===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=oldKey;});
  const config={enabled:true,model:'fixture',tokens:256,input_rate:2,output_rate:8,search_rate:.01,budget:1,pricing_confirmed:true};
  assert.equal((await call('/settings/openai',{...config,pricing_confirmed:false},'PUT')).status,400);
  assert.equal((await call('/settings/openai',config,'PUT')).status,200);
  const quote=()=>call('/markets/1/estimate',input);
  const execute=(token:string)=>call('/markets/1/runs',{...input,approved:true,token});
  await call('/settings',{daily:.02,per_run:1},'PUT');
  let q=await quote();assert.equal(q.allowed,true);assert.equal(calls,0);
  await call('/settings',{daily:2,per_run:.01},'PUT');assert.equal((await quote()).allowed,true);
  await call('/settings',{daily:2,per_run:1},'PUT');await call('/settings/openai',{...config,budget:.01},'PUT');assert.equal((await quote()).allowed,true);
  await call('/settings/openai',config,'PUT');q=await quote();assert.equal(q.allowed,true);
  assert.equal((await call('/markets/1/runs',{...input,token:q.token})).status,400);
  const run=await execute(q.token);assert.equal(run.status,'confirmed');assert.equal(calls,1);
  assert.equal((await execute(q.token)).cached,true);
  add.run('Silver Peak','silver.test','Austin','[]','["metal roofs"]');
  add.run('Coastal Roofers','coastal.test','Houston','[]','["metal roofs"]');
  assert.equal(visibilityFor(1).score,100);assert.equal(visibilityFor(2).score,null);assert.equal(visibilityFor(3).score,null);
  assert.equal(visibilityFor(1).competitors[0].mentions,1);assert.equal(visibilityFor(1).thirdPartySources[0].host,'trade.test');
  assert.equal(calls,1);
  const manual={versionId,provider:'Google AI Mode',answer:'No company was recommended.',confirmed:false,observedAt:new Date().toISOString(),citations:[]};
  await call('/markets/1/manual',manual);assert.equal(visibilityFor(1).count,1);
  const observation={...manual,confirmed:true,answer:'Ridge details.'};
  const obs=await call('/markets/1/manual',observation);await call('/markets/1/manual',observation);
  assert.equal(visibilityFor(1).score,50);assert.equal(visibilityFor(1).count,2);
  const correction={prospectId:1,mentioned:true,recommended:false,excerpt:'Invented'};
  assert.equal((await call('/responses/'+obs.id+'/classification',correction,'PUT')).status,400);
  await call('/responses/'+obs.id+'/classification',{...correction,excerpt:'Ridge details.'},'PUT');
  assert.equal(visibilityFor(1).score,65);
  input.versionId=(await call('/markets/1/prompts',{...fields,query:'Which crews should I hire to install metal roofs in Austin?',versionId})).id;
  fail=true;q=await quote();assert.equal((await execute(q.token)).status,'failed');assert.equal(visibilityFor(1).count,2);assert.equal(calls,2);
  const records=await call('/markets/1');assert.match(records.responses[0].error,/429/);assert.equal(records.responses.at(-1).query,fields.query);
  const usage=(await call('/settings')).usage[0];assert.equal(usage.requests,2);assert.ok(usage.committed>0);assert.equal(usage.reported,null);
  // Campaigns isolate measurement periods and freeze prompt versions.
  const campaign=(await call('/markets/1/campaigns',{name:'December baseline',versionIds:[input.versionId]})).id;
  assert.equal(visibilityFor(1).count,0);assert.equal(visibilityFor(1,0).count,2);
  assert.equal((await call('/markets/1/manual',{...manual,confirmed:true})).status,400);
  const entry={...manual,versionId:input.versionId,campaignId:campaign,confirmed:true,answer:'Providers to consider:\n1. Copper Ridge - local roofing specialist.'};
  const bulk=await call('/markets/1/manual/bulk',{entries:[entry,{...entry,provider:'Gemini'}]});assert.equal(bulk.results.length,2);
  assert.equal(visibilityFor(1).count,2);assert.equal(visibilityFor(1).recommendationRate,1);
  await call('/markets/1/manual/bulk',{entries:[{...entry,answer:'Do not save partial batch'},{...entry,versionId:99999}]});
  assert.equal(visibilityFor(1).count,2);
  const oldVersion=input.versionId;
  input.versionId=(await call('/markets/1/prompts',{...fields,query:'Best metal roof installers in Austin?',versionId:oldVersion})).id;
  assert.equal((await call('/markets/1/manual',{...entry,answer:'Consider Copper Ridge.'})).status,200);
  assert.equal((await call('/markets/1/manual',{...entry,versionId:input.versionId})).status,400);
  const qBatch=await call('/markets/1/campaign-estimate',{campaignId:campaign,versionIds:[oldVersion],providers:['openai']});assert.equal(qBatch.allowed,true);
  const bad=await call('/markets/1/campaign-run',{campaignId:campaign,versionIds:[oldVersion],providers:['openai'],token:qBatch.token});assert.equal(bad.status,400);
  fail=false;
  const batchRun=await call('/markets/1/campaign-run',{campaignId:campaign,versionIds:[oldVersion],providers:['openai'],token:qBatch.token,approved:true});assert.equal(batchRun.results[0].status,'confirmed');
  const metrics=visibilityFor(1);assert.equal(metrics.byChannel.length,2);assert.equal(metrics.count,4);
  const first=metrics.observations[0];
  const corrected=await call('/responses/'+first.id+'/classification',{prospectId:1,mentioned:true,recommended:false,excerpt:first.excerpt},'PUT');assert.equal(corrected.campaignId,campaign);
  const reserved=Number(db.prepare('SELECT sum(reserved) FROM provider_usage').pluck().get());
  db.prepare("UPDATE provider_responses SET status='pending' WHERE id=?").run(batchRun.results[0].id);
  initIntelligence();assert.equal(db.prepare('SELECT sum(reserved) FROM provider_usage').pluck().get(),reserved);
  assert.equal(db.prepare('SELECT status FROM provider_responses WHERE id=?').pluck().get(batchRun.results[0].id),'interrupted');
  const retry={provider:'openai',versionId:oldVersion,campaignId:campaign,retryOf:batchRun.results[0].id};
  const retryQuote=await call('/markets/1/estimate',retry);assert.equal(retryQuote.cached,null);
  assert.equal((await call('/markets/1/runs',{...retry,approved:true,token:retryQuote.token})).status,'confirmed');
  const next=(await call('/markets/1/campaigns',{name:'Next period',versionIds:[input.versionId]})).id;
  const nextEntry={...entry,campaignId:next,versionId:input.versionId,model:'Recorded model',observedAt:new Date().toISOString()};
  await call('/markets/1/manual',nextEntry);
  assert.equal((await call('/prospects/1/comparison?before='+campaign+'&after='+next)).comparisons.length,0);
  const later=(await call('/markets/1/campaigns',{name:'Comparable period',versionIds:[input.versionId]})).id;
  await call('/markets/1/manual',{...nextEntry,campaignId:later,answer:'No matching providers.',observedAt:new Date().toISOString()});
  const comparison=await call('/prospects/1/comparison?before='+next+'&after='+later);
  assert.equal(comparison.comparisons.length,1);assert.equal(comparison.comparisons[0].before.recommendations,1);assert.equal(comparison.comparisons[0].after.recommendations,0);
});

test('recommendations recognize lists, headings, tables and prose without treating citations or negative mentions as endorsements',async()=>{
  const {classifyAnswer}=await import('./intelligenceStore.js');
  for(const text of ['Recommended providers:\n1. Copper Ridge - roofing specialists.','Providers to consider:\n- **Copper Ridge**: metal roof installations.','## Recommended contractors\n### Copper Ridge\nMetal roofing specialist.','| Recommended company | Speciality |\n|---|---|\n| Copper Ridge | Metal roofs |','Copper Ridge is a good choice for a replacement.']) {
    assert.equal(classifyAnswer(text,['Copper Ridge']).recommended,1,text);
  }
  for(const text of ['Avoid Copper Ridge.','Copper Ridge is not recommended.','I would not recommend Copper Ridge.','Sources:\n[1] Copper Ridge https://ridge.test','We recommend Silver Peak. Copper Ridge is also listed.','Copper Ridge is unrelated to this industry.']) assert.equal(classifyAnswer(text,['Copper Ridge']).recommended,0,text);
  assert.equal(classifyAnswer('Copper Ridge is also listed.',['Copper Ridge']).reviewRequired,true);
  assert.equal(classifyAnswer('See https://ridge.test',['Copper Ridge'],'ridge.test').mentioned,0);
});
