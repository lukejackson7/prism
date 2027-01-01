import test from 'node:test';
import assert from 'node:assert/strict';
import {ecosystemPlan,inspectEcosystemSource} from './ecosystemResearch.js';
const raw={url:'https://target.example/',industry:'HVAC',analysis:{identity:{value:'Target Heating'},services:[{value:'Heat pump repair'}],areas:[{value:'Austin'}],contacts:[{value:'512 555 1212',url:'https://target.example/',excerpt:'Target Heating 512 555 1212',confidence:'high'}]},pages:[{url:'https://target.example/',text:'Target Heating 512 555 1212'}]};
test('external discovery preserves provenance, suppresses duplicates and caps inspection',()=>{
 const citations=Array.from({length:20},(_,i)=>`https://source${i}.example/profile/target-heating-austin`);
 const plan=ecosystemPlan(raw,{observations:[{id:42,citations:[raw.url,...citations,...citations]}]});
 assert.equal(plan.candidates.length,8);assert.equal(plan.candidates[0].responseId,42);
 assert.ok(plan.questions.some(q=>q.query.includes('Heat pump repair')));
 assert.ok(plan.questions.some(q=>q.query.includes('Austin')));
 assert.equal(plan.deeperResearch.authorizationRequired,true);
});
test('unavailable and name-only sources never establish identity or missing listing',()=>{
 for(const source of [{pages:[]},{pages:[{url:'https://source.example/',status:200,text:'Target Heating review'}]},{pages:[{url:'https://source.example/',status:403,text:'Target Heating 512 555 1212'}]}]){
  const r=inspectEcosystemSource(raw,{url:'https://source.example/'},source,'2026-12-29T00:00:00Z');
  assert.equal(r.identity,'unresolved');assert.equal(r.missingListing,false);
 }
});
test('identity association retains exact passages without asserting claim truth or independence',()=>{
 const text='Target Heating serves customers. Phone 512 555 1212.';
 const r=inspectEcosystemSource(raw,{url:'https://source.example/',responseId:12},{pages:[{url:'https://source.example/',status:200,text}]},'2026-12-29T00:00:00Z');
 assert.equal(r.identity,'matched');assert.equal(r.passages[0].excerpt,text);assert.equal(r.independence,'unverified');assert.equal(r.responseId,12);
});
test('issuer records can associate an exact business name and an original published license ID without inferring credential validity',()=>{
 const licensed={...raw,pages:[{url:raw.url,text:'Target Heating. License: TACLB12345C'}]};
 const source={pages:[{url:'https://issuer.example/record',status:200,text:'Target Heating license TACLB12345C. Status requires review.'}]};
 const r=inspectEcosystemSource(licensed,{url:source.pages[0].url},source,'2026-12-29T00:00:00Z');
 assert.equal(r.identity,'matched');assert.equal(r.identityBasis.matchingPublishedCredentialId,true);assert.equal(r.independence,'unverified');
 assert.equal(inspectEcosystemSource(raw,{url:source.pages[0].url},source,'2026-12-29T00:00:00Z').identity,'unresolved');
});
