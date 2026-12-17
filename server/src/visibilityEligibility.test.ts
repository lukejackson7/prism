import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {matchOffering,questionScope} from './serviceMatching.js';
import {customerQuestions,generatedCustomerQuestions} from './customerQuestions.js';
import {currentVerification,savedCapabilityEvidence} from './verification.js';
import {classifyAnswer} from './answerClassification.js';
import {completionStatus} from './researchReporting.js';
import {fixture} from '../../scripts/research-fixture.js';
import {db} from './db.js';
import {recommendationIntent} from '../../src/questionIntent.js';

test('open vocabulary capability matching keeps narrower requirements and evidence polarity',()=>{
 const claim=(value:string,excerpt=value)=>({value,excerpt,url:'https://official.example/services/'});
 assert.equal(matchOffering('Water heater installation','Plumbing',[claim('We install water heaters')]).eligible,true);
 assert.equal(matchOffering('Acoustic emission testing','Industrial inspection',[claim('We provide acoustic emission tests and testing')]).eligible,true);
 assert.equal(matchOffering('Emergency acoustic emission testing','Industrial inspection',[claim('Acoustic emission testing')]).eligible,false);
 assert.equal(matchOffering('Standing seam metal roofing','Residential roofing',[claim('Residential roof repair')]).eligible,false);
 assert.equal(matchOffering('Roof replacement','Residential roofing',[claim('We install, replace and repair both.')]).eligible,false,'A verb with no attributable object is not capability evidence');
 assert.equal(matchOffering('Residential roof replacement','Residential roofing',[claim('Commercial roof replacement')]).eligible,false);
 assert.equal(matchOffering('Commercial roof replacement','Residential roofing',[claim('We provide residential and commercial roof replacement')]).reason,'outside_industry_scope');
 for(const excerpt of ['We do not offer emergency repairs.',"We don't offer emergency repairs.",'No emergency repair services.','Our sister company provides emergency repair.'])assert.equal(matchOffering('Emergency repair','Widget maintenance',[claim('Emergency repair',excerpt)]).eligible,false,excerpt);
 assert.equal(matchOffering('Roof repair','Residential roofing',[{...claim('Zilker Roofing repairs roofs it did not install.'),relevance:'specialized'}]).eligible,true,'Negating installation does not negate repair');
 assert.equal(questionScope('Roofing contract and warranty review','Residential roofing'),'general');
 assert.equal(questionScope('Standing seam metal roofing','Residential roofing'),'specialty');
});

test('new generated campaigns reserve a general purchasing baseline even for unfamiliar industries',()=>{
 const generated=Array.from({length:10},(_,i)=>({query:i<6?`Who should I hire for specialty ${i} in Austin?`:`What affects specialty ${i} pricing in Austin?`,service:`Specialty ${i}`,intent:'Buying decision',intendedPurpose:i<6?'provider_selection':'informational',rationale:'A specific capability changes the buying decision.'}));
 const questions=customerQuestions('Photon calibration','Austin',[],10,generated);
 assert.equal(questions.length,10);assert.equal(questions.filter(q=>q.intendedPurpose==='provider_selection').length,6);
 assert.equal(questions.filter(q=>q.intendedPurpose==='provider_selection'&&questionScope(q.service,'Photon calibration')==='general').length,4);
 assert.deepEqual(generated.map(q=>q.service),Array.from({length:10},(_,i)=>'Specialty '+i),'Preparation does not mutate provider output');
 const mislabeled=generated.map((q,i)=>i===0?{...q,service:'Photon calibration',query:'Who should I hire for emergency ultraviolet photon calibration in Austin?'}:q);
 assert.equal(generatedCustomerQuestions('Austin',mislabeled,'Photon calibration').length,0,'A general label cannot hide an unsupported technical requirement');
 assert.equal(customerQuestions('Photon calibration','Austin',[],10,mislabeled).filter(q=>q.intendedPurpose==='provider_selection'&&q.service==='Photon calibration').length,6);
});

test('saved official capabilities exclude articles, third parties, questions and negated offerings',()=>{
 const url='https://official.example/',raw={analysis:{identity:{value:'Official'}},pages:[
  {url,text:'We provide laser calibration.',headings:[{text:'Laser calibration'},{text:'Do we provide emergency calibration?'}]},
  {url:url+'author/editor/',text:'',headings:[{text:'Emergency laser calibration: Is It Worth It?'}]},
  {url:url+'testimonials/',text:'We provide emergency laser calibration.',headings:[]}
 ]};
 const evidence=savedCapabilityEvidence(raw,url);
 assert.ok(evidence.some(c=>c.value==='Laser calibration'));
 assert.ok(evidence.every(c=>!c.value.includes('?')&&!c.url.includes('author')&&!c.url.includes('testimonials')));
 assert.equal(matchOffering('Emergency laser calibration','Calibration',evidence).eligible,false);
});

