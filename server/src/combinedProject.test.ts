import test from 'node:test';
import assert from 'node:assert/strict';
import {commercialQualification} from './recommendationQuality.js';
import {competitiveFindingSchema} from './competitiveOptimization.js';
import {supportedComparison} from './serviceSemantics.js';

const item=(id:string,contribution:string,significance='substantive')=>{
 const evidence=[{url:`https://example.com/${id}`,excerpt:`Verified evidence for ${id}`}];
 return {id,key:'services',status:'Improvement opportunity',confidence:'high',problem:`Opportunity ${id}`,work:`Improve documented service information for ${id}`,urls:[evidence[0].url],evidence,
  valueAssessment:{currentState:evidence,buyerDecision:`Decision ${id}`,incrementalValue:`Specific contribution ${id}`,significance,contribution,visibilityContribution:'Unmeasured',equivalenceCheck:'Review existing material',alternativesConsidered:'No change',valueFor750:'insufficient',valueReason:'Useful as part of a broader project',combinedValueFor750:'sufficient',combinedValueReason:'Together service scope and evidence support a specific purchasing decision.'}};
};
test('complementary substantive contributions can qualify one engagement',()=>{
 const a=item('scope','buyer-decision'),b=item('evidence','source-evidence');
 assert.equal(commercialQualification([a],true).suitable,false);
 const result=commercialQualification([a,b],true);
 assert.equal(result.suitable,true);assert.equal(result.workload.recommended.length,2);assert.ok(result.workload.range.max<=8);
 assert.equal(commercialQualification([a,b],false).suitable,false);
});
test('minor, duplicate, ungrounded and fact-dependent work cannot create a package',()=>{
 const a=item('scope','buyer-decision'),b=item('evidence','source-evidence','minor');
 assert.equal(commercialQualification([a,b],true).suitable,false);
 assert.equal(commercialQualification([a,item('other','buyer-decision')],true).suitable,false);
 const ungrounded=item('bad','source-evidence');ungrounded.valueAssessment.currentState=[{url:'https://example.com/bad',excerpt:'Invented'}];
 assert.equal(commercialQualification([a,ungrounded],true).suitable,false);
 assert.equal(commercialQualification([a,{...item('facts','source-evidence'),required:['[OWNER: provide actual certification]']}],true).suitable,false);
});
test('developmental category survives the finding contract',()=>{
 const text='A specific documented buyer decision and evidence';
 const c={kind:'competitive',optimizationCategory:'developmental',opportunity:text,targetUrl:'https://example.com',delivery:'existing-page',content:'existing',evidence:[{url:'https://example.com',excerpt:text}],mechanism:text,actions:text,commercialRelevance:text,buyerQuestion:text,permissions:[text],independentValidation:[text],counterevidence:text};
 assert.equal(competitiveFindingSchema.parse(c).optimizationCategory,'developmental');
 assert.equal(competitiveFindingSchema.safeParse({...c,optimizationCategory:'invented'}).success,false);
});
test('competitive differences need specific competitor evidence, not a recommendation alone',()=>{
 const comparison={feature:'warranty',competitorEvidence:[{url:'https://competitor.example/warranty',excerpt:'We guarantee our workmanship for two years.'}]};
 assert.equal(supportedComparison(comparison),true);
 assert.equal(supportedComparison({...comparison,competitorEvidence:[{url:'https://competitor.example',excerpt:'An AI recommended this business.'}]}),false);
});
