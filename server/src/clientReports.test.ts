import {measurementCoverage,newMeasurementPlan} from './measurementPlan.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {reportHtml,type Assessment} from './commercialReport.js';
import {defaultReportSettings,reportPriorities} from './clientReports.js';
import {assessmentCoverage} from './assessmentCoverage.js';
import {matchedMeasurements} from './reportComparisons.js';

const fixture:Assessment=JSON.parse(fs.readFileSync('server/fixtures/one-way-report.json','utf8'));
test('saved One Way assessment presents actual counts and supported work without internal commercial labels or aggregate scores',()=>{
  const html=reportHtml(fixture);
  assert.match(html,/0 of 6/);
  for(const phrase of ['LONESTAR Pest Solutions','4 of 6','gpt-6-luna','2026-12-17','Reconcile business experience claims','Clarify where customers can book service'])assert.ok(html.includes(phrase),phrase);
  assert.doesNotMatch(html,/PRISM|Executive summary|Share of sample|Why it matters|Proposed work|Selected technical checks|Website readiness|readiness index|Visibility index|100\/100|Commercial assessment|subscription|\$750|\$350|parts availability|repair warranty/i);
  assert.equal(reportPriorities(fixture).length,3);
});
test('proposal freezes configurable fees, factual requirements, affected pages and measurable acceptance',()=>{
  const html=reportHtml({...fixture,format:'proposal',settings:{...defaultReportSettings,brand:'Custom Consulting',consultant:'Jane Smith',contact:'jane@example.org',initialPrice:920}});
  for(const phrase of ['$920.00','Jane Smith','jane@example.org','Owner requirements','Affected pages','Exclusions','Completion:','not guaranteed'])assert.ok(html.includes(phrase),phrase);
  assert.doesNotMatch(html,/parts availability|repair warranty|Commercial assessment|subscription/i);
  assert.match(reportHtml({...fixture,format:'proposal',settings:{...defaultReportSettings,initialPrice:0}}),/\$0.00/);
});