test('roofing export pins every business denominator, specialty exclusion and saved answer classification',()=>{
 const bytes=gunzipSync(readFileSync(new URL('./fixtures/roofing-full-research.json.gz',import.meta.url)));
 const manifest=JSON.parse(readFileSync(new URL('./fixtures/roofing-full-research.manifest.json',import.meta.url),'utf8'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);
 const full=JSON.parse(bytes.toString()),original=JSON.stringify(full);
 assert.equal(full.researchId,'2883b55a-c7e5-46c4-9de0-190e8ffb5069');
 const expected:Record<number,[number,number,number]>={170:[8,4,0],171:[3,1,0],172:[0,0,0],173:[8,5,0],174:[6,3,0],175:[7,4,0],176:[5,2,0],177:[0,0,0],178:[0,0,0],179:[5,3,1],180:[6,3,0],181:[10,6,2],182:[6,2,0]};
 for(const b of full.businesses){
  const source=full.sources.find((s:any)=>s.id===b.auditId),raw={...structuredClone(source.findings),pages:structuredClone(source.pages),url:b.website};
  const v=currentVerification(raw,b,full.parameters.industry,full.parameters.location);
  assert.equal(v.commercialEligible,b.confirmed,b.business_name);
  const claims=[...v.services,...savedCapabilityEvidence(raw,b.website)];
  const applicable=full.campaigns[0].questions.filter((q:any)=>b.confirmed&&matchOffering(q.service,full.parameters.industry,claims).eligible);
  assert.equal(applicable.length,expected[b.id][0],b.business_name);
  assert.deepEqual(b.eligibility.filter((d:any)=>d.eligible).map((d:any)=>d.versionId).sort(),applicable.map((q:any)=>q.id).sort());
  assert.equal(b.eligibility.length,10);
  for(const decision of b.eligibility){assert.ok(decision.reason);if(decision.eligible)assert.ok(decision.evidence.length);}
  const observations=applicable.map((q:any)=>{
   const r=full.requests.find((r:any)=>r.version_id===q.id);
   return {...recommendationIntent(q.query),...classifyAnswer(r.answer,[b.business_name,...(b.aliases??[]),b.business_name.replace(/,?\s+(?:LLC|Inc\.?)$/i,'')],new URL(b.website).hostname.replace(/^www\./,''),full.businesses.filter((p:any)=>p.id!==b.id).map((p:any)=>p.business_name),q.query)};
  });
  assert.equal(observations.filter((o:any)=>o.recommendationEligible&&!o.reviewRequired).length,expected[b.id][1]);
  assert.equal(observations.filter((o:any)=>o.recommended&&!o.reviewRequired&&o.recommendationEligible).length,expected[b.id][2],b.business_name);
  assert.equal(b.visibility.recommendationDenominator,expected[b.id][1]);
 }
 assert.equal(full.businesses.find((b:any)=>b.id===176).eligibility.find((e:any)=>e.versionId===463).eligible,false,'General roofing does not prove standing seam systems');
 assert.equal(full.completion.state,'succeeded');assert.equal(full.completion.measurementCoverage.successful,10);
 assert.equal(JSON.stringify(full),original,'Local replay cannot mutate historical fixture evidence');
});

test('successful searches with verified businesses and zero observations are an explicit abnormal condition',()=>{
 const status=completionStatus({phase:'complete',results:[]},{verified:10,requested:10,measured:0},[],[{status:'confirmed'}],false);
 assert.equal(status.eligibilityHealth.abnormal,true);assert.equal(status.state,'finished_unresolved');
 assert.equal(completionStatus({phase:'complete',results:[]},{verified:10,requested:10,measured:10},[],[{status:'confirmed'}],false).eligibilityHealth.abnormal,false);
});

test('unsupported specialties are replaced before spending; zero-observation recovery preserves legitimate market restrictions',async()=>{
 const generated=Array.from({length:10},(_,i)=>({query:i<6?`Who should I hire for emergency roofing in Austin (scenario ${i})?`:`What affects roof repair pricing in Austin (scenario ${i})?`,service:i<6?'Emergency roofing':'Roof repair',intent:'Buying decision',intendedPurpose:i<6?'provider_selection':'informational',rationale:'An emergency capability is distinct from ordinary repairs.'}));
 const f=await fixture({customerQuestions:generated});
 try{
  db.prepare("UPDATE intelligence_providers SET tokens=1024 WHERE provider='openai'").run();
  const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:20,approved:true});
  const done=await f.wait(start.id);
  assert.equal(done.counts.verified,10);assert.equal(f.calls.visibility,10,'Unsupported specialties are replaced locally to retain full coverage');
  const full=await f.call('/research/'+start.id+'/export');
  assert.ok(full.questionPreparation.validation.some((v:any)=>v.stage==='verified_cohort'&&v.repairs.length));
  assert.ok(full.campaigns[0].questions.every((q:any)=>!/emergency/i.test(q.query)),'Unsupported emergency capabilities never dispatch');
  for(const b of full.businesses){assert.equal(b.visibility.recommendationDenominator,6);assert.equal(b.visibility.informationalCount,4);assert.equal(b.eligibility.filter((d:any)=>d.reason==='specialty_evidence_missing').length,0);}
  const before=JSON.stringify({calls:f.calls,responses:db.prepare('SELECT * FROM provider_responses ORDER BY id').all(),usage:db.prepare('SELECT * FROM provider_usage ORDER BY run_id').all()});
  db.prepare("UPDATE prospect_market_scopes SET location='Houston' WHERE market_id=?").run(done.groups[0].marketId);
  const unresolved=await f.call('/research/'+start.id);
  assert.equal(unresolved.completion.eligibilityHealth.abnormal,true);assert.equal(unresolved.completion.state,'finished_unresolved');
  assert.equal(unresolved.counts.measured,0);
  assert.ok(db.prepare('SELECT location FROM prospect_market_scopes WHERE market_id=?').all(done.groups[0].marketId).every((r:any)=>r.location==='Houston'));
  assert.equal(JSON.stringify({calls:f.calls,responses:db.prepare('SELECT * FROM provider_responses ORDER BY id').all(),usage:db.prepare('SELECT * FROM provider_usage ORDER BY run_id').all()}),before);
 }finally{f.close();}
});
