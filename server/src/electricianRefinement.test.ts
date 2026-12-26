import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {currentVerification,groundedIndustryRelation} from './verification.js';
import {customerQuestions,prepareGeneratedQuestions,validateGeneratedQuestions} from './customerQuestions.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {fixture} from '../../scripts/research-fixture.js';
import {db} from './db.js';

const bytes=gunzipSync(readFileSync(new URL('./fixtures/electrician-full-research.json.gz',import.meta.url)));
const full=JSON.parse(bytes.toString());
test('electrician saved evidence recovers residential providers and retains historical questions and ten successful searches',()=>{
 const manifest=JSON.parse(readFileSync(new URL('./fixtures/electrician-full-research.manifest.json',import.meta.url),'utf8'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);
 assert.equal(full.researchId,'68ee7bd7-15a9-417f-ac48-6470f8a93e2d');
 assert.equal(full.completion.measurementCoverage.successful,10);
 assert.ok(full.counts.measured>=9);
 for(const id of [184,185,186,114,191,192,195,197])assert.equal(full.businesses.find((b:any)=>b.id===id).optimizationPlan.prospectAssessment.decision,'Ready to pitch');
 const before=JSON.stringify(full);
 for(const name of ['Texas Electric and Light','Malco','Energize','Magnify']){
  const b=full.businesses.find((b:any)=>b.business_name.includes(name)),s=full.sources.find((s:any)=>s.id===b.auditId);
  const raw={...structuredClone(s.findings),url:b.website,pages:structuredClone(s.pages)};
  const v=currentVerification(raw,b,full.parameters.industry,full.parameters.location);
  assert.equal(v.commercialEligible,true,name+': '+v.reasons);
  assert.ok(v.services.some((c:any)=>['primary','specialized'].includes(c.relevance)));
 }
 assert.equal(JSON.stringify(full),before);
 for(const campaign of full.campaigns)assert.equal(campaign.questions.length,10);
});

test('saved discoveries expose precise failures and repair only affected questions with six/four balance',()=>{
 const historical=JSON.parse(readFileSync(new URL('./fixtures/electrician-question-validation.json',import.meta.url),'utf8'));
 assert.deepEqual(historical.responses.map((r:any)=>r.runId),[312,319,323]);
 assert.ok(historical.responses[0].failures.some((f:any)=>f.concepts?.includes('ordinary')));
 for(const id of [312,319,323]){
  const generated=JSON.parse(full.requests.find((r:any)=>r.id===id).answer).customerQuestions;
  const result=prepareGeneratedQuestions(full.parameters.location,generated,full.parameters.industry);
  assert.equal(result.questions.length,10);
  assert.equal(result.questions.filter(q=>q.intendedPurpose==='provider_selection').length,6);
  assert.equal(result.questions.filter(q=>q.intendedPurpose==='informational').length,4);
  if(id===312){
    assert.equal(result.validation.valid,true);assert.equal(result.repairs.length,0);
    assert.deepEqual(result.questions.map(q=>q.query),generated.map((q:any,i:number)=>i===8?'For Residential electricians, '+q.query[0].toLowerCase()+q.query.slice(1):q.query),
      'Only the ambiguous surge-protection question gains industry context; existing electrical questions retain their wording');
  }
  if(id===319)assert.ok(result.validation.failures.some(f=>f.index===2&&f.code==='purpose_mismatch'));
  if(id===323){assert.ok(result.validation.failures.some(f=>f.code==='question_count'));assert.ok(result.validation.failures.some(f=>f.code==='purpose_balance'));}
  assert.ok(result.questions.some(q=>/charger|panel|rewir/i.test(q.query)));
 }
});

test('individual malformed and branded questions are repaired while unfamiliar specialties survive',()=>{
 const generated=customerQuestions('Photon calibration','Austin').map((q,i)=>({...q,rationale:'A purchasing decision.',...(i===4?{query:'Who should I hire for laser drift correction in Austin?',service:'Laser drift correction',intent:'x'.repeat(101)}:{})}));
 const before=JSON.stringify(generated);
 const result=prepareGeneratedQuestions('Austin',generated,'Photon calibration');
 assert.equal(result.questions.length,10);
 assert.equal(result.repairs.length,1);
 assert.equal(result.repairs[0].index,4);
 assert.equal(result.repairs[0].replacement?.service,'Laser drift correction');
 assert.equal(JSON.stringify(generated),before);
 assert.ok(result.questions.some(q=>q.query===generated[7].query));
 const branded=prepareGeneratedQuestions('Austin',generated,'Photon calibration',q=>{if(q===generated[0].query)throw Error('Question contains a tracked brand.');});
 assert.ok(branded.validation.failures.some(f=>f.index===0&&f.code==='brand_reference'));
 const grammar=validateGeneratedQuestions('Austin',[{...generated[0],query:'Who should I hire for for Photon calibration in Austin?'}],'Photon calibration');
 assert.ok(grammar.failures.some(f=>f.code==='grammar'));
});

test('scope evidence links arbitrary specialties on the same page and rejects commercial-only or third-party claims',()=>{
 const url='https://official.example/residential';
 const page={url,title:'Residential acoustic engineering',headings:[{text:'Vibration diagnostics'}],text:'We offer vibration diagnostics for homeowners.'};
 const claim={value:'Vibration diagnostics',url,excerpt:page.text,confidence:'high'};
 assert.equal(groundedIndustryRelation(claim,'Residential acoustic engineering',{},[page]),'specialized');
 assert.equal(groundedIndustryRelation({...claim,value:'Commercial acoustic engineering'},'Residential acoustic engineering',{},[page]),'unresolved');
 assert.equal(groundedIndustryRelation({...claim,excerpt:'Our sister company provides vibration diagnostics.'},'Residential acoustic engineering',{},[page]),'unresolved');
});

test('material service and competitor disadvantages precede cosmetic maintenance even when cosmetic tasks mention structure',()=>{
 const url='https://official.example/',raw={pages:[{url,text:'Saved public service information.'}],verification:{commercialEligible:true},analysis:{services:[{value:'Roof repair'}],assessments:[]}};
 const o=(key:string,problem:string,work:string)=>({key,problem,work,status:'Improvement opportunity',confidence:'high',priority:'High',difficulty:'Low',evidence:[{url,excerpt:'Saved public service information.'}],urls:[url],required:[],materials:[]});
 const opportunities=[
  o('identity-consistency','Copyright year differs in footer','Consolidate footer metadata across site navigation'),
  o('services','Service scope and quote exclusions are unclear to customers','Explain documented service scope and estimate exclusions')
 ];
 actionableIntelligence(raw,{},opportunities);
 assert.equal(opportunities[0].key,'services');
});

test('offline recovery uses the owned successful analysis response over stale audit sources without new paid work',async()=>{
 const generated=customerQuestions('Roofing','Austin').map((q,i)=>({...q,rationale:'A purchasing decision.',...(i===4?{query:'Who should I hire for roof repair in Austin?',service:'Roof repair',intent:'x'.repeat(101)}:{})}));
 const f=await fixture({customerQuestions:generated});try{
  const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:20,approved:true});
  const done=await f.wait(start.id),item=done.items[0];
  assert.equal(done.questionPreparation.source,'discovery_generated');
  assert.equal(done.questionPreparation.validation[0].repairs.length,1);
  assert.equal(done.searches.successful,10);
  const exported=await f.call('/research/'+start.id+'/export');
  assert.ok(exported.campaigns.some((c:any)=>c.questions.some((q:any)=>q.service==='Roof repair')));
  assert.ok(exported.generatedQuestionValidation[0].validation.failures.some((f:any)=>f.code==='invalid_intent'&&f.index===4));
  const raw=JSON.parse(db.prepare('SELECT findings FROM audits WHERE id=?').pluck().get(item.auditId) as string);
  raw.analysisSource={...raw.analysisSource,services:[]};raw.analysis={...raw.analysis,services:[]};
  db.prepare('UPDATE audits SET findings=? WHERE id=?').run(JSON.stringify(raw),item.auditId);
  const before=JSON.stringify({calls:f.calls,responses:db.prepare('SELECT * FROM provider_responses').all(),ledger:db.prepare('SELECT * FROM provider_usage').all()});
  const recovered=await f.call('/research/'+start.id+'/businesses/'+item.id+'/recover',{});
  assert.equal(recovered.results.find((b:any)=>b.id===item.id).confirmed,true);
  const saved=JSON.parse(db.prepare('SELECT findings FROM audits WHERE id=?').pluck().get(item.auditId) as string);
  assert.ok(saved.analysisSource.services.length);
  assert.equal(JSON.stringify({calls:f.calls,responses:db.prepare('SELECT * FROM provider_responses').all(),ledger:db.prepare('SELECT * FROM provider_usage').all()}),before);
 }finally{f.close();}
});
