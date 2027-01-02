import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyAnswer} from './answerClassification.js';
import {materialConflicts,groundAnalysis} from './optimization.js';
import {currentVerification} from './verification.js';
import {customerQuestions,offeringMatches} from './customerQuestions.js';
import {serviceCategories} from '../../src/serviceCategories.js';
import {actionableIntelligence} from './actionableIntelligence.js';

test('distinct names, official row links, neutral examples, source lists and concluding recommendations',()=>{
  const answer='Providers to consider:\n| Provider | Details |\n|---|---|\n| **ATX Lawn Co.** | [Official](https://atxlawnco.com/) |\n| **ATX Lawn** | [Official](https://atxlawn.com/) |';
  assert.equal(classifyAnswer(answer,['ATX Lawn'],'atxlawn.com',['ATX Lawn Co.']).mentioned,1);
  assert.equal(classifyAnswer('| **ATX Lawn Co.** | Recommended |',['ATX Lawn'],'atxlawn.com').mentioned,0);
  assert.equal(classifyAnswer('For example, ATX Lawn Co. lists monthly plans.',['ATX Lawn'],'atxlawn.com').mentioned,0);
  assert.equal(classifyAnswer('- **Services included:** For example, ATX Lawn Co. lists mowing.',['ATX Lawn Co.']).classification,'neutral_mention');
  assert.equal(classifyAnswer('## Austin shortlist\nDirectory-based choices; confirm availability.\n| Provider | Fit |\n| Just Right Lawns | Mowing |',['Just Right Lawns']).classification,'shortlist_inclusion');
  assert.equal(classifyAnswer('This is a starting list, not a ranking.\n| Provider | Fit |\n| 50K Professional Lawn Services | Mowing |',['50K Professional Lawn Services LLC']).recommended,1);
  assert.equal(classifyAnswer('Providers with public contacts:\n| Provider | Source |\n| Grass Works | [Contact](https://grassworksaustin.com/) |',['Grass Works Lawn Care'],'grassworksaustin.com').classification,'neutral_mention');
  assert.equal(classifyAnswer('Grass Works Lawn Care offers maintenance.\nFor established maintenance, start with Grass Works.',['Grass Works Lawn Care']).classification,'direct_recommendation');
  assert.equal(classifyAnswer('Avoid Alpha Care.',['Alpha Care']).classification,'negative_recommendation');
  assert.equal(classifyAnswer('Sources:\n| Alpha Care | source |',['Alpha Care']).classification,'citation');
  assert.equal(classifyAnswer('Recommend Alpha Care.\nAvoid Alpha Care.',['Alpha Care']).reviewRequired,true);
});

test('negated identity conflicts and corroborated official metadata recover without inferring geography or referrals',()=>{
  assert.deepEqual(materialConflicts(['Page-scope distinction, not a different identity.','No material identity conflict found.']),[]);
  assert.equal(materialConflicts(['Different business identities.','This is not the same business.']).length,2);
  const url='https://official.example/',companyName='House To House Lawn Care',text='We offer lawn mowing. Serving South Austin. Sprinkler Repair - Other Property Maintenance.';
  const claim=(value:string,excerpt=text)=>({value,url,excerpt,confidence:'high'});
  const source={identity:claim(companyName,'Invented body passage'),services:[claim('lawn mowing'),claim('Sprinkler Repair','Sprinkler Repair - Other Property Maintenance.')],areas:[claim('Austin')],assessments:[],conflicts:[]};
  const raw={url,pages:[{url,text,title:companyName,companyName},{url:url+'lawn',text,title:'Lawn Service | '+companyName,companyName}],analysisSource:source};
  const v=currentVerification(raw,{website:url},'Lawn care','Austin TX');
  assert.equal(v.identity,'verified');assert.equal(v.geographicRelevance,'verified');assert.equal(v.commercialEligible,true);
  assert.ok(!v.services.some((s:any)=>s.value==='Sprinkler Repair'));
  const rejected=groundAnalysis({...source,services:[claim('Sprinkler Repair','Sprinkler Repair - Other Property Maintenance.')]},raw.pages);
  assert.equal(rejected.services.length,0);
  const single=currentVerification({...raw,pages:[{url,text,title:'Unrelated title',companyName}],analysisSource:source},{website:url},'Lawn care','Austin TX');
  assert.notEqual(single.identity,'verified');
});

test('diverse questions retain accurate dimensions and specialty scoring requires actual offerings',()=>{
  const claims=[{value:'We offer mowing, edging, weed control and fertilization.'}];
  const questions=customerQuestions('Lawn care','Austin TX',claims);
  assert.equal(questions.length,10);assert.equal(new Set(questions.map(q=>q.query)).size,10);
  assert.ok(new Set(questions.map(q=>q.intent)).size>=8);
  assert.ok(questions.every(q=>q.location==='Austin TX'));
  assert.ok(questions.some(q=>q.service==='Weed control'));
  assert.equal(offeringMatches('Weed control','Lawn care',claims),true);
  assert.equal(offeringMatches('Irrigation services','Lawn care',claims),false);
  assert.deepEqual(serviceCategories([...claims,...claims]),['Lawn mowing','Edging','Fertilization','Weed control']);
});

test('cosmetic inconsistencies do not qualify prospects; overlapping page work forms a single project',()=>{
  const raw={verification:{commercialEligible:true},analysis:{identity:{value:'Target'},services:[{value:'Roof repair'}],areas:[{value:'Austin'}]}};
  const obs={id:1,query:'Who should I contact for a roof repair quote?',service:'Roof repair',location:'Austin',intent:'Hiring',recommended:0,reviewRequired:false};
  const item=(key:string,problem:string)=>({key,problem,work:'Explain the roof repair quote process',evidence:[{url:'https://target.example/',excerpt:'Roof repair'}],urls:['https://target.example/'],required:[],materials:[],confidence:'high',status:'Improvement opportunity'});
  const cosmetic=actionableIntelligence(raw,{observations:[obs]},[item('identity-consistency','Footer metadata differs')]);
  assert.equal(cosmetic.prospectAssessment.decision,'Research further');
  assert.equal(cosmetic.monthlyStrategy.status,'Do not propose a subscription yet');
  const project=actionableIntelligence(raw,{observations:[obs]},[item('services','Estimate steps missing'),item('questions','Customer quote questions unanswered')]);
  assert.equal(project.initialProject.deliverables.length,0,'Repeated quote-process wording does not establish substantive paid scope');
  assert.ok(project.initialProject.oneDayScope.deferred.some(o=>/Commercial value/.test(o.reason)));
});
