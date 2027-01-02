import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classifyAnswer} from './answerClassification.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {groundAnalysis,optimizationPlan} from './optimization.js';
import {customerQuestions} from './customerQuestions.js';

const replay=JSON.parse(readFileSync(new URL('./fixtures/commercial-replay.json',import.meta.url),'utf8'));
const visibility={observations:replay.observations,observedCompetitors:replay.observations.map((o:any)=>({name:'Beacon Doors',url:replay.competitor.website,responseId:o.id}))};

test('offline saved responses distinguish requested selections, examples, citations and identities',()=>{
  for(const r of replay.responses){
    const result=classifyAnswer(r.answer,['Atlas Doors'],'atlas.example',r.otherNames??[],r.question);
    assert.equal(result.classification,r.expected,r.answer);
    assert.equal(result.reasoning.question,r.question);
    assert.equal(result.reasoning.conclusion,r.expected);
    if(r.expected!=='absent')assert.ok(result.reasoning.passages.length);
  }
  const conflictingLink=classifyAnswer('| Provider | Website |\n| Beacon Doors | [Official](https://atlas.example/) |',['Atlas Doors'],'atlas.example',['Beacon Doors'],'Who should I hire?');
  assert.equal(conflictingLink.recommended,0,'A conflicting known identity cannot be overridden by an official-domain link');
});

test('independent competitor research creates scoped opportunities from an empty initial plan',()=>{
  const opportunities:any[]=[];
  const plan=actionableIntelligence(replay.prospect,visibility,opportunities,[replay.competitor]);
  assert.equal(plan.competitors[0].recommended,3);
  assert.ok(plan.competitors[0].comparisons.length>=3);
  assert.ok(opportunities.length>=2,'Related quotation and pricing work is consolidated');
  assert.ok(!opportunities.some(o=>o.comparativeFeature==='warranty'),'Mentioning warranty terms does not establish contractual coverage');
  assert.equal(plan.prospectAssessment.decision,'Research further','Owner feasibility and comparison confidence require investigation');
  assert.equal(plan.monthlyStrategy.status,'Do not propose a subscription yet','One sample and one-time corrections do not independently justify recurring work');
  for(const o of opportunities){
    assert.ok(o.evidence.length);assert.ok(o.competitorEvidence.length);assert.ok(o.work);assert.ok(o.why);
    assert.ok(o.measurement.outcome);assert.match(o.researchScope.absence,/saved pages/);
    assert.equal(o.strategyType,'Implementation opportunity');assert.match(o.experimentalAeoStrategy,/no recommendation|without ranking/);
    assert.match(o.competitorEvidence[0].limitation,/not a proven explanation/);
  }
  const enriched=structuredClone(replay.prospect);enriched.pages[0].text+=' '+replay.competitor.pages[0].text;
  assert.equal(actionableIntelligence(enriched,visibility,[],[replay.competitor]).competitors[0].comparisons.length,0,'No comparative gap when target explains the same features');
  const wrongIdentity=structuredClone(replay.competitor);wrongIdentity.analysis.identity.value='Different Business';wrongIdentity.pages[0].companyName='Different Business';
  assert.equal(actionableIntelligence(replay.prospect,visibility,[],[wrongIdentity]).competitors[0].comparisons.length,0);
});

test('qualification evaluates visibility independently and never equates missing evidence with no opportunity',()=>{
  const absent=actionableIntelligence(replay.prospect,visibility,[]);
  assert.equal(absent.prospectAssessment.decision,'Research further');assert.match(absent.prospectAssessment.explanation,/further investigation/);
  const incomplete=actionableIntelligence({...replay.prospect,pages:[]},{observations:[]},[]);
  assert.equal(incomplete.prospectAssessment.decision,'Research further');assert.match(incomplete.prospectAssessment.explanation,/Insufficient evidence/);
  const visible={observations:replay.observations.map((o:any)=>({...o,recommended:1}))};
  const monitoring=actionableIntelligence(replay.prospect,visible,[]);
  assert.equal(monitoring.prospectAssessment.decision,'Monitoring candidate');
  const work={key:'services',problem:'Repair estimate process unclear',work:'Explain garage door repair estimate inclusions and exclusions',evidence:[{url:replay.prospect.url,excerpt:replay.prospect.pages[0].text}],urls:[replay.prospect.url],confidence:'high',difficulty:'Low',status:'Improvement opportunity'};
  const ready=actionableIntelligence(replay.prospect,visible,[work]);
  assert.equal(ready.prospectAssessment.decision,'Research further','High factual confidence and customer-facing wording alone do not establish $750 value');
  assert.equal(ready.prospectAssessment.visibilityWeakness.missedRecommendations,0);
  assert.ok(ready.prospectAssessment.feasibility.required.length);
  assert.equal(actionableIntelligence(replay.prospect,{observations:[{...replay.observations[0],recommendationEligible:false}]},[]).prospectAssessment.decision,'Research further');
  assert.equal(actionableIntelligence(replay.prospect,visible,[{...work,key:'invalid-schema',problem:'Invalid JSON syntax',work:'Repair JSON syntax'}]).prospectAssessment.decision,'Low priority','Only maintenance is supported in a completed sample with good visibility');
});

test('evidence validates individual findings and automatically recovers only exact same-site passages',()=>{
  const url='https://atlas.example/repair',excerpt=replay.prospect.pages[0].text;
  const finding=(problem:string,evidence:any[])=>({key:'services',status:'Improvement opportunity',problem,why:'Help customers understand estimates',work:'Explain repair estimate steps',difficulty:'Low',priority:'High',confidence:'high',evidence,required:[],materials:[]});
  const source={assessments:[finding('Supported finding',[{url,excerpt},{url,excerpt:'Invented claim'}]),finding('Independent rejected finding',[{url,excerpt:'Another invention'}]),finding('Relocated finding',[{url:'https://atlas.example/old',excerpt}]),finding('External claim',[{url:'https://unrelated.example/',excerpt}])]};
  const a=groundAnalysis(source,replay.prospect.pages);
  const findings=a.assessments.filter(f=>f.key==='services');
  assert.equal(findings[0].status,'Improvement opportunity');assert.equal(findings[0].evidence.length,1);
  assert.equal(findings[1].status,'Insufficient evidence');assert.equal(findings[2].evidence[0].url,url);
  assert.equal(findings[3].status,'Insufficient evidence');
  assert.equal(a.evidenceValidation.filter(e=>e.status==='recovered').length,1);
  assert.equal(a.evidenceValidation.filter(e=>e.status==='rejected').length,3);
  const plan=optimizationPlan({...replay.prospect,analysisSource:source},visibility);
  assert.equal(plan.prospectAssessment.decision,'Research further');
  assert.equal(plan.plausibleHypotheses.length,1);
  assert.equal(plan.initialProject.deliverables.length,0,'Partially verified work is investigated before being sold as confirmed scope');
  assert.equal(plan.confirmedImplementationOpportunities.length,0);
  assert.equal(plan.evidenceValidation.filter((e:any)=>e.status==='recovered').length,1);
});

test('legacy question fallback avoids assumed recurring plans or hardcoded equipment scenarios',()=>{
  const questions=customerQuestions('Garage door repair','Austin');
  assert.equal(questions.length,10);
  const text=questions.map(q=>q.query).join(' ');
  assert.match(text,/quote/i);assert.match(text,/Garage door repair/);
  assert.doesNotMatch(text,/broken spring|opener/i,'Equipment-specific questions now come from generation, not a hardcoded industry branch');
  assert.doesNotMatch(text,/ongoing|full-service plans/i);
});
