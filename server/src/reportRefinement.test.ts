import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {load} from 'cheerio';
import {recommendationRejection,consolidateRecommendations,sourceKey,repairServiceContext} from './recommendationQuality.js';
import {independentComparisons} from './comparativeIntelligence.js';
import {optimizationPlan} from './optimization.js';
import {reportPriorities} from './clientReports.js';
import {reportHtml} from './commercialReport.js';
import {competitiveInsights} from './clientEvidence.js';
const saved=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/report-refinement.json.gz',import.meta.url))).toString());

test('three saved industries replay locally, retain evidence and measurements, and expose feasible internal work',()=>{
  assert.equal(new Set(saved.map((f:any)=>f.assessment.industry)).size,3);
  for(const fixture of saved){
    const {assessment:a,raw,visibility}=fixture,before=JSON.stringify(fixture);
    const plan=optimizationPlan({...raw,industry:a.industry},visibility);
    const report={...a,format:'executive',optimizationPlan:plan};
    const html=reportHtml(report);
    for(const o of plan.opportunities){
      const p=o.implementationPlan;
      assert.ok(p.pages.length&&p.evidence.length&&p.steps.includes(o.work)&&p.access.length&&p.ownerApprovals.length&&p.validation.length);
      assert.ok(p.estimatedHours.min<=p.estimatedHours.max);
      assert.equal(p.oneDayEligible,p.estimatedHours.max<=8);
      for(const e of p.evidence)assert.ok(raw.pages.some((page:any)=>page.url===e.url),e.url);
    }
    assert.doesNotMatch(html,/estimatedHours|oneDayEligible|implementationSteps/);
    if(/event/i.test(a.industry))assert.doesNotMatch(JSON.stringify(reportPriorities(report)),/diagnostic fees|replacement parts|inspection and written estimate|same.day repair/i);
    assert.equal(JSON.stringify(fixture),before);
  }
});

test('industry guard rejects event repair leakage, generic scope and unsupported promises while permitting factual approval language',()=>{
  assert.equal(repairServiceContext({industry:'Pest control',analysis:{services:[{value:'Treat plumbing areas, garage and attic'}]}}),false);
  assert.equal(repairServiceContext({industry:'Residential plumbing',analysis:{services:[{value:'Drain cleaning'}]}}),true);
  assert.equal(repairServiceContext({industry:'Event production',analysis:{services:[{value:'Electrical services for concerts'}]}}),false);
  const context={analysis:{services:[{value:'Concert production'}]}},evidence=[{url:'https://event.example/services',excerpt:'Concert production'}];
  for(const work of ['Publish owner-approved diagnostic fees','Explain the inspection and written estimate process','Explain replacement parts'])assert.ok(recommendationRejection({work,evidence},context));
  for(const work of ['Improve visibility','This will increase AI recommendations'])assert.ok(recommendationRejection({work,evidence},context));
  assert.equal(recommendationRejection({work:'Explain concert quote requirements after owner approval; do not invent prices.',evidence},context),'');
  assert.ok(recommendationRejection({work:'Invent pricing for concert production.',evidence},context));
});

test('event quote comparisons use actual services and never inherit repair pricing or inspections',()=>{
  const raw={pages:[{url:'https://event.example',text:'Concert production for local events.'}],analysis:{services:[{value:'Concert production'}]}};
  const peer={pages:[{url:'https://peer.example',text:'Concert production with a written quote and scope approval before booking.'}]};
  const comparisons=independentComparisons(raw,[peer,peer],'Peer');
  assert.equal(comparisons.length,1);assert.equal(comparisons[0].competitorEvidence.length,1);
  assert.doesNotMatch(comparisons[0].work,/inspection|repair|diagnostic|parts/i);
  assert.match(comparisons[0].scope.absence,/saved pages/);
});

test('overlapping quote work and tracking URLs consolidate without deleting supporting passages',()=>{
  const url='https://example.org/service',e={url,excerpt:'Saved service passage'};
  const merged=consolidateRecommendations([{key:'services',comparativeFeature:'estimate',problem:'Quote process unclear',work:'Explain scope approval',urls:[url],evidence:[e]},{key:'services',comparativeFeature:'pricing',problem:'Quote requirements unclear',work:'Confirm quote requirements',urls:[url],evidence:[{...e,url:url+'?utm_source=test'},{url,excerpt:'Independent supporting passage'}]}]);
  assert.equal(merged.length,1);assert.equal(merged[0].evidence.length,2);assert.equal(merged[0].mergedFindings.length,2);
  assert.equal(sourceKey(url),sourceKey(url+'?utm_source=test#section'));
});

test('client insights deduplicate sources and explain the benchmark without publishing raw evidence',()=>{
  const a=structuredClone(saved[0].assessment),peer=a.competitorMetrics.find((p:any)=>p.recommendations>0);
  const comparison={feature:'estimate',problem:'Reviewed service copy leaves quote requirements unclear.',targetEvidence:[{url:a.website,excerpt:'RAW TARGET NAVIGATION '.repeat(50)}],competitorEvidence:[{url:'https://peer.example/quote',excerpt:'Written quotes approved before booking. RAW PEER '.repeat(50)}]};
  a.optimizationPlan={opportunities:[],competitors:[{name:peer.name,comparisons:[comparison,comparison]}]};
  const $=load(competitiveInsights(a));
  assert.equal($('.insight').length,1);assert.equal($('.source a').length,2);
  assert.doesNotMatch($.text(),/RAW TARGET|RAW PEER/);assert.match($.text(),/Opportunity:|not proof/);
});
