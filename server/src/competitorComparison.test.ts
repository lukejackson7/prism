import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedComparison} from './competitorComparison.js';
import {competitiveInsights,verifiedComparisons} from './clientEvidence.js';
import {reportHtml,type Assessment} from './commercialReport.js';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
const obs=(id:number,recommended=0,reviewRequired=false)=>({id,recommended,reviewRequired});
test('complete observations and zero recommendations retain their measured denominator',()=>{
  const result=sharedComparison([obs(1),obs(2)],[{name:'Peer',observations:[obs(1,1),obs(2)]}]);
  assert.equal(result.denominator,2);assert.equal(result.recommendations,0);assert.equal(result.peers[0].recommendations,1);
});
test('target uncertainty, peer uncertainty and partial providers use actual ID intersections',()=>{
  const result=sharedComparison([obs(1,1),obs(2,0,true),obs(3),obs(4)],
    [{name:'A',observations:[obs(1,1),obs(2,1),obs(3,1,true),obs(4)]},{name:'B',observations:[obs(1),obs(2),obs(3)]}]);
  assert.deepEqual(result.observationIds,[1]);assert.equal(result.recommendations,1);
  assert.deepEqual(result.exclusions[0].excludedObservations.map(o=>o.reason),['assessed_business_uncertain_or_ineligible','peer_uncertain_or_ineligible','outside_common_sample']);
});
test('equal denominator with different IDs does not establish comparability',()=>{
  const result=sharedComparison([obs(1),obs(2)],[{name:'Peer',observations:[obs(3),obs(4)]}]);
  assert.equal(result.denominator,0);assert.equal(result.peers.length,0);
  assert.equal(sharedComparison([obs(1)],[{name:'A',observations:[obs(1)]},{name:'B',observations:[obs(2)]}]).peers.length,1);
  assert.equal(sharedComparison([obs(1,0,true)],[]).denominator,0);
});
const base=JSON.parse(fs.readFileSync('server/fixtures/one-way-report.json','utf8')) as Assessment;
test('website benchmarks survive absent quantitative eligibility but require verified relevance and two sources',()=>{
  const peer={name:'Verified Peer',qualitativeEligible:true,comparisons:[{key:'services',problem:'The sampled page omits quote requirements.',work:'Explain the required quote information.',targetEvidence:[{url:'https://target.example/',excerpt:'Production services'}],competitorEvidence:[{url:'https://peer.example/',excerpt:'Send your event brief to request a quote.'}]}]};
  const a={...base,competitorMetrics:[],optimizationPlan:{opportunities:[],competitors:[peer]}};
  assert.equal(verifiedComparisons(a).length,1);assert.match(competitiveInsights(a),/website content benchmarks/);
  assert.equal(verifiedComparisons({...a,optimizationPlan:{opportunities:[],competitors:[{...peer,qualitativeEligible:false}]}}).length,0);
  assert.equal(verifiedComparisons({...a,optimizationPlan:{opportunities:[],competitors:[{...peer,comparisons:[{...peer.comparisons[0],targetEvidence:[]}]}]}}).length,0);
});
test('chart recalculates the business on the shared sample and rejects stale IDs',()=>{
  const samples=[{...base.samples[0],responseId:1,recommended:true,reviewRequired:false,recommendationEligible:true},{...base.samples[0],responseId:2,recommended:false,reviewRequired:false,recommendationEligible:true}];
  const comparisonSample=sharedComparison([obs(1,1),obs(2)],[{name:'Peer',observations:[obs(1)]}]);
  const html=reportHtml({...base,format:'executive',samples,comparisonSample});
  assert.match(html,/Comparison uses 1 shared classifiable answers; overall visibility uses 2/);
  assert.match(html,/title="1 of 1"/);
  assert.doesNotMatch(reportHtml({...base,format:'executive',samples:[samples[1]],comparisonSample}),/class="bar-row assessed".*title="1 of 1"/);
});

test('pairwise overlap without a global intersection cannot produce a ranked chart',()=>{
  const comparisonSample=sharedComparison([obs(1),obs(2)],[{name:'A',observations:[obs(1)]},{name:'B',observations:[obs(2)]}]);
  assert.equal(comparisonSample.denominator,0);
  assert.match(reportHtml({...base,format:'executive',comparisonSample}),/no common classifiable/);
});

test('saved Longhorn replay retains safeguards and restores all verified peers on 11 actual answers',()=>{
  const fixture=JSON.parse(gunzipSync(fs.readFileSync('server/src/fixtures/competitor-comparison.json.gz')).toString());
  const before=JSON.stringify(fixture),result=sharedComparison(fixture.target,fixture.peers);
  assert.equal(result.denominator,11);assert.equal(result.recommendations,2);assert.equal(result.peers.length,7);
  assert.ok(!result.observationIds.includes(632));
  assert.deepEqual(result.peers.filter(p=>['HighBridge Events','ATX Event Systems','Big Fish Productions'].includes(p.name)).map(p=>[p.name,p.recommendations]).sort(),[['ATX Event Systems',5],['Big Fish Productions',3],['HighBridge Events',6]]);
  assert.equal(JSON.stringify(fixture),before);
});
