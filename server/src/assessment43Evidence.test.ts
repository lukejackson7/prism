import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {competitiveFindingRejection,competitiveOptimizations} from './competitiveOptimization.js';
import {interventionFitRejection} from './interventionClaims.js';
import {semanticDiscovery} from './semanticResearch.js';
import {validatedAssessment} from './assessmentAccuracy.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {packageConfiguration} from '../../src/implementationConfiguration.js';
import {evidenceAdmission} from './evidenceAdmission.js';

const saved=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/assessment-43.json.gz',import.meta.url))).toString());
const a=saved.assessment,raw={...saved.raw,industry:a.industry,ecosystemResearch:a.optimizationPlan.holisticStrategy.ecosystemResearch};
const proposals=a.optimizationPlan.opportunities.filter((o:any)=>o.competitiveFinding).map((o:any)=>o.competitiveFinding);
const model=proposals.find((c:any)=>c.delivery==='existing-page'),packet=proposals.find((c:any)=>c.delivery==='preparation');

test('assessment 43 withholds municipal assertions while preserving the model-home intervention and source history',()=>{
 const original=JSON.stringify(saved);
 assert.equal(competitiveFindingRejection(raw,model),'');
 assert.match(competitiveFindingRejection(raw,packet),/Verification dependency.*Hutto/);
 assert.match(competitiveFindingRejection(raw,packet),/Austin/);
 const result=validatedAssessment(a,raw.pages),scope=result.optimizationPlan!.initialProject!.oneDayScope;
 assert.ok(scope.recommended.some((o:any)=>o.work===model.actions));
 assert.ok(!scope.recommended.some((o:any)=>o.work===packet.actions));
 assert.ok(scope.estimatedHours<=8);
 assert.ok(result.optimizationPlan!.rejectedRecommendations!.some((o:any)=>o.work===packet.actions&&/Verification dependency/.test(o.rejectionReason)));
 assert.equal(JSON.stringify(saved),original);
 const p=generateImplementationPrompt({assessment:a,analysis:raw.analysis,pages:raw.pages,reportId:43,revision:1,auditId:saved.auditId,configuration:saved.configuration});
 assert.equal(p.mode,'implementation');assert.equal(p.configuration.contentDevelopment,false);
 assert.match(p.markdown,/Content Development: Disabled/);assert.ok(p.markdown.includes(model.actions));
 assert.ok(!p.markdown.includes(packet.actions),'Unsupported work cannot leak through implementation or strategy context');
 assert.ok(!p.testingMarkdown.includes(packet.actions));
});

test('material external references cannot be hidden in any competitive proposal field',()=>{
 for(const field of ['opportunity','mechanism','actions','commercialRelevance','buyerQuestion','counterevidence','permissions','independentValidation']){
  const claim='Quote the City of Hutto agreement and its named contractor.';
  const changed={...model,[field]:Array.isArray(model[field])?[...model[field],claim]:model[field]+' '+claim};
  assert.match(competitiveFindingRejection(raw,changed),/Verification dependency/,field);
 }
 const claim='Use https://municipal.example/original-record for the project facts.';
 assert.match(competitiveFindingRejection(raw,{...model,actions:model.actions+' '+claim}),/external URL/);
 const pending=semanticDiscovery(raw,JSON.stringify({findings:[packet]}),[]);
 assert.equal(pending.findings.length,0);assert.equal(pending.pendingFindings.length,1);
 assert.deepEqual(pending.pendingFindings[0].verificationUrls,[],'Unavailable original URL is explicit, never guessed or fetched');
 assert.match(pending.pendingFindings[0].verificationDependencies[0],/Hutto/);
 assert.match(pending.pendingFindings[0].verificationDependencies[0],/Austin/);
 assert.match(evidenceAdmission({key:'clarity',evidence:model.evidence,work:'Quote the City of Hutto agreement in the draft.'},raw),/Verification dependency/,'Ordinary intervention work uses the same boundary');
});

test('each named original requires its own exact inspected support, independently of preparation or public delivery',()=>{
 const url='https://municipal.example/hutto',other='https://municipal.example/austin';
 const evidence=[...model.evidence,{url,excerpt:'City of Hutto agreement names North By Northwest for commercial landscape maintenance.'}];
 const source={url,status:'inspected',identity:'matched',passages:[evidence.at(-1)]};
 const context={...raw,ecosystemResearch:{sources:[source],expiresAt:new Date(Date.now()+86400000).toISOString()}};
 const proposal={...model,evidence,actions:model.actions+' Quote the City of Hutto agreement.'};
 assert.equal(competitiveFindingRejection(context,proposal),'');
 assert.match(competitiveFindingRejection(context,{...proposal,actions:proposal.actions+' Cite the Austin award report.'}),/Austin/);
 assert.match(competitiveFindingRejection({...context,ecosystemResearch:{...context.ecosystemResearch,sources:[{...source,status:'unavailable'}]}},proposal),/inspected/);
 assert.match(competitiveFindingRejection(context,{...proposal,evidence:[...evidence,{url:other,excerpt:'Austin award report names North By Northwest.'}]}),/inspected/);
 assert.match(competitiveFindingRejection(context,{...proposal,externalClaims:[{claim:'Quote the City of Hutto agreement.',evidence:[{url:other,excerpt:'Austin award report names North By Northwest.'}]}]}),/external claim/);
});

