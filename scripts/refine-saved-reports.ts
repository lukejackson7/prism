import Database from 'better-sqlite3';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';

// Production database is read-only. All derived caches use an isolated memory DB.
process.env.DATABASE_PATH=':memory:';process.env.NODE_ENV='test';
let requests=0;globalThis.fetch=async()=>{requests++;throw Error('Saved-report replay forbids network requests');};
const source=new Database('data/aeo.db',{readonly:true});
const fingerprint=()=>createHash('sha256').update(JSON.stringify(['reports','audits','provider_usage','provider_responses'].map(t=>source.prepare('SELECT * FROM '+t+' ORDER BY rowid').all()))).digest('hex');
const before=fingerprint();
const {optimizationPlan}=await import('../server/src/optimization.js');
const {db}=await import('../server/src/db.js');
const {reportHtml,renderPdf}=await import('../server/src/commercialReport.js');
const {reportPriorities}=await import('../server/src/clientReports.js');
const audits=source.prepare("SELECT id,url,findings,finished_at FROM audits WHERE status='complete'").all() as any[];
for(const a of audits)db.prepare("INSERT INTO audits(id,url,status,findings,finished_at) VALUES(?,?,'complete',?,?)").run(a.id,a.url,a.findings,a.finished_at);
fs.mkdirSync('output/pdf',{recursive:true});
const fixtures:any[]=[],results:any[]=[];
for(const id of [20,11,9]){
  const report=source.prepare('SELECT * FROM reports WHERE id=?').get(id) as any;
  const a=JSON.parse(report.snapshot),audit=audits.find(r=>r.id===report.audit_id),raw=JSON.parse(audit.findings);
  const prospect=source.prepare('SELECT industry FROM prospects WHERE id=?').get(report.prospect_id) as any;
  a.industry=prospect.industry;a.services=(raw.analysis?.services??[]).map((s:any)=>s.value);
  const responses=source.prepare('SELECT r.*,s.answer,s.model,v.query FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN prompt_versions v ON v.id=r.version_id WHERE r.campaign_id=?').all(a.campaignId) as any[];
  const observations=responses.map(r=>({id:r.id,query:r.query,answer:r.answer,provider:r.provider,model:r.model,configuration:r.configuration,channel:r.channel,...(a.samples.find((s:any)=>s.prompt===r.query&&s.provider===r.provider)??{})}));
  // Reuse the observed identities and passages; never fabricate a measurement.
  const observedCompetitors=(a.optimizationPlan?.competitors??[]).flatMap((c:any)=>(c.appearances??[]).map((p:any)=>({...p,name:c.name,url:p.url||c.citedUrls?.[0]})));
  const visibility={count:a.count,observations,observedCompetitors,recommendationRate:a.visibility==null?null:a.visibility/100};
  const original=structuredClone(a);
  const plan=optimizationPlan({...raw,industry:a.industry},visibility);
  a.optimizationPlan=plan;a.format='executive';delete a.consultantPlan;delete a.consultantSummary;
  const priorities=reportPriorities(a);
  if(id===20)assert.doesNotMatch(JSON.stringify(priorities),/diagnostic fees|replacement parts|inspection and written estimate|same.day repair/i);
  assert.deepEqual(a.samples,original.samples);assert.deepEqual(a.competitorMetrics,original.competitorMetrics);
  for(const o of plan.opportunities){assert.ok(o.implementationPlan.pages.length);assert.ok(o.implementationPlan.evidence.length);assert.ok(o.implementationPlan.validation.length);}
  const name=id===20?'saved-event-production':id===11?'saved-garage-door':'saved-pest-control';
  fs.writeFileSync('output/pdf/'+name+'.html',reportHtml(a));
  fs.writeFileSync('output/pdf/'+name+'.pdf',await renderPdf(a,{draft:true}));
  fs.writeFileSync('output/pdf/'+name+'-internal.json',JSON.stringify({sourceReportId:id,auditId:audit.id,industry:a.industry,plan,raw},null,2));
  fixtures.push({sourceReportId:id,auditId:audit.id,assessment:original,raw,visibility});
  results.push({name,business:a.business,industry:a.industry,priorities:priorities.map(p=>({title:p.title,work:p.work})),rejected:plan.rejectedRecommendations.map((r:any)=>r.rejectionReason),oneDayPlans:plan.opportunities.map(o=>({key:o.key,...o.implementationPlan}))});
}
assert.equal(requests,0);assert.equal(fingerprint(),before);
fs.writeFileSync('server/src/fixtures/report-refinement.json.gz',gzipSync(JSON.stringify(fixtures)));
fs.writeFileSync('output/pdf/refinement-validation.json',JSON.stringify({networkRequests:requests,originalDatabaseUnchanged:true,results},null,2));
console.log(JSON.stringify(results.map(({oneDayPlans,...r})=>r),null,2));
source.close();db.close();
