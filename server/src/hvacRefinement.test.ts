import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {db} from './db.js';
import {currentVerification} from './verification.js';
import {classifyAnswer} from './answerClassification.js';
import {customerQuestions,generatedCustomerQuestions} from './customerQuestions.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {fixture,evidence} from '../../scripts/research-fixture.js';
import {parseDiscovery,discoveryQuote} from './discovery.js';
import {rows} from './intelligenceStore.js';

const generated=[
 ['Which providers should I contact for a failed heat pump in Austin?', 'Heat pump repair'],
 ['Who should I hire for an AC that blows warm air in Austin?', 'AC repair'],
 ['Which companies should I compare for ductless cooling installation in Austin?', 'Ductless installation'],
 ['Recommend providers for furnace ignition repair in Austin?', 'Furnace repair'],
 ['Who should I ask for an itemized compressor replacement quote in Austin?', 'Compressor replacement'],
 ['Which HVAC providers in Austin should I shortlist for a refrigerant leak?', 'Leak repair'],
 ['What affects compressor repair versus replacement cost in Austin?', 'Compressor replacement'],
 ['What equipment details are needed for a heat pump quote in Austin?', 'Heat pump repair'],
 ['What does a ductless installation estimate include in Austin?', 'Ductless installation'],
 ['When should I schedule a furnace inspection in Austin?', 'Furnace inspection']
].map(([query,service],i)=>({query,service,intent:'Equipment buying decision '+i,intendedPurpose:i<6?'provider_selection':'informational',rationale:'Equipment failure or installation changes the customer purchasing decision.'}));

