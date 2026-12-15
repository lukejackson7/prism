import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../../scripts/research-fixture.js';
import {db} from './db.js';
import {one,write,rows} from './intelligenceStore.js';
import {prepareMarket,discoveryEstimate,discoverBusinesses} from './discovery.js';
import {execute,quote} from './intelligence.js';
import {researchCommitted,initResearchBudgets} from './researchBudget.js';
import {withResearchDiagnostics} from './runtimeDiagnostics.js';

test('operation budgets isolate history, reserve concurrently, preserve paid work, and continue after increased authorization',async()=>{
 const f=await fixture();try{
  write('UPDATE intelligence_limits SET daily=0,per_run=0');write('UPDATE intelligence_providers SET budget=0');
  const config=await f.call('/intelligence/settings');assert.equal(config.limits,undefined);assert.ok(config.providers.every((p:any)=>p.budget===undefined));
  assert.ok(config.checks.every((c:any)=>c.status!=='FAIL'));
  const m=prepareMarket('Roof repair','Concurrent budget market');
  const versions=rows('SELECT version_id FROM campaign_prompts WHERE campaign_id=?',m.campaignId).map(r=>r.version_id);
  const quotes=versions.map(v=>quote(m.marketId,v,'openai',m.campaignId));
  const budget=Math.max(...quotes.map(q=>q.reserve));
  const saveOperation=(id:string,maxBudget:number)=>write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.operation.'+id,JSON.stringify({id,kind:'find',industry:'Roofing',location:'Austin',website:'',maxBudget,phase:'confirmation',items:[],groups:[],createdAt:'2026-01-01'}));
  saveOperation('concurrent',budget);
  const before=f.calls.visibility;
  const attempts=await withResearchDiagnostics('concurrent',()=>Promise.allSettled(quotes.map((q,i)=>execute({id:m.marketId},{provider:'openai',versionId:versions[i],campaignId:m.campaignId,approved:true,token:q.token}))));
  assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
  const rejected=attempts.find(r=>r.status==='rejected') as PromiseRejectedResult;assert.match(rejected.reason.message,/Research budget exhausted.*Increase/);
  assert.equal(f.calls.visibility-before,1);assert.ok(researchCommitted('concurrent')<=budget);
  assert.equal(rows('SELECT * FROM research_request_budgets WHERE operation_id=?','concurrent').length,1);
  const winner=attempts.find(r=>r.status==='fulfilled') as PromiseFulfilledResult<any>;
  const index=attempts.findIndex(r=>r.status==='fulfilled');
  await withResearchDiagnostics('concurrent',()=>execute({id:m.marketId},{provider:'openai',versionId:versions[index],campaignId:m.campaignId,approved:true,token:quotes[index].token}));
  assert.equal(f.calls.visibility-before,1,'Repeated approval reuses the same charge');
  write('UPDATE provider_usage SET reported=? WHERE run_id=?',budget/2,winner.value.id);assert.equal(researchCommitted('concurrent'),budget/2);
  // Another operation can reuse this response for free even with inflated historical expenditure.
  write('UPDATE provider_usage SET reported=NULL,reserved=100000 WHERE run_id=?',winner.value.id);
  saveOperation('independent',budget);
  const other=1-index;
  await withResearchDiagnostics('independent',()=>execute({id:m.marketId},{provider:'openai',versionId:versions[other],campaignId:m.campaignId,approved:true,token:quotes[other].token}));
  assert.ok(researchCommitted('independent')<=budget);assert.equal(researchCommitted('concurrent'),100000);
  write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.marketCampaign.'+m.campaignId,'concurrent');
  const newVersion=Number(write("INSERT INTO prompt_versions(prompt_id,query,service,location,intent) SELECT prompt_id,'Which additional roof repair providers serve this market?',service,location,intent FROM prompt_versions WHERE id=?",versions[0]).lastInsertRowid);
  write('INSERT INTO campaign_prompts VALUES(?,?)',m.campaignId,newVersion);
  const advancedQuote=quote(m.marketId,newVersion,'openai',m.campaignId);assert.equal(advancedQuote.allowed,false);
  await assert.rejects(()=>execute({id:m.marketId},{provider:'openai',versionId:newVersion,campaignId:m.campaignId,approved:true,token:advancedQuote.token}),/Research budget exhausted/);
  write('DELETE FROM settings WHERE key=?','research.marketCampaign.'+m.campaignId);
  const cachedQuote=quote(m.marketId,versions[index],'openai',m.campaignId);
  await withResearchDiagnostics('independent',()=>execute({id:m.marketId},{provider:'openai',versionId:versions[index],campaignId:m.campaignId,approved:true,token:cachedQuote.token}));
  assert.ok(researchCommitted('independent')<=budget,'Shared cached responses never transfer historical charges');
  const ledger=JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id'));
  // Simulate an upgrade: reconstruct ownership from saved legacy operation references exactly once.
  const legacy=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.concurrent')!.value);legacy.analysisRuns=[winner.value.id];saveOperation('concurrent',budget);write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(legacy),'research.operation.concurrent');
  write('DELETE FROM research_request_budgets WHERE run_id=?',winner.value.id);
  write('DELETE FROM settings WHERE key=?','migration.research-budget.v1');initResearchBudgets();initResearchBudgets();assert.equal(JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id')),ledger);assert.equal(researchCommitted('concurrent'),100000);
  assert.equal(one('SELECT daily FROM intelligence_limits')!.daily,0);assert.equal(one("SELECT budget FROM intelligence_providers WHERE provider='openai'")!.budget,0);
  saveOperation('crash-window',2);const crashInput={industry:'Roof repair',location:'Crash window fixture',count:10};const crashQuote=discoveryEstimate(crashInput);
  const countBefore=f.calls.discovery.length;
  await assert.rejects(()=>withResearchDiagnostics('crash-window',()=>discoverBusinesses({...crashInput,approved:true,token:crashQuote.token},undefined,()=>{throw new Error('simulated crash before callback save');})),/simulated crash/);
  const crashOp=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.crash-window')!.value);assert.ok(crashOp.discoveryRun);assert.ok(researchCommitted('crash-window')>0);
  const recovered=await withResearchDiagnostics('crash-window',()=>discoverBusinesses({...crashInput,approved:true,token:discoveryEstimate(crashInput).token}));assert.equal(recovered.cached,true);assert.equal(recovered.id,crashOp.discoveryRun);assert.equal(f.calls.discovery.length,countBefore);
  // Full workflow remains usable despite zero legacy settings and unrelated historical charges.
  const low=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:.1,approved:true});
  const partial=await f.wait(low.id);assert.equal(partial.phase,'partially_complete');assert.ok(partial.committed<=.1);assert.ok(partial.searches.successful>0);assert.ok(partial.searches.successful<10);assert.match(partial.error,/research budget/i);
  const successful=partial.searches.attempts.filter((r:any)=>r.status==='confirmed').map((r:any)=>r.id);
  const discovery=f.calls.discovery.length;
  await f.call('/research/'+low.id+'/authorize',{approved:true,maxBudget:2});
  const complete=await f.wait(low.id);assert.equal(complete.phase,'complete',complete.error);assert.equal(complete.searches.successful,10);assert.equal(complete.counts.analyzed,10);assert.ok(complete.committed<=2);assert.equal(f.calls.discovery.length,discovery);
  assert.ok(successful.every((id:number)=>complete.searches.attempts.some((r:any)=>r.id===id&&r.status==='confirmed')));
  const paid=f.calls.analysis+f.calls.visibility+f.calls.discovery.length;
  await f.call('/research/'+low.id+'/businesses/'+complete.results[0].id+'/recover',{});assert.equal(f.calls.analysis+f.calls.visibility+f.calls.discovery.length,paid);
 }finally{f.close();}
});
