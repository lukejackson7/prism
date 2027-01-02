import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {optimizationPlan} from '../server/src/optimization.js';
import {validatedAssessment} from '../server/src/assessmentAccuracy.js';
import {generateImplementationPrompt} from '../server/src/implementationPrompt.js';
import {inspectEcosystemSource} from '../server/src/ecosystemResearch.js';
import {interventionValue} from '../server/src/interventionValue.js';
import {db,migrateCore} from '../server/src/db.js';
import {initIntelligence} from '../server/src/intelligenceStore.js';
import {initResearchBudgets} from '../server/src/researchBudget.js';
import {ecosystemSearchQuote} from '../server/src/ecosystemDispatch.js';
const folder='output/strategy-correction';mkdirSync(folder,{recursive:true});
let externalCalls=0;globalThis.fetch=async()=>{externalCalls++;throw Error('Frozen replay prohibits network and paid research');};
const load=(name:string)=>JSON.parse(gunzipSync(readFileSync('server/src/fixtures/'+name+'.json.gz')).toString());
const dallas=load('dallas-strategy-evidence');
const metrics=(p:any)=>({qualified:p?.prospectAssessment?.decision==='Ready to pitch',selected:p?.initialProject?.oneDayScope?.recommended??p?.initialProject?.deliverables??[],
 genericTemplates:(p?.opportunities??[]).filter((o:any)=>/^(?:proactive|corroboration):/.test(o.id)).length,
 critical:(p?.criticalFindings??[]).map((o:any)=>({problem:o.problem,disposition:o.executionDisposition})),
 rejected:(p?.rejectedRecommendations??[]).map((o:any)=>({problem:o.problem,reason:o.rejectionReason})),
 valueReview:p?.valueReview??[],deferred:p?.initialProject?.oneDayScope?.deferred??[]});
