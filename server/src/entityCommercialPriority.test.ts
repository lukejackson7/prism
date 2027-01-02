import {fixtureValue} from '../../scripts/strategy-value-fixture.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {compareInterventions,interventionPriority} from './interventionPriority.js';
import {consolidatedWorkload} from './recommendationQuality.js';
import {entityResearchAgenda} from './entityIntelligence.js';
import {ecosystemPlan} from './ecosystemResearch.js';

test('commercially supported external work competes with website structure inside the same eight-hour scope',()=>{
 const website={id:'site',confidence:'high',difficulty:'Low',key:'services',businessPriority:2,implementationImpact:2,
  evidence:[{url:'https://business.example/',excerpt:'Published service scope'}],urls:['https://business.example/'],
  problem:'Reorganize service architecture',work:'Group existing service scope',why:'Make existing supported service information easier to find.'};
 const external={...website,id:'profile',key:'external-evidence',businessPriority:2,implementationImpact:3,
  problem:'Correct the existing profile quote route',work:'Correct the approved inquiry field on the existing record',
  externalIntervention:true,estimatedExternalHours:3,urls:['https://platform.example/record'],
  externalReview:{verified:true,reviewer:'Independent fixture reviewer',proposer:'Fixture proposer',customerBenefit:'Buyers seeking a commercial quote reach the correct team.'},required:['Fixture-only authorized account access']};
 const input=[website,external],before=JSON.stringify(input),scope=consolidatedWorkload(input);
 assert.deepEqual(scope.recommended.map(o=>o.id),['profile']);
 assert.equal(scope.deferred[0].id,'site');assert.ok(scope.estimatedHours<=8);
 assert.match(interventionPriority(external).commercialRelevance,/Specific purchasing/);
 assert.equal(JSON.stringify(input),before);
 const blocker={...website,id:'blocker',businessPriority:0,status:'Confirmed issue',implementationImpact:0};
 assert.ok(compareInterventions(blocker,external)<0);
 assert.ok(compareInterventions({...external,confidence:'medium'},website)>0);
 assert.equal(consolidatedWorkload([{...external,planningOnly:'Publisher timing and permission pending'}]).recommended.length,0);
 const sameValue={...external,externalIntervention:undefined,externalReview:undefined,supportingResearch:{question:'Which team handles commercial quotes?'}};
 assert.equal(compareInterventions({...sameValue,urls:external.urls},sameValue),0,'Destination alone gives neither advantage nor penalty');
 assert.equal(compareInterventions({...website,relatedQuestions:[{uncertain:false,recommendationEligible:false}]},website),0,'Informational visibility is not purchasing-intent evidence');
});

test('distinct grounded issuer investigations survive shared categories without increasing request caps',()=>{
 const url='https://business.example/',text='Business holds North Institute certification and South Guild membership.';
 const leads=['North Institute certification','South Guild membership'].map(subject=>({dimension:'credentials',subject,
  rationale:'Verify the named relationship with the original issuer before presenting it as buyer evidence.',
  buyerQuestion:'Which professional relationships apply to this provider?',query:`Business ${subject} original issuer record`,evidence:[{url,excerpt:text}]}));
 const raw={url,pages:[{url,text}],analysis:{identity:{value:'Business'},researchLeads:leads}};
 const plan=ecosystemPlan(raw);
 assert.equal(plan.questions.filter(q=>q.kind==='credential verification').length,2);
 assert.equal(plan.questions.length,4);
 const duplicate={...raw,analysis:{...raw.analysis,researchLeads:[...leads,{...leads[0],subject:leads[1].subject}]}};
 assert.equal(ecosystemPlan(duplicate).questions.filter(q=>q.query===leads[0].query).length,1);
});

test('profile coverage does not manufacture independent authority, publication or reputation research',()=>{
 const source={url:'https://directory.example/record',identity:'matched',status:'inspected',role:'association or directory',independence:'unverified',passages:[]};
 const raw={url:'https://business.example/',ecosystemResearch:{sources:[source]}};
 const dims=entityResearchAgenda(raw,{}).dimensions;
 assert.equal(dims.find(d=>d.id==='profiles')!.evidence.length,1);
 for(const id of ['authority','publication','credentials','original','reputation'])assert.equal(dims.find(d=>d.id===id)!.evidence.length,0,id);
 const reviewed=entityResearchAgenda({...raw,ecosystemResearch:{sources:[{...source,role:'review platform'}]}},{}).dimensions;
 assert.equal(reviewed.find(d=>d.id==='reputation')!.evidence.length,1);
 assert.match(JSON.stringify(reviewed.find(d=>d.id==='reputation')),/individual claims.*require review/);
 assert.equal(reviewed.find(d=>d.id==='authority')!.evidence.length,0);
 const unresolved=entityResearchAgenda({...raw,ecosystemResearch:{sources:[{...source,role:undefined}]}},{});
 assert.equal(unresolved.unclassifiedSources.length,1);
 assert.match(unresolved.unclassifiedSources[0].nextAction,/ownership, authorship/);
 const knownPlatform=entityResearchAgenda({...raw,ecosystemResearch:{sources:[{...source,url:'https://www.yelp.com/biz/fixture',role:undefined}]}},{});
 assert.equal(knownPlatform.dimensions.find(d=>d.id==='reputation')!.evidence.length,1,'Existing platform classification is a lead, not independent endorsement');
});