test('scope relevance is separate from evidence availability and preserves relevant strategic preparation',()=>{
 assert.match(interventionFitRejection(packet),/Purchasing relevance/);
 assert.equal(interventionFitRejection({...packet,mechanism:'A relevant commercial landscaping contract documents comparable maintenance scope.',actions:'Prepare a private source packet of this documented maintenance scope.',commercialRelevance:'Supports property managers comparing landscape maintenance scope.',counterevidence:'Cancel if the record is unrelated to the requested work.'}),'');
 const c={...model,delivery:'preparation',actions:'Prepare a private source packet of the published model-home landscaping evidence for builder review. Do not publish or contact publishers.'};
 const items=competitiveOptimizations({...raw,ecosystemResearch:{...raw.ecosystemResearch,findings:[c]}});
 assert.equal(items.length,1);assert.equal(items[0].contentDevelopmentRequired,false);
});

test('the selected package content setting reaches assessment qualification without bypassing missing evidence',()=>{
 const c={...model,delivery:'preparation',content:'new',actions:'Draft a model-home landscaping case study from the existing authorized project evidence for builder review. Do not publish.'};
 const items=competitiveOptimizations({...raw,ecosystemResearch:{...raw.ecosystemResearch,findings:[c]}});
 const assessment={...a,optimizationPlan:{...a.optimizationPlan,opportunities:items,businessOpportunities:items}};
 const configuration={...packageConfiguration(),contentDevelopment:true};
 assert.equal(validatedAssessment(assessment,raw.pages).optimizationPlan!.initialProject!.oneDayScope.recommended.length,0);
 assert.equal(validatedAssessment(assessment,raw.pages,configuration).optimizationPlan!.initialProject!.oneDayScope.recommended.length,1);
 const prompt=generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId:43,revision:1,auditId:saved.auditId,configuration});
 assert.equal(prompt.configuration.contentDevelopment,true);assert.match(prompt.markdown,/Content Development: Enabled/);
 assert.ok(!validatedAssessment(a,raw.pages,configuration).optimizationPlan!.initialProject!.oneDayScope.recommended.some((o:any)=>o.work===packet.actions));
});


test('assessment 43 paired handoffs keep explicit selected IDs, gated work and bounded acceptance consistent',()=>{
 const p=generateImplementationPrompt({assessment:a,analysis:raw.analysis,pages:raw.pages,reportId:43,revision:1,auditId:saved.auditId,configuration:saved.configuration});
 const scope=(markdown:string)=>JSON.parse(markdown.split('## Consolidated implementation scope\n')[1].split('\nIndividual task estimates')[0]);
 const implementation=scope(p.markdown),validation=scope(p.testingMarkdown);
 assert.deepEqual(implementation,validation);
 assert.deepEqual(new Set(implementation.recommendedTaskIds),new Set(['assessment:43:opportunity:1']));
 assert.ok(implementation.deferred.some((o:any)=>o.id==='assessment:43:opportunity:3'&&/Owner-dependent/.test(o.reason)));
 const batched=implementation.batches.flatMap((b:any)=>b.taskIds);
 assert.equal(batched.length,new Set(batched).size);
 assert.deepEqual(new Set(batched),new Set(implementation.recommendedTaskIds));
 for(const deferred of implementation.deferred)assert.ok(!batched.includes(deferred.id));
 assert.doesNotMatch(JSON.stringify(implementation),/taskIndexes/);
 for(const markdown of [p.markdown,p.testingMarkdown]){
  assert.doesNotMatch(markdown,/locate its documented planning and approval process/);
  assert.match(markdown,/exact URL and local file\/CMS target/);
  assert.match(markdown,/destination as BLOCKED until resolved/);
  assert.match(markdown,/owner-dependent facts\/rights\/approvals and access-dependent work/);
  assert.match(markdown,/local implementation acceptance/);
  assert.match(markdown,/full selected engagement completion/);
  assert.match(markdown,/production readiness/);
  assert.match(markdown,/subsequent AI visibility measurement/);
  assert.match(markdown,/active inspection, implementation, independent validation and handoff effort separately from elapsed waiting/);
  assert.match(markdown,/Agent runtime is not the service delivery estimate/);
  const shared='Published content matches approved facts and the agreed work.';
  assert.equal(markdown.split(shared).length-1,1,'Repeated task validation appears once');
 }
});