const outcomes:any[]=[];
function replay(dataset:string,b:any,raw:any,baseline:any,visibility:any){
 const before=JSON.stringify(raw);
 const ecosystem=raw.ecosystemResearch;
 const sources=(ecosystem?.sources??[]).map((s:any)=>({...s,...inspectEcosystemSource(raw,s,{pages:(s.passages??[]).map((p:any)=>({...p,text:p.excerpt,status:200}))},s.observedAt)}));
 const input={...raw,...(ecosystem?{ecosystemResearch:{...ecosystem,sources}}:{})};
 const after=optimizationPlan(input,visibility??{});
 if(JSON.stringify(raw)!==before)throw Error('Replay mutated original evidence');
 const selected=after.initialProject.oneDayScope.recommended.map((r:any)=>after.businessOpportunities.find((o:any)=>o.id===r.id&&o.problem===r.problem));
 const valueReview=selected.map((o:any)=>({problem:o.problem,work:o.work,evidence:o.evidence,evaluation:interventionValue(o),verdict:interventionValue(o).sufficient?'Candidate value substantiated; buyer acceptance and independent completion still required':'Insufficient'}));
 const result={dataset,id:b.id,name:b.business_name,before:metrics(baseline),after:metrics(after),engagementReview:valueReview,
 externalVerification:{attempts:sources.length,beforeMatched:(ecosystem?.sources??[]).filter((s:any)=>s.status==='inspected'&&s.identity==='matched').length,afterMatched:sources.filter((s:any)=>s.status==='inspected'&&s.identity==='matched').length,unavailable:sources.filter((s:any)=>s.status==='unavailable').length},
 additionalPaidRequests:0,additionalProviderCost:0};outcomes.push(result);
}
for(const b of dallas.businesses.filter((b:any)=>b.confirmed))replay('Dallas roofing',b,{...b.raw,industry:dallas.operation.industry,researchLocation:dallas.operation.location,ecosystemResearch:b.ecosystem??undefined},b.plan,b.plan?.questions?{observations:b.plan.questions,observedCompetitors:b.plan.competitors?.flatMap((c:any)=>c.observations??[])??[]}:{});
const refinementFile='server/src/fixtures/dallas-strategy-refinement.json.gz';
const refinement=existsSync(refinementFile)?JSON.parse(gunzipSync(readFileSync(refinementFile)).toString()):undefined;
if(refinement)for(const b of dallas.businesses.filter((b:any)=>b.confirmed)){
 const result=refinement.passes.flatMap((p:any)=>p.outcomes).filter((o:any)=>o.id===b.id).at(-1);
 const sources=[...b.ecosystem?.sources??[],...result.newSources.filter((s:any)=>!s.officialService)];
 const pages=[...b.raw.pages,...b.ecosystem?.officialPages?.filter((p:any)=>!b.raw.pages.some((q:any)=>p.url===q.url))??[]];
 replay('Dallas bounded live refinement',b,{...b.raw,pages,industry:dallas.operation.industry,researchLocation:dallas.operation.location,ecosystemResearch:{...b.ecosystem,officialPages:pages,sources,findings:result.findings}},b.plan,{observations:b.plan?.questions??[]});
}
const builders=load('builders-assessment-44');
for(const b of builders.businesses.filter((b:any)=>b.confirmed))replay('Home builders #44',b,{...b.raw,industry:builders.operation.industry,researchLocation:builders.operation.location,ecosystemResearch:b.ecosystem},b.plan,b.plan?.questions?{observations:b.plan.questions}:{});
for(const name of ['hvac-full-research','pest-full-research','electrician-full-research']){
 const fixture=load(name);
 for(const b of fixture.businesses.filter((b:any)=>b.confirmed)){
  const s=fixture.sources.find((s:any)=>s.id===b.auditId);
  if(s)replay(name,b,{...s.findings,pages:s.pages,verification:b.verification,industry:fixture.parameters.industry},b.optimizationPlan,{...b.visibility,observations:b.classifications??b.visibility?.observations??[]});
 }
}
const assessments=dallas.reports.map((r:any)=>{
 const b=r.id===45?dallas.businesses.find((b:any)=>b.id===487):builders.businesses.find((b:any)=>b.id===r.snapshot.prospectId||b.business_name===r.snapshot.business);
 const raw=b?.raw??{};
 const a=validatedAssessment(r.snapshot,raw.pages??[]);
 const prompt=generateImplementationPrompt({assessment:a,analysis:raw.analysis??{},pages:raw.pages??[],reportId:r.id,revision:r.revision,auditId:r.audit_id});
 writeFileSync(`${folder}/assessment-${r.id}-implementation.md`,prompt.markdown);
 writeFileSync(`${folder}/assessment-${r.id}-testing.md`,prompt.testingMarkdown);
 return {id:r.id,business:a.business,before:metrics(r.snapshot.optimizationPlan),after:metrics(a.optimizationPlan),promptMode:prompt.mode};
});
const datasets=[...new Set(outcomes.map(o=>o.dataset))].map(dataset=>{
 const rows=outcomes.filter(o=>o.dataset===dataset);
 return {dataset,businesses:rows.length,beforeQualified:rows.filter(o=>o.before.qualified).length,afterQualified:rows.filter(o=>o.after.qualified).length,beforeSelected:rows.reduce((s,o)=>s+o.before.selected.length,0),afterSelected:rows.reduce((s,o)=>s+o.after.selected.length,0),beforeGeneric:rows.reduce((s,o)=>s+o.before.genericTemplates,0),afterGeneric:rows.reduce((s,o)=>s+o.after.genericTemplates,0),beforeMatchedSources:rows.reduce((s,o)=>s+o.externalVerification.beforeMatched,0),afterMatchedSources:rows.reduce((s,o)=>s+o.externalVerification.afterMatched,0),criticalFindings:rows.reduce((s,o)=>s+o.after.critical.length,0)};
});
// Compare reservation envelopes at each historical request's own configured
// rates. This is neither a bill estimate nor a fresh provider/model experiment.
migrateCore();initIntelligence(false);initResearchBudgets();
const key=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='offline-quote-only';
const reservationComparison:any[]=[];
try{for(const r of dallas.costs.filter((r:any)=>r.channel==='Ecosystem')){
 const c=JSON.parse(r.configuration),b=dallas.businesses.find((b:any)=>b.id===c.businessId);if(!b)continue;
 db.prepare("UPDATE intelligence_providers SET enabled=1,pricing_confirmed=1,input_rate=?,output_rate=?,search_rate=?,tokens=? WHERE provider='openai'").run(c.inputRate,c.outputRate,c.searchRate,c.tokens);
 const context={...b.raw,industry:dallas.operation.industry,researchLocation:dallas.operation.location,ecosystemResearch:{...b.ecosystem,reviewInspectedSources:c.kind==='inspected source opportunities'}};
 const quote=ecosystemSearchQuote(context,b.id,'openai',[],[c.kind]);
 const q=quote.requests.find((q:any)=>q.query===c.query)??quote.requests[0];
 if(q)reservationComparison.push({runId:r.id,kind:c.kind,before:c.reservation,after:q.reservation});
}}finally{if(key===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=key;}
const result={datasets,assessments,outcomes,externalCalls,additionalProviderCost:0,dallasOriginalCommitment:dallas.costs.reduce((s:number,r:any)=>s+(r.reported??r.reserved??0),0),
 liveRefinement:refinement?{requests:refinement.responses.length,committedBefore:refinement.passes[0].committedBefore,committedAfter:refinement.passes.at(-1).committedAfter,selected:refinement.passes.reduce((s:number,p:any)=>s+p.selected,0),limitation:'These are saved live reasoning results, reproduced offline. No current search or new model response is simulated.'}:undefined,
 reservationComparison:{matchedRequests:reservationComparison.length,before:reservationComparison.reduce((s,r)=>s+r.before,0),after:reservationComparison.reduce((s,r)=>s+r.after,0),method:'Same saved research-family request count and historical configured rates; current bounded context and instructions. No dispatch. Source behavior and competitor inputs vary in a real run; reservations include conservative byte/token and search assumptions, not expected bills.',requests:reservationComparison},
 limitations:['Frozen replay evaluates admission and qualification; it does not simulate new model reasoning or demonstrate improved live discovery yield.','Historical proposals without a current-state value assessment are deferred, rather than retroactively assigned commercial value.','Independent completion and subsequent comparable visibility measurement remain required. No visibility or revenue improvements measured.'],
 fixtureHash:createHash('sha256').update(readFileSync('server/src/fixtures/dallas-strategy-evidence.json.gz')).digest('hex')};
writeFileSync(folder+'/replay.json',JSON.stringify(result,null,2));console.log(JSON.stringify({datasets,assessments:assessments.map(({before,after,...a}:any)=>({...a,before:before.qualified,after:after.qualified})),externalCalls},null,2));
