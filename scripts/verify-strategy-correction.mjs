// Independent read-only artifact checker: no product imports and no repairs.
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';
const folder='output/strategy-correction';
const json=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const bytes=fs.readFileSync('server/src/fixtures/dallas-strategy-evidence.json.gz');
const original=JSON.parse(gunzipSync(bytes).toString());
const replay=json(folder+'/replay.json');
assert.equal(createHash('sha256').update(bytes).digest('hex'),replay.fixtureHash);
assert.equal(replay.externalCalls,0);assert.equal(replay.additionalProviderCost,0);
const database=new Database('data/aeo.db',{readonly:true});
const setting=key=>JSON.parse(database.prepare('SELECT value FROM settings WHERE key=?').pluck().get(key));
assert.deepEqual(setting('research.operation.'+original.operation.id),original.operation);
for(const b of original.businesses){
 const audit=database.prepare('SELECT findings FROM audits WHERE id=?').pluck().get(b.auditId);
 assert.deepEqual(JSON.parse(audit),b.raw);
 if(b.ecosystem)assert.deepEqual(setting('ecosystem.operationEvidence.'+original.operation.id+'.'+b.id),b.ecosystem);
}
for(const report of original.reports){
 const row=database.prepare('SELECT snapshot,revision FROM reports WHERE id=?').get(report.id);
 assert.equal(row.revision,report.revision);assert.deepEqual(JSON.parse(row.snapshot),report.snapshot);
}
for(const before of original.costs){
 const after=database.prepare('SELECT r.id,r.channel,r.configuration,s.status,s.error,s.answer,u.reserved,u.estimated,u.reported FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN provider_usage u ON u.run_id=r.id WHERE r.id=?').get(before.id);
 assert.deepEqual(after,before);
}
const refinementPath='server/src/fixtures/dallas-strategy-refinement.json.gz';
let newResearchRecords=0;
if(fs.existsSync(refinementPath)){
 const refinement=JSON.parse(gunzipSync(fs.readFileSync(refinementPath)).toString());
 for(const before of refinement.responses){
  const after=database.prepare('SELECT r.id,r.configuration,s.status,s.answer,s.error,u.reserved,u.estimated,u.reported FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN provider_usage u ON u.run_id=r.id WHERE r.id=?').get(before.id);
  assert.deepEqual(after,before);newResearchRecords++;
 }
 const committed=database.prepare('SELECT sum(coalesce(u.reported,u.reserved)) FROM provider_usage u JOIN research_request_budgets b ON b.run_id=u.run_id WHERE b.operation_id=?').pluck().get(original.operation.id);
 assert.ok(committed<=original.operation.maxBudget,'Original spending authorization must remain sufficient');
}
let immutableFiles=0;
const acceptance='experiments/closed-loop-expansion';
for(const [file,digest] of Object.entries(json(acceptance+'/immutable.json').immutable)){
 assert.equal(createHash('sha256').update(fs.readFileSync(path.join(acceptance,file))).digest('hex'),digest);immutableFiles++;
}
for(const assessment of replay.assessments){
 if(!assessment.after.qualified){
  assert.equal(assessment.promptMode,'investigation_only');
  assert.match(fs.readFileSync(`${folder}/assessment-${assessment.id}-implementation.md`,'utf8'),/No qualified implementation scope/);
 }
}
for(const business of replay.outcomes){
 assert.equal(business.after.genericTemplates,0);
 for(const selected of business.after.selected){
  const review=business.engagementReview.find(r=>r.problem===selected.problem);
  assert.ok(review?.evaluation?.sufficient,'Every selected real engagement needs a substantive value review');
  assert.equal(review.evaluation.factualConfidence,'high');
  for(const reference of review.evaluation.assessment?.currentState??[])assert.ok(review.evidence.some(e=>e.url===reference.url&&e.excerpt.includes(reference.excerpt)));
 }
}
database.close();
const result={checker:'Separate process; no product imports, provider requests, mutations or candidate fixes',
 originalOperationUnchanged:true,originalAuditsUnchanged:original.businesses.length,originalAssessmentsUnchanged:original.reports.length,originalPaidRecordsUnchanged:original.costs.length,newResearchRecordsVerified:newResearchRecords,immutableAcceptanceFiles:immutableFiles,realSelectedEngagements:replay.outcomes.reduce((s,b)=>s+b.after.selected.length,0),
 limitation:'Checks provenance, preserved records and declared selection boundaries. This is not independent human validation of buyer demand, current truth, completed implementation or visibility lift.'};
fs.writeFileSync(folder+'/independent-verification.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
