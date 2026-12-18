import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyAnswer} from './answerClassification.js';
import {recommendationIntent} from '../../src/questionIntent.js';
import {summarize} from './intelligenceStore.js';
import {sampleMetrics,reportHtml,type Assessment} from './commercialReport.js';
import {businessSummary,visibilitySummary} from '../../src/businessSummary.js';
import {actionableIntelligence} from './actionableIntelligence.js';

test('attribution follows the selected business across industries and unseen prose formats',()=>{
  for(const [a,b] of [['Atlas Dental','Beacon Dental'],['Orbit Accounting','Cedar Accounting'],['Harbor Hotel','Summit Hotel'],['Nova Cybersecurity','Vector Cybersecurity'],['Maple Veterinary','Oak Veterinary']]){
    for(const answer of [`${a} offers consultations, but I recommend ${b}.`,`I recommend ${b} over ${a}.`,`Although ${a} is established, choose ${b}.`,`${a} is mentioned; ${b} is the best choice.`,`For this job, start with ${b} rather than ${a}.`,`I recommend ${b}, and ${a} is also available.`,`${b} is a good choice, while ${a} is unrelated.`]){
      assert.equal(classifyAnswer(answer,[a],'',[b]).recommended,0,answer);
      assert.equal(classifyAnswer(answer,[b],'',[a]).recommended,1,answer);
    }
    assert.equal(classifyAnswer(`I recommend ${a} and ${b}.`,[b],'',[a]).recommended,1);
  }
});

test('negation, contractions, conditional selection and unrelated advice retain their meaning',()=>{
  for(const answer of ["I don't recommend Atlas Dental.","I can’t recommend Atlas Dental.","Atlas Dental isn't recommended.",'Never recommend Atlas Dental.','Avoid Atlas Dental.']){
    const result=classifyAnswer(answer,['Atlas Dental']);assert.equal(result.recommended,0,answer);assert.equal(result.classification,'negative_recommendation',answer);
  }
  for(const answer of ['If your insurer covers it, I recommend Atlas Dental.','I might recommend Atlas Dental after checking availability.','Choose Atlas Dental only if your insurer covers it.','Atlas Dental could be a good choice.','Atlas Dental may be the best option.'])assert.equal(classifyAnswer(answer,['Atlas Dental']).reviewRequired,true,answer);
  assert.equal(classifyAnswer('I do not recommend Beacon Dental, and Atlas Dental is a good choice.',['Atlas Dental'],'',['Beacon Dental']).classification,'direct_recommendation');
  for(const answer of ['Atlas Dental recommends brushing daily.','Atlas Dental offers exams. I recommend buying an electric toothbrush.','Atlas Dental is unrelated; I recommend Beacon Dental.'])assert.equal(classifyAnswer(answer,['Atlas Dental']).recommended,0,answer);
  assert.equal(classifyAnswer('Recommend Atlas Dental. Avoid Atlas Dental.',['Atlas Dental']).reviewRequired,true);
  for(const answer of ['I cannot recommend Beacon Dental or Atlas Dental.','I do not think Atlas Dental is a good choice.','I recommend neither Beacon Dental nor Atlas Dental.'])assert.equal(classifyAnswer(answer,['Atlas Dental'],'',['Beacon Dental']).classification,'negative_recommendation',answer);
  assert.equal(classifyAnswer("I can't recommend Atlas Dental enough.",['Atlas Dental']).classification,'direct_recommendation');
  assert.equal(classifyAnswer("I'm not sure I recommend Atlas Dental.",['Atlas Dental']).reviewRequired,true);
});

test('formatting does not turn informational entries into endorsements',()=>{
  for(const answer of ['- **Orbit Accounting**: payroll and tax returns.','1) Orbit Accounting — public phone: 555-0100.','Services:\n* Orbit Accounting: bookkeeping.','| Business | Services |\n| Orbit Accounting | Payroll |','### Orbit Accounting\nPublic contact information.'])assert.equal(classifyAnswer(answer,['Orbit Accounting']).classification,'neutral_mention',answer);
  for(const answer of ['Providers to consider:\n• **Orbit Accounting**: payroll.','Recommended companies:\n- Orbit Accounting','Research shortlist:\n| Orbit Accounting | Payroll |'])assert.equal(classifyAnswer(answer,['Orbit Accounting']).classification,'shortlist_inclusion',answer);
  assert.equal(classifyAnswer('Sources:\n[1] Orbit Accounting',['Orbit Accounting']).classification,'citation');
  assert.equal(classifyAnswer('These are not recommendations.\n- Orbit Accounting',['Orbit Accounting']).recommended,0);
  assert.equal(classifyAnswer('Research shortlist:\n- Other Firm\n- **Services included:** Orbit Accounting lists payroll as an example.',['Orbit Accounting']).classification,'neutral_mention');
  assert.equal(classifyAnswer('Public contact options for payroll:\n- Orbit Accounting: 555-0100.',['Orbit Accounting']).classification,'neutral_mention');
});

