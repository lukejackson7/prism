import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {ecosystemPlan,prioritizeSources,sourceRelevance} from '../server/src/ecosystemResearch.js';
import {ecosystemEvidence} from '../server/src/ecosystemEvidence.js';
import {optimizationPlan} from '../server/src/optimization.js';
import {primaryServiceRelevant} from '../server/src/interventionTargeting.js';
import {validatedAssessment} from '../server/src/assessmentAccuracy.js';
type Row=Record<string,any>;
export function plumbingPrecisionReplay(){
 const bytes=readFileSync('server/src/fixtures/plumbing-precision.json.gz');
 const manifest=JSON.parse(readFileSync('server/src/fixtures/plumbing-precision.manifest.json','utf8'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256,'Original saved replay evidence must remain unchanged');
 const fixture=JSON.parse(gunzipSync(bytes).toString());
 const results=fixture.records.map((r:Row)=>{
   const raw={...r.raw,industry:'Plumbing',researchLocation:'Austin, Texas'};
   const evidence=ecosystemEvidence(r.sidecar,raw);
   const candidates=prioritizeSources(raw,r.sidecar?.sources??[]);
   const plan=optimizationPlan({...raw,ecosystemResearch:evidence},r.visibility,r.raw);
   const questions=ecosystemPlan(raw).questions;
   for(const o of plan.businessOpportunities.filter((o:Row)=>['services','questions','clarity','expertise'].includes(o.key)))for(const url of o.affectedUrls??o.urls??[]){
     const page=raw.pages.find((p:Row)=>p.url===url);assert.ok(page&&primaryServiceRelevant(raw,page),r.name+': '+url);
   }
   assert.ok(plan.initialProject.oneDayScope.estimatedHours<=8);
   assert.ok(questions.length<r.sidecar.plan.questions.length);
   const summary=(p:Row)=>({decision:p.prospectAssessment.decision,projects:p.initialProject.deliverables.map((d:Row)=>({problem:d.problem,work:d.work,pages:d.pages,validation:d.validation})),hours:p.initialProject.oneDayScope.range,proactive:p.opportunities.filter((o:Row)=>o.id?.startsWith('proactive:')).map((o:Row)=>({problem:o.problem,work:o.work,pages:o.affectedUrls}))});
   return {id:r.id,name:r.name,before:{...summary(r.before),queries:r.sidecar.plan.questions,sources:r.sidecar.sources.map((s:Row)=>({url:s.url,identity:s.identity})),claims:r.sidecar.claims.comparisons},
     after:{...summary(plan),queries:questions,sources:candidates.map((s:Row)=>({url:s.url,identity:s.identity})),rejectedSources:r.sidecar.sources.filter((s:Row)=>!sourceRelevance(raw,s).eligible).map((s:Row)=>({url:s.url,reason:sourceRelevance(raw,s).reason})),claims:evidence.claims.comparisons},
     plan,raw};
 });
 assert.equal(results.length,10);
 const abc=results.find((r:Row)=>r.id===198),reliant=results.find((r:Row)=>r.id===398);
 assert.ok(abc.before.projects.some((p:Row)=>p.pages.some((u:string)=>/filter-replacement/.test(u))));
 assert.ok(!JSON.stringify(abc.after.projects).includes('filter-replacement'));
 assert.ok(!abc.after.claims.some((c:Row)=>/Austin Chamber|512.478.9383|535 E 5th/.test(c.external.value)));
 assert.ok(!reliant.after.claims.some((c:Row)=>/ProsGrade|Cloudline|\["US","CA"\]/.test(c.external.value)));
 assert.ok(reliant.after.claims.some((c:Row)=>c.field==='phone'&&c.external.value==='(512) 222-6029'));
 const saved=JSON.parse(fixture.report.snapshot),cox=results.find((r:Row)=>r.id===400);
 const corrected=validatedAssessment({...saved,optimizationPlan:cox.plan},cox.raw.pages);
 assert.deepEqual(corrected.samples,saved.samples);
 assert.deepEqual(corrected.settings,saved.settings);
 assert.equal(corrected.optimizationPlan?.initialProject?.deliverables.length,0,'Historical copy work has no demonstrated substantive engagement value');
 const beforeQueries=results.reduce((n:number,r:Row)=>n+r.before.queries.length,0),afterQueries=results.reduce((n:number,r:Row)=>n+r.after.queries.length,0);
 return {operationId:fixture.operationId,fixtureSha256:createHash('sha256').update(bytes).digest('hex'),externalRequests:0,
   beforeQueries,afterQueries,report34:{business:saved.business,beforeProjects:saved.optimizationPlan.initialProject.deliverables.length,afterProjects:corrected.optimizationPlan?.initialProject?.deliverables.length,samplesUnchanged:true,settingsUnchanged:true},
   results:results.map(({plan,raw,...r}:Row)=>r)};
}