test('comparison keeps the business first, sorts peers, and scales empty and full bars to the eligible sample',()=>{
  const samples=fixture.samples.filter(s=>s.recommendationEligible!==false).slice(0,2);
  const peer=(name:string,recommendations:number)=>({name,count:2,recommendations,recommendationDenominator:2,comparableRecommendations:true});
  const html=reportHtml({...fixture,samples,competitorMetrics:[peer('Zero peer',0),peer('Leading peer',2),peer('Middle peer',1),{...peer('Wrong denominator',1),recommendationDenominator:3},peer('Invalid count',3)]});
  const chart=html.slice(html.indexOf('<div class="comparison"'),html.indexOf('<p class="caption comparison-note"'));
  assert.ok(chart.indexOf(fixture.business)<chart.indexOf('Leading peer'));
  assert.ok(chart.indexOf('Leading peer')<chart.indexOf('Middle peer'));
  assert.ok(chart.indexOf('Middle peer')<chart.indexOf('Zero peer'));
  for(const width of ['0%','50%','100%'])assert.ok(chart.includes('width:'+width));
  assert.match(chart,/0 of 2/);assert.match(chart,/2 of 2/);
  assert.doesNotMatch(chart,/Wrong denominator|Invalid count/);
  assert.match(html,/multiple businesses can appear in the same answer/);
  assert.match(reportHtml({...fixture,competitorMetrics:[]}),/missing results are not counted as zero/);
  assert.doesNotMatch(reportHtml({...fixture,samples:[]}),/class="bar-row/);
});

test('report rendering preserves saved evidence and retains authored notes without repeating generated summaries',()=>{
  const before=JSON.stringify(fixture);
  const html=reportHtml({...fixture,consultantSummary:'Owner review is scheduled.',consultantPlan:'Confirm the coverage area before publication.'});
  assert.match(html,/Owner review is scheduled/);assert.match(html,/Confirm the coverage area before publication/);
  assert.ok(html.includes(fixture.findings.find(f=>f.key==='identity-consistency')!.detail));
  assert.equal(JSON.stringify(fixture),before);
  assert.ok(!html.includes(fixture.summary));
});
test('monthly report compares only fresh matching measurements and distinguishes observed change from impact',()=>{
  const next=fixture.samples.map(s=>({...s,date:'2027-01-17',recommended:s.recommendationEligible!==false}));
  const html=reportHtml({...fixture,format:'monthly',date:'2027-01-17',baseline:{date:fixture.date,samples:fixture.samples},samples:next,delivered:[]});
  for(const phrase of ['$350.00','0/6','6/6','No completed optimization work','do not prove implementation impact','Comparable historical competitor measurements are unavailable'])assert.ok(html.includes(phrase),phrase);
  assert.equal(matchedMeasurements(fixture.samples,next).length,10);
  assert.equal(matchedMeasurements(fixture.samples,next.map(s=>({...s,configuration:'changed'}))).length,0);
  assert.equal(matchedMeasurements(fixture.samples,next.map(s=>({...s,model:'changed'}))).length,0);
  assert.equal(matchedMeasurements(fixture.samples,next.map(s=>({...s,source:'consumer'}))).length,0);
  assert.equal(matchedMeasurements(fixture.samples,fixture.samples).length,0);
  assert.equal(matchedMeasurements(fixture.samples,next.map(s=>({...s,date:'invalid'}))).length,0);
});
test('missing research and stale website evidence do not fabricate performance or implementation work',()=>{
  const missing=reportHtml({...fixture,format:'monthly',samples:[],findings:[],baseline:undefined});
  assert.match(missing,/No measured trend can be reported/);assert.match(missing,/No new implementation work is justified/);
  const stale={...fixture,format:'monthly' as const,delivered:['2027-01-01 | Approved website changes published']};
  assert.equal(reportPriorities(stale).length,0);
  assert.match(reportHtml(stale),/review predates completed work/);
});
test('coverage keeps perfect conclusive results while exposing unresolved checks and content findings',()=>{
  const raw={pages:[{},{}],scoring:{passed:7,evaluated:7},findings:[{key:'http',details:[{key:'http',status:'Pass'},{key:'http',status:'Pass'}]},{key:'schema',status:'Needs review'},{key:'locations',status:'Improvement opportunity'},{key:'accessibility',status:'Not tested'},{key:'cases',status:'Not applicable'}]};
  const c=assessmentCoverage(raw);
  assert.equal(c.passed,7);assert.equal(c.evaluated,7);assert.equal(c.technicalUnresolved,1);assert.equal(c.unresolved,1);assert.equal(c.contentFindings,1);assert.equal(c.notTested,1);assert.equal(c.notApplicable,1);assert.equal(c.pages,2);assert.equal(c.checksObserved,6);
});

test('two-provider reports embed official wordmarks offline and retain historical coverage labels',()=>{
 const samples=fixture.samples.filter(s=>s.recommendationEligible!==false).slice(0,6).flatMap(s=>['openai','claude'].map(provider=>({...s,provider,source:'API'})));
 const coverage=measurementCoverage(samples.map(s=>({provider:'API / '+s.provider,query:s.prompt,recommended:Number(s.recommended),reviewRequired:!!s.reviewRequired})),newMeasurementPlan());
 assert.equal(coverage.planned,12);assert.equal(coverage.partial,false);
 for(const format of ['executive','proposal','monthly','comprehensive'] as const){
  const html=reportHtml({...fixture,format,samples,measurementCoverage:coverage});
  assert.match(html,/alt="OpenAI"/);assert.match(html,/alt="Claude"/);assert.match(html,/src="data:image\/svg\+xml;base64,/);assert.doesNotMatch(html,/<img[^>]+src="https?:/);
  if(format!=='proposal')assert.match(html,/Complete two-provider assessment/);
 }
 const historical={...coverage,planned:18,valid:12,coverage:2/3,partial:true,byProvider:[...coverage.byProvider,{provider:'gemini',planned:6,valid:0,recommended:0,percentage:null}]};
 assert.match(reportHtml({...fixture,measurementCoverage:historical}),/Partial three-provider assessment/);
 const unmeasured=reportHtml({...fixture,samples:[],measurementCoverage:undefined});assert.doesNotMatch(unmeasured,/alt="OpenAI"|alt="Claude"/);
});
