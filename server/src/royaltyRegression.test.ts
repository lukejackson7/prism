import test from 'node:test';
import assert from 'node:assert/strict';
import {royaltyReplay} from './royaltyReplay.js';
import {serviceCategories} from '../../src/serviceCategories.js';
import {validateGeneratedQuestions,prepareGeneratedQuestions,prepareCohortQuestions,customerQuestions} from './customerQuestions.js';
import {allocatePurchasingQuestions,purchasingEligibility} from './purchasingIntelligence.js';
import {conceptEvidence,reconcileComparison,supportedComparison} from './serviceSemantics.js';
import {validatedAssessment} from './assessmentAccuracy.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {packageConfiguration,packageDefinitionVersion} from '../../src/implementationConfiguration.js';

test('assessment 28: normalized verified services and natural purchasing coverage preserve request balance',t=>{
  t.mock.method(globalThis,'fetch',async()=>{throw new Error('Offline validation forbids network requests');});
  const {fixture,originalQuestions,corrected}=royaltyReplay(),before=JSON.stringify(fixture);
  const categories=serviceCategories(fixture.analysis.services);
  for(const service of ['Kitchen remodeling','Bathroom remodeling','Interior painting','Exterior painting','Drywall installation','Drywall repair','Drywall replacement','Finish carpentry'])assert.ok(categories.includes(service),service);
  assert.ok(categories.every((s:string)=>s.length<45&&!/our|highly|surrounding|[.!?]/i.test(s)));
  assert.ok(originalQuestions.some(q=>/Our team is highly knowledgeable/.test(q.query)));
  assert.equal(originalQuestions.length,6,'All original campaign slots, including ceiling repair outside Royalty’s eligible sample');
  assert.ok(originalQuestions.some(q=>/Ceiling repair.*diagnostic or service-call/.test(q.query)));
  assert.equal(corrected.questions.length,10);
  const selection=corrected.questions.filter(q=>q.intendedPurpose==='provider_selection');
  assert.equal(selection.length,6);assert.equal(selection.filter(q=>q.purchasing?.panel==='core').length,4);
  assert.equal(selection.length,originalQuestions.length,'Selection request count is unchanged');
  assert.equal(fixture.assessment.measurementCoverage.planned,12);assert.equal(fixture.assessment.measurementCoverage.valid,10);
  assert.equal(fixture.preservation.requestLedger.length,12);assert.ok(fixture.preservation.requestLedger.every((r:any)=>r.status==='confirmed'));
  assert.equal(fixture.preservation.spendingAuthorization.maxBudget,1);assert.equal(fixture.preservation.spendingAuthorization.authorization.budget,1);
  assert.equal(fixture.preservation.spendingAuthorization.measurementPlan.questionCount,6);
  for(const service of ['Kitchen remodeling','Bathroom remodeling']){
    const q=selection.find(q=>q.service===service);assert.ok(q,service);
    assert.equal(purchasingEligibility('Remodels','Austin, Texas',fixture.analysis.services,q).state,'eligible');
  }
  for(const q of corrected.questions)assert.doesNotMatch(q.query,/Royalty|our team|highly knowledgeable|property eligibility|service.call|\(Remodels\)/i);
  assert.match(selection.find(q=>q.service==='Kitchen remodeling')!.query,/cabinets.*countertops.*layout/);
  assert.match(selection.find(q=>q.service==='Bathroom remodeling')!.query,/tile.*waterproofing.*timelines/);
  assert.equal(JSON.stringify(fixture),before);
  const prepared=prepareCohortQuestions('Remodels','Austin, Texas',customerQuestions('Remodels','Austin, Texas'),[{id:375,services:fixture.analysis.services}]);
  assert.deepEqual(allocatePurchasingQuestions('Remodels','Austin, Texas',prepared.questions,[{id:375,services:fixture.analysis.services}]).questions,corrected.questions);
});

test('assessment 28: raw marketing sentences fail validation and are repaired before allocation',()=>{
  const {fixture,corrected}=royaltyReplay();
  const raw=corrected.questions.map(q=>({...q,rationale:'Customer decision'}));
  const claim=fixture.analysis.services.find((c:any)=>/highly knowledgeable/.test(c.value));
  raw[2]={...raw[2],service:claim.value,query:`For ${claim.value} in Austin, Texas, who should I hire?`};
  const result=validateGeneratedQuestions('Austin, Texas',raw,'Remodels');
  assert.ok(result.failures.some(f=>f.code==='marketing_service'));
  const repaired=prepareGeneratedQuestions('Austin, Texas',raw,'Remodels');
  assert.ok(repaired.questions.every(q=>!/highly knowledgeable/.test(q.query)));
  const allocated=allocatePurchasingQuestions('Remodels','Austin, Texas',raw,[{id:375,services:fixture.analysis.services}]);
  assert.equal(allocated.questions.length,10);assert.ok(allocated.questions.every(q=>!/highly knowledgeable/.test(q.query)));
  assert.ok(allocated.questions.some(q=>q.service==='Kitchen remodeling'));assert.ok(allocated.questions.some(q=>q.service==='Bathroom remodeling'));
  const unsupported=allocatePurchasingQuestions('Remodels','Austin, Texas',customerQuestions('Remodels','Austin, Texas'),[{id:1,services:[{value:'Kitchen remodeling',url:'https://example.com/',excerpt:'We do not offer kitchen remodeling.'}]}]);
  assert.equal(unsupported.allocation.specialty,0,'Negated capabilities cannot support a specialty');
});

