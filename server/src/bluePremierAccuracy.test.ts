import {fixtureValue} from '../../scripts/strategy-value-fixture.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {conceptEvidence,supportedComparison} from './serviceSemantics.js';
import {independentComparisons} from './comparativeIntelligence.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {consolidatedWorkload} from './recommendationQuality.js';
import {verifiedComparisons} from './clientEvidence.js';
import {reportPriorities} from './clientReports.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {reportHtml} from './commercialReport.js';
import {validatedAssessment} from './assessmentAccuracy.js';

const fixture=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/blue-premier-24.json.gz')).toString());
const {assessment:a,raw,library,visibility}=fixture;
test('revalidation keeps empty scopes reviewable without requesting speculative facts or access',()=>{
 const result=validatedAssessment({...a,optimizationPlan:{...a.optimizationPlan,competitors:[],opportunities:[],businessOpportunities:[]}});
 assert.match(result.plan,/No supported implementation scope/);
 assert.equal(result.optimizationPlan!.initialProject!.oneDayScope.eligible,false);
 assert.match(result.optimizationPlan!.initialProject!.oneDayScope.ownerConfirmationRequest,/No additional/);
});
test('assessment 24 rejects the actual automation, DIY, satisfaction and weekly-route false positives',()=>{
 assert.equal(fixture.templateVersion,'5.0.0');
 for(const name of ['Aqua Clear Pool Care','Hill Country Pools','Tactical Pools','Sullivan’s Pool Service']){
   const peer=a.optimizationPlan.competitors.find((c:any)=>c.name===name);
   for(const c of peer.comparisons.filter((c:any)=>c.feature&&!(name==='Tactical Pools'&&c.feature==='estimate')))assert.equal(supportedComparison(c),false,`${name}: ${c.feature}`);
 }
 for(const [feature,text] of [
  ['emergency','Control your lights and pumps 24/7 from your smartphone.'],
  ['emergency','Our 24-hour DIY leak detection test measures water loss.'],
  ['same-day','We respond within 24 hours to schedule a quote.'],
  ['same-day','Our technician visits on the same day each week.'],
  ['warranty','We guarantee satisfaction with high quality results!'],
  ['warranty','Compare parts availability, warranty terms and running costs.'],
  ['warranty','As our valued customer you are guaranteed to be at the front of the line for our repair schedule.'],
  ['emergency','The equipment repair takes 24 hours.'],
  ['warranty','Inexperienced technicians can cause voided warranties and more.At our company, our technicians handle all types of pool equipment.'],
 ])assert.equal(conceptEvidence(text,feature).length,0,text);
});

test('explicit service commitments and actual quotation policies survive',()=>{
 for(const [feature,text] of [
  ['emergency','Call day or night for emergency service.'],
  ['emergency','We provide 24/7 emergency pool repairs.'],
  ['emergency','Our emergency repair service is available 24/7 for pool automation problems.'],
  ['same-day','We respond the same day and carry parts on the truck.'],
  ['warranty','We guarantee our workmanship for two years.'],
  ['warranty','Our repairs include a two-year parts and labor warranty.'],
  ['warranty','Our repairs include a two-year parts and labor warranty and a satisfaction guarantee.'],
  ['estimate','We inspect the equipment and put the price in writing before work starts.'],
 ])assert.ok(conceptEvidence(text,feature).length,text);
 const pool=a.optimizationPlan.competitors.find((c:any)=>c.name==='Pool Checkup');
 assert.ok(pool.comparisons.filter((c:any)=>c.feature).every(supportedComparison));
 const tactical=a.optimizationPlan.competitors.find((c:any)=>c.name==='Tactical Pools');
 assert.ok(supportedComparison(tactical.comparisons.find((c:any)=>c.feature==='estimate')),'The actual written quote commitment is legitimate');
});

