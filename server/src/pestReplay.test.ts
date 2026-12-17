import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync,gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {compactResearchExport,reconstructResearchExport} from './compactResearchExport.js';
import {prepareCohortQuestions,prepareGeneratedQuestions} from './customerQuestions.js';
import {questionScope,matchOffering} from './serviceMatching.js';
import {currentVerification,companyLabel} from './verification.js';
import {identityRelationships} from './businessIdentity.js';
import {thirdPartyService,optimizationPlan} from './optimization.js';
import {createApp} from './app.js';
const bytes=gunzipSync(readFileSync(new URL('./fixtures/pest-full-research.json.gz',import.meta.url)));
const full=JSON.parse(bytes.toString()),manifest=JSON.parse(readFileSync(new URL('./fixtures/pest-full-research.manifest.json',import.meta.url),'utf8'));
const noNetwork=async()=>{throw Error('Offline pest regression forbids external requests');};
createApp(noNetwork as any,noNetwork as any);
test('saved pest operation preserves evidence, authorization, coverage and recovered identity',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);
 assert.equal(full.researchId,'4b28b778-b23e-4b36-ba3e-8a25cb7d6366');
 assert.equal(full.parameters.spendingAuthorization.budget,1.25);
 assert.equal(full.businesses.length,36);assert.ok(full.costs.committed<=1.25);
 assert.equal(full.completion.measurementCoverage.successful,9);
 const bug=full.businesses.find((b:any)=>b.id===199),source=full.sources.find((s:any)=>s.id===bug.auditId);
 const raw={...source.findings,pages:source.pages};
 const v=currentVerification(raw,bug,full.parameters.industry,full.parameters.location);
 assert.equal(v.commercialEligible,true);assert.equal(raw.analysis.identity.value,'The Bug Master');
 assert.ok(bug.confirmed);assert.ok(bug.visibility.count>0);
 for(const b of full.businesses.filter((b:any)=>b.confirmed)){
  const observations=b.visibility.observations,eligible=observations.filter((o:any)=>o.recommendationEligible!==false&&!o.reviewRequired);
  assert.equal(b.visibility.recommendationDenominator,eligible.length);
  assert.equal(b.visibility.recommendations,eligible.filter((o:any)=>o.recommended).length);
 }
});
test('all generated pest questions are repaired against verified coverage before spending',()=>{
 const discovery=full.requests.find((r:any)=>r.id===337);
 const generated=JSON.parse(discovery.answer).customerQuestions;
 const prepared=prepareGeneratedQuestions(full.parameters.location,generated,full.parameters.industry);
 const cohort=full.businesses.filter((b:any)=>b.confirmed).map((b:any)=>({id:b.id,services:b.verification.services}));
 const result=prepareCohortQuestions(full.parameters.industry,full.parameters.location,prepared.questions,cohort);
 assert.equal(result.diagnostics.length,10);assert.ok(result.repairs.length);
 assert.equal(result.questions.filter(q=>q.intendedPurpose==='provider_selection').length,6);
 assert.equal(result.questions.filter(q=>q.intendedPurpose==='informational').length,4);
 assert.ok(result.questions.filter(q=>q.intendedPurpose==='provider_selection'&&questionScope(q.service,full.parameters.industry)==='general').length>=4);
 for(const q of result.questions)assert.ok(cohort.filter((b:any)=>matchOffering(q.service,full.parameters.industry,b.services).eligible).length>=result.minimumSupportedBusinesses,q.query);
 assert.equal(full.campaigns[0].questions.length,10,'Historical specialty questions remain available');
});
test('compact research and compressed archives reconstruct every historical evidence field',t=>{
 const compact=compactResearchExport(full),encoded=JSON.stringify(compact);
 assert.deepEqual(reconstructResearchExport(JSON.parse(encoded)),full);
 assert.deepEqual(JSON.parse(gunzipSync(gzipSync(bytes)).toString()),full);
 assert.ok(Buffer.byteLength(encoded)<bytes.length,'Compact JSON must reduce actual saved evidence size');
 t.diagnostic(JSON.stringify({fullBytes:bytes.length,compactBytes:Buffer.byteLength(encoded),fullGzipBytes:gzipSync(bytes).length,compactGzipBytes:gzipSync(encoded).length,records:Object.keys(compact.records).length}));
 const different={researchId:'history',saved:{plan:'original',excerpt:'x'.repeat(200)},current:{plan:'updated',excerpt:'x'.repeat(200)},tricky:{$ref:'ordinary evidence'}};
 assert.deepEqual(reconstructResearchExport(compactResearchExport(different)),different);
 const damaged=structuredClone(compact);delete damaged.records[damaged.root];assert.throws(()=>reconstructResearchExport(damaged),/Missing evidence/);
});
test('canonical names flag ambiguous cross-domain aliases and distinguish intermediary services',()=>{
 assert.equal(companyLabel('Just Call Mayer brings home and commercial service needs together'),'Just Call Mayer');
 assert.equal(identityRelationships([{id:1,name:'A-Tex Pest Management',website:'https://atexpestmanagement.com/'},{id:2,name:'A Tex Pest Management',website:'https://atexpest.com/'}])[0].status,'possible_duplicate');
 assert.equal(thirdPartyService({value:'pest control',excerpt:'We connect you with pest control partners.'}),true);
 assert.equal(thirdPartyService({value:'pest control',excerpt:'We provide pest control, inspections and insurance services.'}),false);
});
test('Austin assessment keeps unrelated location tasks out of commercial priorities',()=>{
 for(const b of full.businesses.filter((b:any)=>b.confirmed)){
  const source=full.sources.find((s:any)=>s.id===b.auditId);if(!source)continue;
  const plan=optimizationPlan({...source.findings,pages:source.pages,verification:b.verification},b.visibility);
  for(const o of plan.priorities)if(o.key==='locations')assert.doesNotMatch(o.problem+' '+o.work,/Charlotte|Kansas City/i);
 }
});
