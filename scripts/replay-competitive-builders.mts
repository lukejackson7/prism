// Offline source-reviewed replay. No provider calls, production writes or client
// publishing. Supplemental proposals are reviewer-authored, not historical AI output.
import Database from 'better-sqlite3';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const directory='output/competitive-builders',operationId='9a265f03-9320-4683-aa97-bd50c99f4e69';
mkdirSync(directory,{recursive:true});
const source=new Database('data/aeo.db',{readonly:true});
const digest=(value:any)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fingerprint=()=>Object.fromEntries(['audits','reports','provider_responses','provider_usage','settings'].map(t=>{
 const hash=createHash('sha256');for(const row of source.prepare('SELECT * FROM '+t+' ORDER BY rowid').iterate())hash.update(JSON.stringify(row)+'\n');return [t,hash.digest('hex')];
}));
const before=fingerprint();
const operation=JSON.parse((source.prepare('SELECT value FROM settings WHERE key=?').get('research.operation.'+operationId) as any).value);
const businesses=operation.items.filter((i:any)=>i.confirmed).map((i:any)=>{
 const audit=source.prepare('SELECT * FROM audits WHERE id=?').get(i.auditId) as any;
 const p=source.prepare('SELECT * FROM prospects WHERE id=?').get(i.id) as any;
 const setting=(key:string)=>JSON.parse((source.prepare('SELECT value FROM settings WHERE key=?').get(key) as any).value);
 return {id:i.id,auditId:i.auditId,auditDate:audit.finished_at,name:p.business_name,raw:{...JSON.parse(audit.findings),industry:operation.industry},
  ecosystem:setting('ecosystem.operationEvidence.'+operationId+'.'+i.id),plan:setting('research.plan.'+operationId+'.'+i.id)};
});
const report=source.prepare('SELECT * FROM reports WHERE id=39').get() as any;report.snapshot=JSON.parse(report.snapshot);
assert.equal(businesses.length,9);assert.equal(report.prospect_id,417);
writeFileSync(directory+'/input.json.gz',gzipSync(JSON.stringify({operation,businesses,report})));
process.env.DATABASE_PATH=':memory:';process.env.NODE_ENV='test';
for(const key of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(key))delete process.env[key];
let externalRequests=0;globalThis.fetch=async()=>{externalRequests++;throw Error('Offline replay forbids requests');};
const {actionableIntelligence}=await import('../server/src/actionableIntelligence.js');
const {generateImplementationPrompt}=await import('../server/src/implementationPrompt.js');
const {validatedResearchInterventions}=await import('../server/src/semanticResearch.js');
const {db}=await import('../server/src/db.js');
const review=JSON.parse(readFileSync('docs/competitive-builders-source-review.json','utf8'));
const results=[];
try{
 for(const b of businesses){
  const sourceReview=review.businesses.find((r:any)=>r.id===b.id);
  const original=digest(b),proposals=sourceReview?.findings??[];
  const raw={...structuredClone(b.raw),ecosystemResearch:structuredClone(b.ecosystem)};
  raw.pages=raw.ecosystemResearch.officialPages;
  const visibility={...b.plan.visibility,observations:structuredClone(b.plan.questions??[]),observedCompetitors:[]};
  const beforeItems=structuredClone(b.plan.opportunities??[]),afterItems=structuredClone(beforeItems);
  const baseline=actionableIntelligence(raw,visibility,beforeItems);
  raw.ecosystemResearch.findings=[...raw.ecosystemResearch.findings,...proposals];
  const admitted=validatedResearchInterventions(raw,proposals);
  assert.equal(admitted.length,proposals.length,b.name+' source review must retain exact original passages');
  const revised=actionableIntelligence(raw,visibility,afterItems);
  const assessment={...report.snapshot,business:b.name,website:raw.url,industry:operation.industry,
   services:raw.analysis.services.map((s:any)=>s.value),verification:raw.verification,samples:visibility.observations.map((s:any)=>({...s,responseId:s.id,prompt:s.query,urls:s.citations??[]})),
   findings:[],optimizationPlan:{...b.plan,...revised,opportunities:afterItems,businessOpportunities:revised.confirmedImplementationOpportunities}};
  const p=generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId:b.id===417?39:0,revision:1,auditId:b.auditId});
  const slug=b.name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
  writeFileSync(`${directory}/${slug}-implementation.md`,'> Derived offline replay; historical assessment and client properties remain unchanged. Report #0 is a synthetic identifier.\n\n'+p.markdown);
  writeFileSync(`${directory}/${slug}-independent-testing.md`,p.testingMarkdown);
  const summary=(plan:any,items:any[])=>({decision:plan.prospectAssessment.decision,scope:plan.initialProject.oneDayScope,
   opportunities:items.map(o=>({id:o.id,category:o.optimizationCategory??(o.status==='Confirmed issue'?'corrective':'competitive'),delivery:o.delivery,problem:o.problem,work:o.work,evidence:o.evidence,commercialRelevance:o.commercialRelevance,planningOnly:o.planningOnly})),rejected:plan.rejectedRecommendations});
  const competitive=afterItems.filter((o:any)=>o.competitiveFinding);
  // Relevance/safety rejection is a valid replay result, never a reason to pad scope.
  if(competitive.some((o:any)=>!o.planningOnly&&revised.initialProject.oneDayScope.recommended.some((r:any)=>r.id===o.id)))assert.equal(p.mode,'implementation',b.name+' selected work must survive the package-aware handoff');
  assert.ok(revised.initialProject.oneDayScope.estimatedHours<=8);
  for(const o of competitive.filter((o:any)=>o.planningOnly))assert.ok(!revised.initialProject.oneDayScope.recommended.some((r:any)=>r.id===o.id));
  const packets=competitive.filter((o:any)=>o.offsitePreparation).map((o:any)=>({opportunity:o.problem,instructions:o.work,
   preparedDeliverable:sourceReview?.preparedDeliverable,sourceAuditId:b.auditId,sourceObservedAt:b.auditDate,
   sourceExtracts:o.evidence,commercialRelevance:o.commercialRelevance,validation:o.independentAcceptance,status:'Prepared from saved public evidence; independent current verification pending. No client change, outreach or publication.'}));
  writeFileSync(`${directory}/${slug}-preparation.json`,JSON.stringify(packets,null,2));
  results.push({id:b.id,name:b.name,auditId:b.auditId,before:summary(baseline,beforeItems),after:summary(revised,afterItems),competitive:competitive.map((o:any)=>({id:o.id,delivery:o.delivery,opportunity:o.problem,commercialRelevance:o.commercialRelevance,selected:revised.initialProject.oneDayScope.recommended.some((r:any)=>r.id===o.id)})),prompt:{mode:p.mode,bytes:Buffer.byteLength(p.markdown)},sourcePacketCount:packets.length});
  assert.equal(digest(b),original);
 }
 assert.equal(externalRequests,0);assert.deepEqual(fingerprint(),before);
 const summary={operationId,assessment:39,basis:review.basis,inputSha256:digest({operation,businesses,report}),externalRequests,additionalProviderCost:0,productionUnchanged:true,sourceFingerprints:before,results};
 writeFileSync(directory+'/comparison.json',JSON.stringify(summary,null,2));
 writeFileSync(directory+'/comparison.md',`# Custom home builder replay\n\nOperation ${operationId}; assessment #39 is Bill Taute Homes. Nine confirmed businesses. Zero external requests or additional provider cost; source audit, report, response, usage and settings fingerprints are unchanged.\n\n${review.basis}\n\n| Business | Baseline selected | Revised selected | Competitive stages (selected / total) | Hours |\n|---|---:|---:|---|---:|\n`+results.map(r=>`| ${r.name} | ${r.before.scope.recommended.length} | ${r.after.scope.recommended.length} | ${r.competitive.filter((c:any)=>c.selected).length} / ${r.competitive.length}: ${r.competitive.map((c:any)=>c.delivery).join(', ')} | ${r.after.scope.estimatedHours} |`).join('\n')+'\n\nThe comparison tests strategy admission and handoff, not live model generation, implementation completion, ranking or revenue. An independent original-source checker is still required before client changes. See comparison.json for exact proposals, evidence, exclusions and scope.\n');
 console.log(JSON.stringify({externalRequests,additionalProviderCost:0,results:results.map(r=>({name:r.name,baseline:r.before.scope.recommended.length,revised:r.after.scope.recommended.length,hours:r.after.scope.estimatedHours,competitive:r.competitive}))},null,2));
}finally{db.close();source.close();}
