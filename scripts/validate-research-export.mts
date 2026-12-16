// Validate the saved regression case on an isolated SQLite backup. Never load
// production credentials, dispatch research, or write to the source database.
import Database from 'better-sqlite3';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {savedAnswerReview,beforeMetrics} from './saved-answer-review.js';

const id='f4dbba5b-4331-4155-88e0-99058f7f413c';
const directory=path.resolve('tmp','export-regression-'+Date.now());
await mkdir(directory,{recursive:true});
const original=new Database(path.resolve(process.env.REGRESSION_DATABASE_PATH||'data/aeo.db'),{readonly:true});
const originalOperation=original.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.operation.'+id);
assert.ok(originalOperation,'Regression operation must exist in the saved database');
const originalUsage=JSON.stringify(original.prepare('SELECT * FROM provider_usage ORDER BY run_id').all());
await original.backup(path.join(directory,'research.db'));
process.env.NODE_ENV='test';process.env.DATABASE_PATH=path.join(directory,'research.db');process.env.PORT='3001';
for(const key of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(key))delete process.env[key];
// A quote can be computed with a non-live sentinel. All external fetches fail.
process.env.OPENAI_API_KEY='regression-never-live';
const transport=globalThis.fetch;let externalCalls=0;
globalThis.fetch=async(input,init)=>{if(String(input).startsWith('http://127.0.0.1:'))return transport(input,init);externalCalls++;throw Error('Regression forbids external requests');};
const {db}=await import('../server/src/db.js');
db.prepare("UPDATE research_jobs SET state='idle'").run();
const {createApp}=await import('../server/src/app.js');
const app=createApp(async()=>{externalCalls++;throw Error('Regression forbids crawling');},async()=>{externalCalls++;throw Error('Regression forbids discovery');});
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
try{
  const base='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api/research/'+id;
  const response=await fetch(base+'/export');assert.equal(response.status,200);assert.match(response.headers.get('content-disposition')||'',/attachment/);
  const full=await response.json();
  const {classifyAnswer}=await import('../server/src/answerClassification.js');
  assert.deepEqual(full.counts,{requested:10,discovered:8,analyzed:7,verified:7,unresolved:1,measured:7,planned:7,incomplete:1});
  assert.equal(full.completion.state,'finished_unresolved');
  assert.equal(full.requests.filter((r:any)=>r.channel!=='Discovery'&&r.channel!=='Analysis'&&r.status==='confirmed').length,10);
  for(const business of full.businesses){
    assert.ok(full.sources.some((s:any)=>s.sourceId===business.auditSourceId));
    assert.ok(business.verification);assert.ok(business.optimizationPlan.prospectAssessment);assert.ok(business.optimizationPlan.initialProject);assert.ok(business.optimizationPlan.monthlyStrategy);
    if(business.confirmed){
      assert.equal(business.classifications.length,10);
      assert.deepEqual(business.classifications.filter((o:any)=>o.recommendationEligible).map((o:any)=>o.responseId).sort((a:number,b:number)=>a-b),[172,173,175,178]);
      assert.equal(business.visibility.recommendationDenominator,4);
      assert.equal(business.visibility.informationalCount,6);
      assert.equal(business.visibility.uncertainRecommendations,0);
    }
    for(const observation of business.classifications)assert.ok(full.requests.some((r:any)=>r.id===observation.responseId));
  }
  assert.ok(full.sources.some((s:any)=>s.pages?.length));assert.ok(full.failures.unresolvedTasks.length);
  const passageReview=savedAnswerReview.map(review=>{
    const response=full.requests.find((r:any)=>r.id===review.id);assert.ok(response);
    return {...review,question:response.question,passages:full.businesses.map((b:any)=>{
      const aliases=[b.business_name,b.analysis?.identity?.value].filter(Boolean);
      const result=classifyAnswer(response.answer,aliases,new URL(b.website).hostname.replace(/^www\./,''),full.businesses.filter((p:any)=>p.id!==b.id).map((p:any)=>p.business_name));
      const expected=(review.expected as Record<number,string>)[b.id]??'absent';
      assert.equal(result.classification,expected,`Manual passage review: response ${review.id}, business ${b.id}`);
      assert.equal(result.reviewRequired,false);
      const measured=b.classifications.find((c:any)=>c.responseId===review.id);
      if(measured)assert.equal(measured.classification,expected);
      return {businessId:b.id,name:b.business_name,measured:!!measured,...result};
    })};
  });
  assert.equal(full.businesses.find((b:any)=>b.id===118).verification.commercialEligible,true);
  const grass=full.businesses.find((b:any)=>b.id===120);
  assert.equal(grass.visibility.directRecommendations,1);
  assert.equal(grass.visibility.shortlistAppearances,3);
  assert.equal(grass.visibility.neutralMentions,2);
  assert.equal(grass.visibility.recommendations,3);
  assert.equal(grass.visibility.recommendationRate,.75);
  assert.equal(full.businesses.find((b:any)=>b.id===132).visibility.neutralMentions,1);
  const house=full.businesses.find((b:any)=>b.id===129);
  assert.equal(house.verification.identity,'verified');
  assert.ok(!house.verification.services.some((s:any)=>/Combs Property|Real Green/.test(s.value)));
  assert.equal(full.businesses.find((b:any)=>b.id===131).confirmed,false);
  assert.ok(full.businesses.every((b:any)=>b.optimizationPlan.monthlyStrategy.status==='Do not propose a subscription yet'));
  const corrections=full.businesses.map((b:any)=>({businessId:b.id,name:b.business_name,before:beforeMetrics[b.id],
    after:{recommendations:b.visibility.recommendations,denominator:b.visibility.recommendationDenominator,mentions:b.visibility.mentions,citations:b.visibility.citations,uncertain:b.visibility.reviewCount},
    verification:b.verification,commercial:b.optimizationPlan.prospectAssessment,projects:b.optimizationPlan.initialProject}));
  assert.equal(externalCalls,0);
  assert.equal(JSON.stringify(original.prepare('SELECT * FROM provider_usage ORDER BY run_id').all()),originalUsage);
  assert.equal(original.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.operation.'+id),originalOperation);
  const summary={researchId:id,counts:full.counts,completion:full.completion.state,costs:full.costs,
    discovery:{reason:full.discoveryRecovery.reason,roundsRemaining:full.discoveryRecovery.roundsRemaining,estimate:full.discoveryRecovery.estimate,withinAuthorizedBudget:full.discoveryRecovery.withinAuthorizedBudget,attempts:full.discoveryRecovery.attempts.map((a:any)=>({runId:a.runId,rawCandidates:a.rawCandidates,accepted:a.accepted,imported:a.imported,duplicates:a.duplicates,category:a.category}))},
    reviewCoverage:{responses:full.requests.length,sourceAudits:full.sources.length,pages:full.sources.reduce((n:number,s:any)=>n+(s.pages?.length??0),0),assessments:full.businesses.reduce((n:number,b:any)=>n+(b.analysis?.assessments?.length??0),0),opportunities:full.businesses.reduce((n:number,b:any)=>n+b.optimizationPlan.opportunities.length,0),groundedCompetitorComparisons:full.businesses.reduce((n:number,b:any)=>n+(b.optimizationPlan.competitors??[]).reduce((m:number,c:any)=>m+c.comparisons.length,0),0),reports:full.businesses.reduce((n:number,b:any)=>n+b.reports.length,0)},externalCalls,sourceDatabaseUnchanged:true};
  await writeFile(path.join(directory,'full-research.json'),JSON.stringify(full,null,2));
  await writeFile(path.join(directory,'validation.json'),JSON.stringify(summary,null,2));
  await writeFile(path.join(directory,'passage-review.json'),JSON.stringify(passageReview,null,2));
  await writeFile(path.join(directory,'corrections.json'),JSON.stringify(corrections,null,2));
  console.log(JSON.stringify({directory,...summary},null,2));
}finally{server.close();server.closeAllConnections();db.close();original.close();globalThis.fetch=transport;}
