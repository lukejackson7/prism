// Local-only reinterpretation of retained live results. Never dispatches research,
// rewrites audits/reports, or supplies owner/reviewer permission attestations.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const {db}=await import('../server/src/db.js');
const {optimizationPlan}=await import('../server/src/optimization.js');
const {visibilityFor}=await import('../server/src/intelligenceStore.js');
const {semanticDiscovery,validatedResearchLeads,validatedResearchInterventions}=await import('../server/src/semanticResearch.js');
const operationId='4c634d03-3125-44b8-8c39-0b9eefcbe690';
const baselineBytes=gunzipSync(readFileSync('output/semantic-cohort/baseline.json.gz'));
assert.equal(createHash('sha256').update(baselineBytes).digest('hex'),readFileSync('output/semantic-cohort/baseline.sha256','utf8'));
const baseline=JSON.parse(baselineBytes.toString());
assert.ok(!db.prepare("SELECT 1 FROM research_jobs WHERE state IN ('queued','running')").get(),'Wait for live research to finish.');
const originalFetch=globalThis.fetch;globalThis.fetch=async()=>{throw Error('Derived projection cannot dispatch network requests.');};
const fixture:any[]=[];
try{
 for(const before of baseline.cohort){
  const id=before.item.id,raw=JSON.parse((db.prepare('SELECT findings FROM audits WHERE id=?').get(before.item.auditId) as any).findings);
  assert.equal(JSON.stringify(raw),JSON.stringify(JSON.parse(before.audit.findings)));
  const key='ecosystem.operationEvidence.'+operationId+'.'+id;
  const saved=db.prepare('SELECT value FROM settings WHERE key=?').get(key) as any;
  if(!saved)continue;
  const e=JSON.parse(saved.value),context={...raw,pages:e.officialPages?.length?e.officialPages:raw.pages,industry:baseline.operation.industry,researchLocation:baseline.operation.location,ecosystemResearch:e};
  const runs=db.prepare("SELECT r.id,s.status,s.answer,s.native_response FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN research_request_budgets b ON b.run_id=r.id WHERE b.operation_id=? AND r.channel='Ecosystem' AND json_extract(r.configuration,'$.businessId')=? AND r.id>1061 ORDER BY r.id").all(operationId,id) as any[];
  const reasoned=runs.filter(r=>r.status==='ecosystem_complete').map(r=>{
   const cached=db.prepare('SELECT value FROM settings WHERE key=?').get('ecosystem.search.'+r.id) as any;
   const output=cached?JSON.parse(cached.value):{};
   return semanticDiscovery(context,r.answer,[...output.sources??[],...output.citations??[]]);
  });
  e.researchLeads=validatedResearchLeads(context,reasoned.flatMap(r=>r.researchLeads));
  e.findings=validatedResearchInterventions(context,reasoned.flatMap(r=>r.findings));
  const update=db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)');
  db.transaction(()=>{update.run(key,JSON.stringify(e));update.run('ecosystem.evidence.'+raw.url,JSON.stringify(e));})();
  const group=baseline.operation.groups.find((g:any)=>g.prospectIds?.includes(id));
  const plan=optimizationPlan({...raw,industry:baseline.operation.industry},group?visibilityFor(id,group.campaignId):{},raw);
  update.run('research.plan.'+operationId+'.'+id,JSON.stringify(plan));
  fixture.push({id,name:before.prospect.business_name,raw,evidence:e,answers:runs.filter(r=>r.status==='ecosystem_complete').map(r=>({runId:r.id,answer:r.answer})),executedQueries:runs.flatMap(r=>{try{return JSON.parse(r.native_response).output?.filter((o:any)=>o.type==='web_search_call'&&o.action?.type==='search').flatMap((o:any)=>o.action.queries??[o.action.query]).filter(Boolean)??[];}catch{return [];}}),beforeLeads:before.plan.holisticStrategy?.researchAgenda?.researchLeads??[],afterLeads:e.researchLeads,selected:plan.initialProject.oneDayScope.recommended,reviewedSources:plan.externalSourceReviews.filter((s:any)=>s.inspectionStatus==='inspected').length});
 }
 assert.equal((db.prepare('SELECT snapshot FROM reports WHERE id=38').get() as any).snapshot,baseline.report.snapshot);
 const body=JSON.stringify({operationId,provenance:'Original saved official pages and retained authorized live provider answers; no synthetic findings or owner permissions',cohort:fixture});
 mkdirSync('output/semantic-cohort',{recursive:true});
 writeFileSync('output/semantic-cohort/replay-fixture.json.gz',gzipSync(body));
 writeFileSync('output/semantic-cohort/replay-fixture.sha256',createHash('sha256').update(body).digest('hex'));
 console.log(JSON.stringify(fixture.map(b=>({name:b.name,leads:b.afterLeads.length,inspectedReviews:b.reviewedSources,selected:b.selected.length})),null,2));
}finally{globalThis.fetch=originalFetch;db.close();}
