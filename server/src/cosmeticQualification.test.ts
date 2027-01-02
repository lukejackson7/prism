import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {commercialQualification,maintenanceOnly} from './recommendationQuality.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {optimizationPlan} from './optimization.js';
import {validatedAssessment} from './assessmentAccuracy.js';
import {reportPriorities} from './clientReports.js';
import {generateImplementationPrompt} from './implementationPrompt.js';

const bytes=readFileSync('server/src/fixtures/integrity-replay.json.gz');
const fixture=JSON.parse(gunzipSync(bytes).toString());
const business=fixture.businesses.find((b:any)=>b.auditId===645);
const original=business.raw.analysis.assessments.find((o:any)=>o.key==='clarity');
const task={...original,urls:original.evidence.map((e:any)=>e.url)};

test('audit 645 title/description work never qualifies through finding wording or category',()=>{
  const before=JSON.stringify(fixture);
  for(const problem of [original.problem,'Contact metadata needs improvement','Customer service relevance needs attention','Wrong contact summary prevents customer understanding']){
    for(const key of ['clarity','services','identity-consistency','description']){
      const item={...task,key,problem};
      assert.equal(maintenanceOnly(item),true);
      assert.equal(commercialQualification([item],true).suitable,false);
      const fresh=actionableIntelligence(business.raw,{observations:[]},[item]);
      assert.notEqual(fresh.prospectAssessment.decision,'Ready to pitch');
      assert.equal(fresh.initialProject.deliverables.length,0);
      assert.equal(fresh.prospectAssessment.opportunityQuality.maintenanceOnly,1);
      const assessment={...business.assessment,verification:{commercialEligible:true},optimizationPlan:{...business.assessment.optimizationPlan,opportunities:[item],businessOpportunities:[item],initialProject:{},prospectAssessment:{decision:'Ready to pitch'}}};
      const saved=validatedAssessment(assessment);
      assert.equal(saved.optimizationPlan!.prospectAssessment!.decision,'Research further');
      assert.equal(saved.optimizationPlan!.initialProject!.deliverables.length,0);
      assert.equal(reportPriorities(assessment).length,0);
      const prompt=generateImplementationPrompt({assessment,analysis:business.raw.analysis,reportId:0,revision:1,auditId:645});
      assert.ok(!prompt.markdown.includes(task.work));
    }
  }
  const plan=optimizationPlan(business.raw,{observations:[]});
  assert.notEqual(plan.prospectAssessment.decision,'Ready to pitch');
  assert.ok(!plan.initialProject.deliverables.some((o:any)=>o.key==='clarity'));
  assert.equal(JSON.stringify(fixture),before);
  assert.deepEqual(readFileSync('server/src/fixtures/integrity-replay.json.gz'),bytes);
});

test('cosmetic exception needs inspectable customer impact; wording cannot manufacture it',()=>{
  const evidence=[{url:'https://example.com/contact',excerpt:'The old service number is disconnected; repair inquiries must use the current service line.'}];
  const impact={verified:true,kind:'contact_accuracy',detail:'The obsolete service number sends customers to a disconnected line.',evidence};
  for(const extra of [{},{customerImpact:{verified:true}},{customerImpact:{...impact,evidence:[]}},{customerImpact:{...impact,kind:'recommendation_visibility'}},{customerImpact:{...impact,evidence:[{url:'https://unrelated.example/',excerpt:'Wrong number'}]}}]){
    assert.equal(commercialQualification([{...task,evidence,...extra}],true).suitable,false);
  }
  // This is a synthetic positive contract, not a verified defect in audit 645.
  for(const problem of ['Metadata correction','Fix a harmful service summary']){
    assert.equal(maintenanceOnly({...task,evidence,problem,customerImpact:impact}),false);
    assert.equal(commercialQualification([{...task,evidence,problem,customerImpact:impact}],true).suitable,true);
  }
  assert.equal(maintenanceOnly({...task,evidence,customerImpact:{...impact,detail:'The SEO page description contains a retired contact number; customers cannot reach service.'}}),false);
});

test('substantive and mixed customer work survives metadata words in the finding',()=>{
  for(const problem of ['Contact metadata needs improvement','Request flow is broken'])for(const key of ['services','description']){
    const item={...task,key,problem,work:'Repair the booking form routing and test the form. Update page titles.',interventionType:'mixed'};
    assert.equal(maintenanceOnly(item),false);
    assert.equal(commercialQualification([item],true).suitable,false,'A proposed repair still needs a demonstrated customer consequence or substantive value assessment');
  }
  assert.equal(maintenanceOnly({...task,key:'services',problem:'Service detail',work:'Add service descriptions to the existing repair page'}),false);
  assert.equal(maintenanceOnly({...task,work:'Update page titles to clarify service scope and help customers request repair'}),true);
  assert.equal(maintenanceOnly({...task,interventionType:'metadata_only',work:'Rewrite page titles and descriptions; clarify service scope'}),true);
  assert.equal(maintenanceOnly({...task,work:'Proofread and repair incomplete copy on the Austin page, especially repair-visit and estimate language.'}),false);
});