test('offline assessment replay preserves findings and measurements while removing unsupported advantages',()=>{
 const before=JSON.stringify(fixture);
 const opportunities=structuredClone(a.optimizationPlan.opportunities.filter((o:any)=>!o.comparativeFeature));
 const plan=actionableIntelligence(raw,visibility,opportunities,library);
 const corrected={...a,optimizationPlan:{...a.optimizationPlan,...plan,businessOpportunities:plan.confirmedImplementationOpportunities,opportunities}};
 // Different geographic lists do not establish incompatible service commitments.
 assert.ok(!plan.confirmedImplementationOpportunities.some((o:any)=>o.key==='locations'));
 assert.ok(plan.rejectedRecommendations.some((o:any)=>o.key==='locations'));
 assert.ok(!plan.confirmedImplementationOpportunities.some((o:any)=>o.key==='clarity'),'Proofreading and list formatting alone are maintenance, not paid implementation scope');
 assert.ok(opportunities.some((o:any)=>o.key==='clarity'),'Keep the supported observation available for maintenance');
 for(const c of plan.competitors.flatMap((c:any)=>c.comparisons))assert.ok(supportedComparison(c));
 const comparisons=verifiedComparisons(a);
 assert.ok(!comparisons.some(c=>['Aqua Clear Pool Care','Hill Country Pools'].includes(c.name)&&c.feature==='emergency'));
 assert.ok(!reportPriorities(a).some(p=>/warranty|emergency/i.test(p.title)));
 const prompt=generateImplementationPrompt({assessment:corrected,analysis:raw.analysis,reportId:24,revision:2,auditId:643});
 assert.equal(prompt.mode,'investigation_only');assert.match(prompt.markdown,/Investigation scope/);
 assert.match(prompt.markdown,/evidenceSources/);
 assert.doesNotMatch(prompt.markdown,/Recommended implementation:/); // Withheld comparisons remain historical evidence, not current work.
 assert.doesNotMatch(prompt.markdown,/smartphone, anywhere|24-hour DIY check|Existing warranty information needs more detail/);
 assert.match(prompt.markdown,/Provider accessibility acceptance matrix/);
 assert.match(reportHtml(corrected),/Blue Premier Pools LLC/);
 assert.equal(plan.initialProject.oneDayScope.eligible,false,'No remaining noncomparative material scope is established');
 assert.equal(plan.prospectAssessment.decision,'Research further');
 assert.ok(plan.initialProject.oneDayScope.estimatedHours<=8);
 assert.deepEqual(corrected.samples,a.samples);
 assert.deepEqual(corrected.competitorMetrics,a.competitorMetrics);
 assert.equal(JSON.stringify(fixture),before);
});

test('shared-page batches count setup once and optional capabilities are deferred',()=>{
 const tasks=[{problem:'Coverage',work:'Standardize verified coverage',urls:['https://example.com/','https://example.com/services'],required:['Confirm the intended service-area list']},
 {problem:'Clarity',work:'Format existing service copy',urls:['https://example.com/services','https://example.com/contact']},
 {problem:'Availability',work:'Document availability',urls:['https://example.com/'],comparativeFeature:'same-day'}];
 const reviewed=tasks.map(o=>({...o,confidence:'high',evidence:[{url:o.urls[0],excerpt:'Synthetic confirmed coverage and service request instructions.'}],valueAssessment:fixtureValue([{url:o.urls[0],excerpt:'Synthetic confirmed coverage and service request instructions.'}],'Complete a service request in the confirmed coverage.','The synthetic scheduling control stipulates a consequential eligibility and request correction.')}));
 const result=consolidatedWorkload(reviewed);
 assert.equal(result.batches.length,1);
 assert.equal(result.recommended.length,2);assert.equal(result.deferred.length,1);
 assert.deepEqual(result.range,{min:4,max:6.5});
 assert.match(result.ownerConfirmationRequest,/confirm the intended service-area list/i);
 const comparisons=independentComparisons(raw,library,'Saved competitors');
 assert.ok(comparisons.every(supportedComparison));
 assert.ok(!comparisons.some(c=>c.feature==='warranty'),'Cold-plunge product coverage and priority repair scheduling are not a matching pool repair warranty');
});