test('question purpose is determined by the request, independently of industry and answer',()=>{
  for(const query of ['Which accounting firms should I compare before requesting quotes?','Who should I contact for cybersecurity?','Build a shortlist of hotels in Chicago.','Recommend a veterinary clinic.','Find dental providers and cite supporting sources.'])assert.equal(recommendationIntent(query).recommendationEligible,true,query);
  for(const query of ['What affects the cost of bookkeeping?','Compare dental providers: what services do they offer?','Which hotels offer airport transfers?','Find public contact options for accounting providers.','What should I compare when choosing cybersecurity?','When should I schedule a veterinary checkup?'])assert.equal(recommendationIntent(query).recommendationEligible,false,query);
});

test('informational visibility and uncertainty do not inflate recommendation numerators or denominators',()=>{
  const obs:any[]=[
    {id:1,recommendationEligible:true,recommended:1,classification:'direct_recommendation',mentioned:1,cited:true,reviewRequired:false},
    {id:2,recommendationEligible:true,recommended:0,classification:'absent',mentioned:0,cited:false,reviewRequired:false},
    {id:3,recommendationEligible:true,recommended:1,classification:'direct_recommendation',mentioned:1,cited:false,reviewRequired:true},
    {id:4,recommendationEligible:false,recommended:1,classification:'shortlist_inclusion',mentioned:1,cited:true,reviewRequired:false},
    {id:5,recommendationEligible:false,recommended:0,classification:'neutral_mention',mentioned:1,cited:true,reviewRequired:false}];
  const v=summarize(obs);
  assert.equal(v.recommendations,1);assert.equal(v.recommendationDenominator,2);assert.equal(v.recommendationRate,.5);assert.equal(v.informationalCount,2);assert.equal(v.uncertainRecommendations,1);
  assert.equal(v.score,61);assert.equal(summarize([obs[4]]).score,null);
  assert.equal(v.directRecommendations,1);assert.equal(v.shortlistAppearances,1);assert.equal(v.neutralMentions,1);assert.equal(v.mentions,4);assert.equal(v.citations,3);
  const metrics=sampleMetrics(obs as any);assert.equal(metrics.recommendationDenominator,2);assert.equal(metrics.recommendations,1);
  const base={business:'Atlas',website:'https://atlas.example',date:'2026-12-16',auditDate:'2026-12-16',summary:'Saved evidence',plan:'Review scope',title:'Assessment',pages:1,technical:70,visibility:50,count:5,samples:obs.map(o=>({...o,prompt:'Question',urls:[],date:'today'})),findings:[],competitors:[],limitations:[],delivered:[]} as unknown as Assessment;
  for(const format of ['executive','comprehensive'] as const){const html=reportHtml({...base,format});if(format==='executive'){assert.match(html,/1 of 2/);assert.match(html,/Recommendation percentages exclude 2 informational answers and 1 answer needing review/);}else{assert.match(html,/1 of 2 classifiable/);assert.match(html,/2 informational questions excluded/);}}
  assert.equal(visibilitySummary({visibility:{...summarize([obs[4]])}}).label,'Informational visibility only');
});

test('overview names a grounded action and informational absence does not qualify a sales prospect',()=>{
  const url='https://atlas.example/implants',evidence={url,excerpt:'Implant consultations available.'};
  const opportunity:any={key:'services',problem:'Consultation page leaves estimate steps unclear',work:'Explain implant consultation steps and estimate inclusions',evidence:[evidence],urls:[url],required:[],materials:[],status:'Improvement opportunity'};
  const raw={url,verification:{commercialEligible:true},analysis:{identity:{value:'Atlas Dental'},services:[{value:'Implants'}],areas:[{value:'Chicago'}]}};
  const plan=actionableIntelligence(raw,{observations:[{id:7,query:'What determines an implant estimate?',service:'Implants',location:'Chicago',recommendationEligible:false,recommended:0,reviewRequired:false}]},[opportunity]);
  assert.equal(plan.prospectAssessment.decision,'Research further');assert.equal(plan.prospectAssessment.visibilityWeakness.missedRecommendations,0);
  const summary=businessSummary({visibility:{count:1},services:['Implants'],analysis:raw.analysis,verification:raw.verification,location:'Chicago',optimizationPlan:{...plan,opportunities:[opportunity]}});
  assert.match(summary.improvement,/Explain implant consultation steps/);assert.ok(summary.improvement.includes(evidence.excerpt));assert.ok(summary.improvement.includes(url));assert.match(summary.offer,/does not (?:establish|prove)|Hypothesis/);
});

test('an explicit current shortlist survives an endorsement disclaimer; historical and rejected lists remain neutral',()=>{
 const question='Who offers weekly pool maintenance in Austin, Texas, and what should I ask about scope and scheduling?';
 const table='\n\n| Provider | Scope |\n|---|---|\n| Reliable Pool Care | Weekly maintenance |';
 const answer='Here are providers whose public websites describe weekly pool service. This is a shortlist, not an endorsement?confirm they serve your address and ask for a written quote.'+table;
 assert.equal(classifyAnswer(answer,['Reliable Pool Care'],'',[],question).classification,'shortlist_inclusion');
 for(const intro of ['These are not recommendations; this is a starting list of historical examples only.','This is not a shortlist; these are informational examples only.','This is an informational table, not an endorsement.']){
  assert.equal(classifyAnswer(intro+table,['Reliable Pool Care'],'',[],question).classification,'neutral_mention',intro);
 }
});