test('assessment 28: reconcile warranty against all target evidence and require explicit competitor terms',()=>{
  const {fixture}=royaltyReplay();
  const comparison=fixture.assessment.optimizationPlan.competitors.flatMap((c:any)=>c.comparisons).find((c:any)=>c.feature==='warranty');
  assert.ok(comparison,'Fixture preserves original unsupported comparison');
  const warranty=fixture.analysis.differentiators.find((c:any)=>/one-year warranty/.test(c.excerpt));
  assert.ok(conceptEvidence(warranty.excerpt,'warranty').length);
  assert.equal(reconcileComparison(comparison,[warranty]),undefined);
  assert.equal(reconcileComparison(comparison,fixture.pages),undefined);
  const corrected=validatedAssessment(fixture.assessment,[...fixture.pages,...fixture.analysis.differentiators]);
  assert.ok(corrected.optimizationPlan!.competitors!.every(c=>c.comparisons.every((v:any)=>v.feature!=='warranty')));
  assert.ok(!corrected.optimizationPlan!.businessOpportunities!.some((o:any)=>o.comparativeFeature==='warranty'));
  for(const excerpt of ['Quality guaranteed.','Ask about warranty options.','We use materials with manufacturer warranties.','Most remodeling companies offer a one-year warranty on their services.','Our remodeling services might include a one-year warranty.']){
    const candidate={...comparison,competitorEvidence:[{url:'https://peer.example/',excerpt}]};
    assert.equal(supportedComparison(candidate),false,excerpt);assert.equal(reconcileComparison(candidate,[warranty]),undefined);
  }
  assert.equal(reconcileComparison({...comparison,competitorEvidence:[{excerpt:'Our remodeling services include a one-year warranty.'}]}),undefined,'A policy comparison needs a traceable source URL');
  assert.equal(reconcileComparison({...comparison,semanticStatus:'needs_detail',targetEvidence:[warranty],missingDetails:['duration of coverage']},[warranty]),undefined);
  const detail=reconcileComparison({...comparison,semanticStatus:'needs_detail',targetEvidence:[warranty],missingDetails:['exclusions or claim procedure'],competitorEvidence:[{url:'https://peer.example/',excerpt:'Our remodeling services include a one-year workmanship warranty. Our warranty claim process requires contacting our office.'}]},[warranty]);
  assert.ok(detail);assert.deepEqual(detail.missingDetails,['exclusions or claim procedure']);
});

test('assessment 28: compact evidence registry and empty scope produce investigation only, without changing package facts',t=>{
  t.mock.method(globalThis,'fetch',async()=>{throw new Error('Offline validation forbids network requests');});
  const {fixture,prompt}=royaltyReplay(),before=JSON.stringify(fixture);
  assert.equal(prompt.mode,'investigation_only');
  assert.match(fixture.originalImplementation,/Target a nominal eight-hour engagement/);
  for(const text of [prompt.markdown,prompt.testingMarkdown]){
    assert.match(text,/investigation.only/i);assert.match(text,/Technical inspection does not establish a deficiency, qualified paid work/);
    assert.doesNotMatch(text,/Target a nominal eight-hour|Execute only the recommended batch|Recommended scope fits eight hours|Recommended implementation:|Configure authorized local testing/);
    assert.match(text,/\$750/);assert.match(text,/No paid AI requests are authorized/);
    const context=JSON.parse(text.split('## Selected business context')[1].split('```json\n')[1].split('\n```')[0]);
    const records=context.evidenceSources;
    assert.ok(records.length>0);assert.equal(records.length,new Set(records.map((e:any)=>JSON.stringify([e.url,e.excerpt]))).size);
    const ids=new Set(records.map((e:any)=>e.sourceId));
    assert.ok(records.every((e:any)=>e.excerpt.length<=350));
    assert.ok(records.some((e:any)=>/one-year warranty/.test(e.excerpt)));
    assert.equal(context.measurements.totalSavedSamples,fixture.assessment.samples.length);
    assert.equal(context.measurements.samples.length,fixture.assessment.samples.length);
    assert.equal(context.measurements.questionSources.length,5,'One copy per historical question');
    assert.ok(context.measurements.questionSources.some((q:any)=>/Target marketing wording/.test(q.qualityFlag)));
    const refs=(v:any):void=>{if(Array.isArray(v))v.forEach(refs);else if(v&&typeof v==='object'){if(v.sourceId?.includes(':evidence:'))assert.ok(ids.has(v.sourceId));Object.values(v).forEach(refs);}};refs(context);
    for(const record of records)assert.equal(text.split(JSON.stringify(record.excerpt)).length-1,1,'Each excerpt appears once');
  }
  assert.ok(prompt.markdown.length<fixture.originalImplementation.length*.75);
  // Historical package descriptions predate 2.1's optional strategic-asset text.
  // Current wording/version may evolve; preserve the actual commercial controls.
  for(const key of ['packageId','modules','limits','contentDevelopment','recurring'] as const)assert.deepEqual(prompt.configuration[key],fixture.configuration[key]);
  for(const key of ['price','billing','cadence','modules'] as const)assert.deepEqual(prompt.configuration.packageSnapshot[key],fixture.configuration.packageSnapshot[key]);
  assert.equal(prompt.configuration.packageDefinitionVersion,packageDefinitionVersion);
  assert.equal(JSON.stringify(fixture),before);
  assert.equal(generateImplementationPrompt(fixture).sourceHash,prompt.sourceHash);
  for(const packageId of ['foundation','growth','leadership'] as const){
    const empty=generateImplementationPrompt({...fixture,configuration:packageConfiguration(packageId),assessment:{...fixture.assessment,findings:[],optimizationPlan:{opportunities:[],businessOpportunities:[]}}});
    assert.equal(empty.mode,'investigation_only');assert.doesNotMatch(empty.markdown,/Execute only the recommended batch|Target a nominal eight-hour/);
  }
});