test('exact HVAC export recovers Airsheen from official saved pages without altering historical output',()=>{
 const bytes=gunzipSync(readFileSync(new URL('./fixtures/hvac-full-research.json.gz',import.meta.url)));
 const manifest=JSON.parse(readFileSync(new URL('./fixtures/hvac-full-research.manifest.json',import.meta.url),'utf8'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);
 const full=JSON.parse(bytes.toString()),original=JSON.stringify(full);
 assert.equal(full.counts.verified,9);
 const b=full.businesses.find((b:any)=>/Airsheen/i.test(b.business_name)),source=full.sources.find((s:any)=>s.id===b.auditId);
 const raw={...structuredClone(source.findings),url:b.website,pages:structuredClone(source.pages)};
 const v=currentVerification(raw,b,full.parameters.industry,full.parameters.location);
 assert.equal(v.commercialEligible,true,JSON.stringify(v.reasons));
 assert.ok(raw.analysis.services.some((c:any)=>c.recoveredFrom==='saved_official_page'));
 for(const c of raw.analysis.services)assert.ok(source.pages.some((p:any)=>p.url===c.url&&p.text.includes(c.excerpt)||p.url===c.url&&p.headings.some((h:any)=>h.text===c.excerpt)));
 assert.equal(JSON.stringify(full),original);
 const quote=full.requests.find((r:any)=>r.id===282);
 for(const name of ['Air Conditioning Specialists','ABA Heating & Cooling']){
  const result=classifyAnswer(quote.answer,[name],'',[],quote.question.query);
  assert.equal(result.classification,'shortlist_inclusion');assert.equal(result.reviewRequired,false,'Customer scope and quote caveats preserve this actual provider shortlist');
 }
});

test('saved-page recovery excludes negation, third-party and supplier evidence',()=>{
 const url='https://official.example/';
 for(const text of ['We do not provide HVAC repair.','Another company provides HVAC repair.','We offer HVAC repair training.','Our sister company provides HVAC repair.']){
  const raw:any={url,pages:[{url,text,headings:[]}],analysisSource:{identity:{value:'Official',url,excerpt:text,confidence:'high'},services:[],areas:[],assessments:[]}};
  const v=currentVerification(raw,{website:url},'HVAC services','Austin');assert.equal(v.commercialEligible,false);assert.equal(raw.analysis.services.length,0,text);
 }
});

test('pricing and availability caveats retain clear recommendations and valid measurement denominators',()=>{
 for(const answer of ['I recommend Acme HVAC, but prices may vary.','I recommend Acme HVAC; availability is unclear.','I recommend Acme HVAC; ask whether a written quote could include parts.','### Providers to contact\n- Acme HVAC — call to confirm availability.']){
  const r=classifyAnswer(answer,['Acme HVAC'],'',[],'Who should I contact for HVAC repair in Austin?');assert.equal(r.recommended,1,answer);assert.equal(r.reviewRequired,false,answer);
 }
 for(const answer of ['I might recommend Acme HVAC after checking availability.','Acme HVAC could be a good choice.','If this is the right company, I recommend Acme HVAC.','I recommend Acme HVAC. Avoid Acme HVAC.'])assert.equal(classifyAnswer(answer,['Acme HVAC']).reviewRequired,true,answer);
});

test('generated purchasing decisions validate purpose, coverage and industry-specific scenarios',()=>{
 assert.equal(generatedCustomerQuestions('Austin',generated).length,10);
 const questions=customerQuestions('HVAC services','Austin',[],10,generated);
 assert.equal(questions.filter(q=>q.service==='HVAC services'&&q.intendedPurpose==='provider_selection').length,4);assert.ok(questions.some(q=>q.query===generated[5].query));assert.equal(questions.filter(q=>q.intendedPurpose==='provider_selection').length,6);
 for(const bad of [generated.slice(0,9),generated.map(q=>({...q,intendedPurpose:'informational'})),generated.map(q=>({...q,query:q.query.replace('Austin','Dallas')})),[...generated.slice(0,9),generated[0]]])assert.deepEqual(generatedCustomerQuestions('Austin',bad),[]);
});

test('three commercial stages separate bounded pilot from evidence-led ongoing work and prioritize blockers',()=>{
 const url='https://official.example/',raw={url,pages:[{url,text:'HVAC repair'}],verification:{commercialEligible:true},analysis:{identity:{value:'Official'},services:[{value:'HVAC repair'}],assessments:[]}};
 const opportunity=(key:string,problem:string,work:string,status='Improvement opportunity')=>({key,problem,work,status,confidence:'high',priority:'High',difficulty:'Low',evidence:[{url,excerpt:'HVAC repair'}],urls:[url],required:[],materials:[]});
 const obs=[1,2,3].map(id=>({id,query:'Who should I contact for HVAC repair in Austin?',service:'HVAC repair',location:'Austin',recommended:0,recommendationEligible:true,reviewRequired:false}));
 const plan=actionableIntelligence(raw,{observations:obs},[opportunity('questions','Estimate detail missing','Explain the HVAC repair quote process'),opportunity('accessibility','Broken booking form prevents inquiry','Repair and test the HVAC repair booking form','Confirmed issue')]);
 assert.equal(plan.initialProject.deliverables.length,0,'An asserted blocker without observed functional evidence cannot establish paid scope');
 assert.ok(plan.criticalFindings.some(o=>/booking form/.test(o.problem)),'The serious finding remains prominent for investigation');
 assert.equal(plan.serviceStages.length,3);assert.equal(plan.monitoringPilot.status,'Optional monitoring pilot for review');assert.match(plan.monitoringPilot.duration,/Three/);assert.match(plan.monitoringPilot.successCriteria,/not a success condition/);
 assert.equal(plan.monthlyStrategy.status,'Do not propose a subscription yet');assert.match(plan.monthlyStrategy.entryCriteria,/New source or customer evidence/);
 assert.match(plan.monitoringPilot.deliverables.at(-1)!,/stop/);
});

test('autonomous worker uses generated questions within discovery and preserves paid work on resume',async t=>{
 const f=await fixture({customerQuestions:generated,evidenceFor:url=>{
  const e=JSON.parse(JSON.stringify(evidence(url)).replaceAll('Roof repair','HVAC repair'));
  const services=[...new Set(generated.map(q=>q.service))];const text=e.page.text+' We offer '+services.join(', ')+'.';
  e.page.text=text;e.analysis.services=services.map(value=>({value,url,excerpt:text,confidence:'high'}));return e;
 }});t.after(()=>f.close());
 db.prepare("UPDATE intelligence_providers SET tokens=1024 WHERE provider='openai'").run();
 const start=await f.call('/research',{kind:'find',industry:'HVAC services',location:'Austin',count:10,maxBudget:20,approved:true});
 const done=await f.wait(start.id);assert.equal(done.completion.state,'succeeded');
 assert.equal(done.questionPreparation.source,'discovery_generated');
 const searches=done.searches.requests;assert.equal(searches.length,10);
 const cohortPreparation=done.questionPreparation.validation.find((v:any)=>v.stage==='verified_cohort');
 assert.equal(cohortPreparation.diagnostics.length,10);assert.deepEqual(new Set(searches.map((s:any)=>s.query)),new Set(cohortPreparation.questions.map((q:any)=>q.query)));
 assert.ok(cohortPreparation.questions.filter((q:any)=>q.intendedPurpose==='provider_selection'&&q.service==='HVAC services').length>=4);
 assert.equal(f.calls.discovery.length,1);assert.equal(f.calls.visibility,10);assert.equal(f.calls.analysis,10);
 const input=f.calls.discovery[0],q=discoveryQuote(input);
 assert.ok(q.c.tokens>=4000,'Discovery reserves enough output for businesses and generated purchasing decisions');
 const historicalKey=createHash('sha256').update(JSON.stringify(['discovery-v2',Object.fromEntries(Object.entries(q.b).map(([k,v])=>[k,typeof v==='string'?v.toLowerCase().replace(/\s+/g,' '):v])),{...q.c,tokens:2200},q.day])).digest('hex');
 db.prepare('UPDATE market_runs SET cache_key=? WHERE id=?').run(historicalKey,done.discoveryRun);
 const cached=discoveryQuote(input);assert.equal(cached.cached?.id,done.discoveryRun);assert.equal(cached.estimate,0,'Pre-generation successful discovery remains free cached work');
 db.prepare('UPDATE market_runs SET cache_key=? WHERE id=?').run(q.cache,done.discoveryRun);
 const before=JSON.stringify({calls:f.calls,responses:rows('SELECT * FROM provider_responses ORDER BY id'),usage:rows('SELECT * FROM provider_usage ORDER BY run_id')});
 await f.call('/research/'+start.id+'/authorize',{approved:true,maxBudget:20});await f.wait(start.id);
 assert.equal(JSON.stringify({calls:f.calls,responses:rows('SELECT * FROM provider_responses ORDER BY id'),usage:rows('SELECT * FROM provider_usage ORDER BY run_id')}),before);
});

test('truncated question generation retains a fully closed discovery business array',()=>{
 const businesses=[{business_name:'Example HVAC',website:'https://example.com/'}];
 assert.deepEqual(parseDiscovery('{"businesses":'+JSON.stringify(businesses)+',"customerQuestions":[{"query":"interrupted'),businesses);
 assert.throws(()=>parseDiscovery('{"businesses":[{"business_name":"interrupted'),/business list|invalid JSON/);
});
