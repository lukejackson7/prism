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
  assert.match(html,/0 recommendations \/ 6 classifiable searches/);
  for(const phrase of ['LONESTAR Pest Solutions','67% (4/6)','89 of 89','1 technical check unresolved','gpt-6-luna','2026-12-17','Reconcile business experience claims','Clarify where customers can book service'])assert.ok(html.includes(phrase),phrase);
  assert.doesNotMatch(html,/Website readiness|readiness index|Visibility index|100\/100|Commercial assessment|subscription|\$750|\$350|parts availability|repair warranty/i);
  assert.equal(reportPriorities(fixture).length,3);
});
test('proposal freezes configurable fees, factual requirements, affected pages and measurable acceptance',()=>{
  const html=reportHtml({...fixture,format:'proposal',settings:{...defaultReportSettings,brand:'Custom Consulting',consultant:'Jane Smith',contact:'jane@example.org',initialPrice:920}});
  for(const phrase of ['$920.00','Custom Consulting','Jane Smith','jane@example.org','Owner requirements','Affected pages','Exclusions','Completion:','not guaranteed'])assert.ok(html.includes(phrase),phrase);
  assert.doesNotMatch(html,/parts availability|repair warranty|Commercial assessment|subscription/i);
  assert.match(reportHtml({...fixture,format:'proposal',settings:{...defaultReportSettings,initialPrice:0}}),/\$0.00/);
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
