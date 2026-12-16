import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,evidence} from '../../scripts/research-fixture.js';
import {one,write,rows} from './intelligenceStore.js';
import {db} from './db.js';
import {diagnosticBundle} from './diagnosticExport.js';
import {saveProspect} from './prospects.js';
import {discoveryEstimate,discoverBusinesses,prepareMarket} from './discovery.js';
import {analysisQuote,executeAnalysis} from './optimization.js';
import {quote,execute} from './intelligence.js';
import {initResearchBudgets,researchCommitted,researchBudgetAvailability} from './researchBudget.js';
import {withResearchDiagnostics} from './runtimeDiagnostics.js';

test('all estimates use only the owning budget; concurrent analysis, migration and free reuse preserve accounting',async()=>{
 const f=await fixture();try{
  write('UPDATE intelligence_limits SET daily=0,per_run=0');write('UPDATE intelligence_providers SET budget=0');
  const operation=(id:string,maxBudget:number)=>write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.operation.'+id,JSON.stringify({id,kind:'find',industry:'Roofing',location:'Austin',website:'',maxBudget,phase:'confirmation',items:[],groups:[],analysisRuns:[],createdAt:'2026-01-01'}));
  const analysis=(name:string)=>{
    const url='https://'+name+'.example/',e=evidence(url);
    const pid=saveProspect({business_name:e.name,website:url,industry:'Roofing',location:'Austin',service_categories:['Roof repair']});
    const audit=Number(write("INSERT INTO audits(prospect_id,url,status,score,findings) VALUES(?,?,'complete',80,?)",pid,url,JSON.stringify({pages:[e.page],findings:[]})).lastInsertRowid);
    return {pid,audit};
  };
  const first=analysis('budget-first'),second=analysis('budget-second');
  const input={industry:'Roofing',location:'Budget estimates',count:10};
  operation('exhausted',0.00000001);
  const discovery=withResearchDiagnostics('exhausted',()=>discoveryEstimate(input));
  const website=withResearchDiagnostics('exhausted',()=>analysisQuote(first.pid,first.audit));
  assert.equal(discovery.allowed,false);assert.match(discovery.blockedReason!,/Research budget exhausted.*remaining.*Increase/);
  assert.equal(website.allowed,false);assert.match(website.blockedReason!,/Research budget exhausted/);
  assert.equal(discovery.remainingBudget,0.00000001);
  const before=JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id'));
  await assert.rejects(()=>withResearchDiagnostics('exhausted',()=>discoverBusinesses({...input,approved:true,token:discovery.token})),/Research budget exhausted/);
  await assert.rejects(()=>withResearchDiagnostics('exhausted',()=>executeAnalysis(first.pid,first.audit,{approved:true,token:website.token})),/Research budget exhausted/);
  assert.equal(JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id')),before);
  const firstQuote=analysisQuote(first.pid,first.audit),secondQuote=analysisQuote(second.pid,second.audit);
  const analysisBudget=Math.max(firstQuote.reserve,secondQuote.reserve);
  operation('parallel-analysis',analysisBudget);
  const calls=f.calls.analysis;
  const attempts=await withResearchDiagnostics('parallel-analysis',()=>Promise.allSettled([
    executeAnalysis(first.pid,first.audit,{approved:true,token:firstQuote.token}),
    executeAnalysis(second.pid,second.audit,{approved:true,token:secondQuote.token})
  ]));
  assert.equal(attempts.filter(a=>a.status==='fulfilled').length,1);assert.equal(f.calls.analysis-calls,1);
  assert.match((attempts.find(a=>a.status==='rejected') as PromiseRejectedResult).reason.message,/Research budget exhausted/);
  assert.ok(researchCommitted('parallel-analysis')<=analysisBudget+1e-10);
  const winner=attempts[0].status==='fulfilled'?first:second;
  const run=one('SELECT run_id FROM research_request_budgets WHERE operation_id=?','parallel-analysis')!.run_id;
  write('UPDATE provider_usage SET reserved=100000,estimated=50000 WHERE run_id=?',run);
  const cached=withResearchDiagnostics('parallel-analysis',()=>analysisQuote(winner.pid,winner.audit));
  assert.equal(cached.allowed,true);assert.equal(cached.estimate,0);
  await withResearchDiagnostics('parallel-analysis',()=>executeAnalysis(winner.pid,winner.audit,{approved:true,token:cached.token}));
  assert.equal(f.calls.analysis-calls,1,'Free completed work remains available even after actual costs exceed authorization');
  operation('independent-estimate',2);
  assert.equal(withResearchDiagnostics('independent-estimate',()=>discoveryEstimate(input)).allowed,true);
  assert.equal(withResearchDiagnostics('independent-estimate',()=>analysisQuote((winner===first?second:first).pid,(winner===first?second:first).audit)).allowed,true);
  // A legacy task-only paid reservation must survive upgrade; audit IDs are not paid run IDs.
  const market=prepareMarket('Roof repair','Legacy task market');
  const seedRun=(reservation:number)=>{
    const id=Number(write("INSERT INTO market_runs(market_id,version_id,provider,channel,requested_model,requested_at,configuration) VALUES(?,?,'openai','Analysis','fixture',?,'orphan')",market.marketId,market.versionId,new Date().toISOString()).lastInsertRowid);
    write("INSERT INTO provider_responses(id,model,status) VALUES(?,'fixture','interrupted')",id);
    write('INSERT INTO provider_usage(run_id,reserved) VALUES(?,?)',id,reservation);return id;
  };
  operation('legacy-task-only',1);
  const orphan=seedRun(.2),auditCollision=seedRun(.9);
  write("INSERT INTO research_tasks(operation_id,task_key,stage,run_id) VALUES(?,?,?,?)",'legacy-task-only','analysis:999','business extraction and evidence analysis',orphan);
  write("INSERT INTO research_tasks(operation_id,task_key,stage,run_id) VALUES(?,?,?,?)",'legacy-task-only','crawl:999','website validation and crawling',auditCollision);
  const ledger=JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id'));
  write("DELETE FROM settings WHERE key='migration.research-budget.v2'");initResearchBudgets();initResearchBudgets();
  assert.equal(researchCommitted('legacy-task-only'),.2);assert.equal(one('SELECT operation_id FROM research_request_budgets WHERE run_id=?',auditCollision),undefined);
  assert.equal(JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id')),ledger);
  const diagnostic=diagnosticBundle('legacy-task-only');
  assert.ok(diagnostic.requests.some(r=>r?.runId===orphan),'Diagnostics must show the recovered paid request behind its committed budget');
  assert.ok(!diagnostic.requests.some(r=>r?.runId===auditCollision));
  assert.equal(diagnostic.totals.committed,.2);
  operation('invalid-budget',Number.NaN);
  assert.match(withResearchDiagnostics('invalid-budget',()=>researchBudgetAvailability(.01)).blockedReason!,/saved research budget is invalid/);
  // Corrupt historical caps still cannot block normal requests; genuine provider configuration can.
  write("UPDATE intelligence_providers SET enabled=0 WHERE provider='openai'");
  const disabled=withResearchDiagnostics('independent-estimate',()=>analysisQuote((winner===first?second:first).pid,(winner===first?second:first).audit));
  assert.equal(disabled.allowed,false);assert.match(disabled.blockedReason!,/enabled provider/);assert.doesNotMatch(disabled.blockedReason!,/research budget exhausted/i);
  write("UPDATE intelligence_providers SET enabled=1 WHERE provider='openai'");
  // A displayed campaign budget failure is actionable and never attempts a request.
  write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.marketCampaign.'+market.campaignId,'exhausted');
  const visibility=quote(market.marketId,market.versionId,'openai',market.campaignId);
  assert.equal(visibility.allowed,false);assert.match(visibility.blockedReason!,/Research budget exhausted/);
  await assert.rejects(()=>execute({id:market.marketId},{provider:'openai',campaignId:market.campaignId,versionId:market.versionId,approved:true,token:visibility.token}),/Research budget exhausted/);
  const batch=await f.call('/intelligence/markets/'+market.marketId+'/campaign-estimate',{campaignId:market.campaignId,versionIds:[market.versionId],providers:['openai']});
  await assert.rejects(()=>f.call('/intelligence/markets/'+market.marketId+'/campaign-run',{campaignId:market.campaignId,versionIds:[market.versionId],providers:['openai'],approved:true,token:batch.token}),/Research budget exhausted/);
  const large=await f.call('/research',{kind:'find',industry:'Roofing',location:'Large authorization',count:10,maxBudget:20000});
  assert.equal(large.maxBudget,20000,'The entered operation budget has no second hardcoded application spending ceiling');
  const supplementalInput={industry:'Roofing',location:'Useful discovery within budget',count:10};
  const discoveryBudget=3*discoveryEstimate(supplementalInput).estimate+.01;
  const discoveryCalls=f.calls.discovery.length;f.setPartial();
  const partial=await f.call('/research',{kind:'find',...supplementalInput,maxBudget:discoveryBudget,approved:true});
  const progress=await f.wait(partial.id);
  assert.equal(f.calls.discovery.length-discoveryCalls,1,'Protected measurement capacity takes priority over expanding discovery');
  assert.equal(progress.results.length,2);assert.ok(progress.searches.successful>0,'The retained cohort receives a visibility sample');
  assert.ok(progress.committed<=discoveryBudget+1e-10);
  assert.deepEqual(db.pragma('foreign_key_check'),[]);
 }finally{f.close();}
});
