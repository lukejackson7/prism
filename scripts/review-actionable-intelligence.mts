// Review actual saved assessments on an offline backup. Never mutate the user's database.
import Database from 'better-sqlite3';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
mkdirSync('tmp/actionable-intelligence',{recursive:true});
const source=new Database('data/aeo.db',{readonly:true});
const copy=path.resolve('tmp/actionable-intelligence/review.db');
await source.backup(copy);source.close();
process.env.DATABASE_PATH=copy;process.env.NODE_ENV='test';
globalThis.fetch=async()=>{throw Error('Offline assessment review cannot make network requests');};
const {db}=await import('../server/src/db.js');
const {one,rows,visibilityFor,emptyVisibility}=await import('../server/src/intelligenceStore.js');
const {currentVerification}=await import('../server/src/verification.js');
const {optimizationPlan}=await import('../server/src/optimization.js');
const {initRuntimeDiagnostics}=await import('../server/src/runtimeDiagnostics.js');
initRuntimeDiagnostics();
const protectedData=()=>JSON.stringify({responses:rows('SELECT * FROM provider_responses ORDER BY id'),usage:rows('SELECT * FROM provider_usage ORDER BY run_id')});
const before=protectedData();
const operations=rows("SELECT value FROM settings WHERE key LIKE 'research.operation.%'").map(r=>JSON.parse(r.value));
const businesses=rows("SELECT * FROM prospects WHERE business_name LIKE '%ATX Lawn%' OR business_name IN ('Grass Works Lawn Care','ATX Plumbing','Pink Cactus Productions')");
const reviews=businesses.map(p=>{
  const audit=one("SELECT * FROM audits WHERE prospect_id=? AND status='complete' ORDER BY id DESC LIMIT 1",p.id);
  const raw=JSON.parse(audit?.findings??'{}');
  const operation=operations.filter(o=>o.items?.some((i:any)=>i.id===p.id)).at(-1);
  const group=operation?.groups?.find((g:any)=>g.prospectIds?g.prospectIds.includes(p.id):g.marketId===p.market_id);
  const verification=currentVerification(raw,p,operation?.industry||p.industry||'',operation?.location||p.location||'');
  const visibility=verification.commercialEligible?visibilityFor(p.id,group?.campaignId):emptyVisibility();
  const plan=optimizationPlan({...raw,verification},visibility);
  return {businessId:p.id,business:p.business_name,auditDate:audit?.finished_at,verification,visibility,plan};
});
assert.equal(protectedData(),before,'Saved successful responses and accounting must remain unchanged');
writeFileSync('tmp/actionable-intelligence/saved-assessments.json',JSON.stringify(reviews,null,2));
console.log(JSON.stringify(reviews.map(r=>({business:r.business,auditDate:r.auditDate,eligible:r.verification.commercialEligible,
  observed:r.visibility.count,assessment:r.plan.prospectAssessment,opportunities:r.plan.opportunities.map((o:any)=>({key:o.key,problem:o.problem,work:o.work,relatedQuestions:o.relatedQuestions.length,commercialRelevance:o.commercialRelevance})),
  competitors:r.plan.competitors.map(c=>({name:c.name,recommended:c.recommended,denominator:c.denominator,researchStatus:c.researchStatus,comparisons:c.comparisons.length})),
  initialDeliverables:r.plan.initialProject.deliverables.length,monthly:r.plan.monthlyStrategy.status,evidenceGaps:r.plan.evidenceGaps})),null,2));
db.close();
