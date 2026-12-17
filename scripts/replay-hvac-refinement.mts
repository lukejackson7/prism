// Offline local reinterpretation: original database is read-only; all recovery
// runs on a private copy. No paid/provider/crawl request can be dispatched.
import Database from 'better-sqlite3';
import {mkdirSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import path from 'node:path';
const directory=path.resolve('tmp/hvac-refinement-'+Date.now());mkdirSync(directory,{recursive:true});
const source=new Database('data/aeo.db',{readonly:true});
const ids=['5b43d568-f917-430d-8b44-ff37376efbc8','f552fa91-c5b1-4163-aaf9-03e5f8af136c','3deafdba-b05e-4fd3-9604-82082d6b59ea'];
const tables=['provider_usage','provider_responses','research_request_budgets','research_runtime_build','research_execution_build'];
const fingerprint=(d:any)=>JSON.stringify(tables.map(t=>d.prepare('SELECT * FROM '+t+' ORDER BY rowid').all()));
const before=fingerprint(source),originalRows=tables.map(t=>source.prepare('SELECT * FROM '+t+' ORDER BY rowid').all()),operations=ids.map(id=>source.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.operation.'+id));
await source.backup(path.join(directory,'replay.db'));
process.env.NODE_ENV='test';process.env.DATABASE_PATH=path.join(directory,'replay.db');
for(const k of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(k))delete process.env[k];
const transport=globalThis.fetch;let externalCalls=0;
const no=async()=>{externalCalls++;throw Error('Offline replay forbids external work');};
globalThis.fetch=async(u,i)=>String(u).startsWith('http://127.0.0.1:')?transport(u,i):no();
const {db}=await import('../server/src/db.js');db.prepare("UPDATE research_jobs SET state='idle'").run();
const {recoverSavedOperation}=await import('../server/src/recovery.js');const {createApp}=await import('../server/src/app.js');
const server=createApp(no as any,no as any).listen(0,'127.0.0.1');await once(server,'listening');
try{
 const results=[];
 for(const [n,id] of ids.entries()){
  const op=JSON.parse(operations[n] as string),authorization=JSON.stringify(op.authorization);
  db.transaction(()=>recoverSavedOperation(op))();
  const full=await(await fetch('http://127.0.0.1:'+(server.address() as any).port+'/api/research/'+id+'/export')).json();
  assert.ok(!full.error,JSON.stringify(full.error));
  assert.equal(JSON.stringify(JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.operation.'+id) as string).authorization),authorization);
  for(const b of full.businesses.filter((b:any)=>b.confirmed)){
    const obs=b.visibility.observations??[],eligible=obs.filter((o:any)=>o.recommendationEligible!==false&&!o.reviewRequired);
    assert.equal(b.visibility.recommendationDenominator,eligible.length);
    assert.equal(b.visibility.recommendations,eligible.filter((o:any)=>o.recommended).length);
    assert.equal(b.visibility.informationalCount,obs.filter((o:any)=>o.recommendationEligible===false).length);
  }
  if(n===0){
   assert.equal(full.businesses.find((b:any)=>/Airsheen/i.test(b.business_name)).confirmed,true,'Saved official service evidence recovers Airsheen');
   for(const b of full.businesses.filter((b:any)=>b.confirmed))assert.equal(b.visibility.recommendationDenominator,6,b.business_name);
   for(const name of ['Air Conditioning Specialists','ABA Heating & Cooling'])assert.equal(full.businesses.find((b:any)=>b.business_name===name).classifications.find((o:any)=>o.id===282).reviewRequired,false);
  }
  if(n===1){assert.equal(full.counts.verified,13);assert.equal(full.completion.measurementCoverage.successful,9);assert.equal(full.completion.measurementCoverage.planned,10);}
  if(n===2){assert.equal(full.counts.verified,10);assert.equal(full.counts.measured,10);for(const bid of [139,140,144,145,147,148])assert.equal(full.businesses.find((b:any)=>b.id===bid).optimizationPlan.prospectAssessment.decision,'Ready to pitch');}
  writeFileSync(path.join(directory,['hvac','plumbing','garage-door'][n]+'-full.json'),JSON.stringify(full,null,2));
  results.push({id,industry:full.parameters.industry,counts:full.counts,completion:full.completion.state,coverage:full.completion.measurementCoverage,authorizationUnchanged:true,budget:full.parameters.maxBudget,businesses:full.businesses.map((b:any)=>({id:b.id,name:b.business_name,confirmed:b.confirmed,verification:b.verification?.reasons,decision:b.optimizationPlan?.prospectAssessment.decision,pilot:b.optimizationPlan?.monitoringPilot?.status,metrics:b.visibility}))});
 }
 assert.equal(fingerprint(source),before,'Original paid responses, budget ownership, ledger and build records unchanged');for(const [n,t] of tables.entries()){
  const current=db.prepare('SELECT * FROM '+t+' ORDER BY rowid').all() as any[],original=originalRows[n] as any[];
  const historical=current.filter(r=>original.some(p=>p[Object.keys(p)[0]]===r[Object.keys(r)[0]]));
  assert.equal(createHash('sha256').update(JSON.stringify(historical)).digest('hex'),createHash('sha256').update(JSON.stringify(original)).digest('hex'),t+' preserves historical rows');
  if(!t.includes('build'))assert.equal(current.length,original.length,t+' cannot add paid history');
 }
 assert.deepEqual(ids.map(id=>source.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.operation.'+id)),operations);assert.equal(externalCalls,0);
 const summary={directory,externalCalls,originalOperationsUnchanged:true,providerResponsesUnchanged:true,ledgerAndOwnershipUnchanged:true,historicalBuildsUnchanged:true,localExecutionBuildsAdded:(db.prepare('SELECT count(*) FROM research_execution_build').pluck().get() as number)-originalRows[4].length,results};
 writeFileSync(path.join(directory,'validation.json'),JSON.stringify(summary,null,2));console.log(JSON.stringify({directory,externalCalls,results:results.map(({businesses,...r})=>r)},null,2));
}finally{server.close();server.closeAllConnections();db.close();source.close();globalThis.fetch=transport;}
