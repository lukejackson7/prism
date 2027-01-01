import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fixture} from '../../scripts/research-fixture.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {buildIdentity} from './runtimeDiagnostics.js';
import {createApp} from './app.js';
import {db} from './db.js';
import {optimizationPlan} from './optimization.js';
import {recommendationIntent} from '../../src/questionIntent.js';
import {customerQuestions} from './customerQuestions.js';
import {extractCompetitors,competitorResearchCandidates,competitorUrl} from './competitorIdentity.js';
import {classifyAnswer} from './answerClassification.js';
import {completionStatus} from './researchReporting.js';
import {conceptEvidence,semanticOpportunity} from './serviceSemantics.js';
const bytes=gunzipSync(readFileSync(new URL('./fixtures/latest-full-research.json.gz',import.meta.url)));
const full=JSON.parse(bytes.toString());
const manifest=JSON.parse(readFileSync(new URL('./fixtures/latest-full-research.manifest.json',import.meta.url),'utf8'));
const requests=full.requests.filter((r:any)=>!['Analysis','Discovery'].includes(r.channel));
const beforeFetch=globalThis.fetch;
const failNetwork=async()=>{throw Error('Regression must never use a network or paid provider');};
createApp(failNetwork as any,failNetwork as any);
let cachedReplay:any[]|undefined;
function replay(){
 if(cachedReplay)return cachedReplay;
 globalThis.fetch=failNetwork;
 try{
  for(const source of full.sources){
   const raw={...source.findings,pages:source.pages};
   db.prepare("INSERT OR REPLACE INTO audits(id,url,status,findings,finished_at) VALUES(?,?,'complete',?,?)").run(source.id,source.url,JSON.stringify(raw),source.finished_at);
  }
  return cachedReplay=full.businesses.map((b:any)=>{
   const source=full.sources.find((s:any)=>s.id===b.auditId),raw={...source?.findings,pages:source?.pages??[],verification:b.verification};
   const observations=b.classifications.map((o:any)=>({...o,...recommendationIntent(o.query),...classifyAnswer(o.answer,[b.business_name],new URL(b.website).hostname.replace(/^www\./,''),full.businesses.filter((p:any)=>p.id!==b.id).map((p:any)=>p.business_name),o.query)}));
   const observedCompetitors=requests.flatMap((r:any)=>extractCompetitors(r.answer,r.citations.map((c:any)=>c.url),r.question.query).map(c=>({...c,responseId:r.id})));
   return {...b,optimizationPlan:optimizationPlan(raw,{...b.visibility,observations,observedCompetitors})};
  });
 }finally{globalThis.fetch=beforeFetch;}
}

test('exact latest full export retains provenance and all generated question purposes',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);
 assert.deepEqual([full.counts.verified,full.counts.measured],[10,10]);
 assert.equal(full.businesses.filter((b:any)=>b.confirmed&&b.optimizationPlan.prospectAssessment.decision==='Ready to pitch').length,6);
 for(const industry of ['Garage door repair','Pool maintenance','Roof repair']){
  const questions=customerQuestions(industry,'Austin, Texas');
  const purposes=[true,true,true,false,true,true,true,false,false,false];
  questions.forEach((q,i)=>{assert.equal(recommendationIntent(q.query).recommendationEligible,purposes[i],q.query);assert.equal(recommendationIntent(q.query).questionPurpose,q.intendedPurpose,q.query);});
 }
 assert.equal(recommendationIntent(requests.find((r:any)=>r.id===238).question.query).questionPurpose,'provider_selection');
});

test('actual Markdown tables, lists and paragraphs attribute names rather than labels or phrases',()=>{
 const extracted=(id:number)=>{const r=requests.find((r:any)=>r.id===id);return extractCompetitors(r.answer,r.citations.map((c:any)=>c.url),r.question.query);};
 assert.ok(extracted(232).some(c=>c.name==='Precision Garage Door of Austin'&&c.url==='https://precisiondooraustin.com/'));
 assert.ok(extracted(233).some(c=>c.name==='R&S Overhead Garage Door of Texas'));
 assert.ok(extracted(234).some(c=>c.name==='Tier One Garage Door Service'),'Paragraph recommendation retained');
 assert.equal(extracted(236).length,5);
 assert.ok(extracted(238).some(c=>c.name==='Action Garage Door'));
 assert.ok(!extracted(241).some(c=>/gov|written, itemized|Warranty/i.test(c.name)));
 for(const r of requests)for(const c of extracted(r.id)){assert.doesNotMatch(c.name,/^(?:https?:|Business website|total installed price|The diagnosis|Parts and labor|tdi\.)/i);assert.doesNotMatch(c.url,/utm_|#page=/);}
 assert.equal(competitorUrl('https://example.com/service?utm_source=openai&area=a#g'),'https://example.com/service?area=a');
});

test('actual frequently recommended external competitors enter bounded official-site research',()=>{
 const b=replay().find((b:any)=>b.id===136),plan=b.optimizationPlan;
 const candidates=competitorResearchCandidates({observations:b.classifications.map((o:any)=>({...o,...recommendationIntent(o.query)})),observedCompetitors:requests.flatMap((r:any)=>extractCompetitors(r.answer,r.citations.map((c:any)=>c.url),r.question.query).filter(c=>{const result=classifyAnswer(r.answer,[c.name],'',[],r.question.query);return result.recommended&&!result.reviewRequired;}).map(c=>({...c,responseId:r.id})))},full.businesses.map((b:any)=>b.website));
 assert.equal(candidates.length,3);assert.ok(candidates.some(c=>/precisiondooraustin/.test(c.url)));assert.ok(candidates.every(c=>new URL(c.url).pathname==='/'));
 assert.ok(plan.competitors.some((c:any)=>c.name==='Precision Garage Door of Austin'&&c.recommended>=2));
});

test('semantic equivalents distinguish existing claims, extra detail and true absence',()=>{
 for(const [feature,text] of [['same-day','We respond the same day and carry parts on the truck.'],['warranty','We guarantee our workmanship for two years.'],['emergency','Call day or night for emergency service.'],['estimate','We inspect the door and put the price in writing before work starts.']])assert.ok(conceptEvidence(text,feature).length,text);
 assert.equal(conceptEvidence('We do not provide same-day service.','same-day').length,0);
 assert.equal(conceptEvidence('We guarantee the lowest prices.','warranty').length,0,'A price promise is not a workmanship guarantee');
 const pages=[{url:'https://example.com',text:'We guarantee our workmanship for two years.'}];
 assert.equal(semanticOpportunity({problem:'No repair warranty is described',work:'Add warranty information'},pages).status,'Existing strength');
 assert.equal(semanticOpportunity({problem:'No repair warranty is described',work:'Explain warranty exclusions and claim process'},pages).semanticValidation.status,'needs_detail');
 assert.equal(semanticOpportunity({problem:'No repair warranty is described',work:'Add warranty information'},[]).semanticValidation,undefined);
 const businesses=replay();
 for(const id of [143,147,148]){
  const b=businesses.find((b:any)=>b.id===id),source=full.sources.find((s:any)=>s.id===b.auditId);
  for(const feature of ['same-day','warranty','emergency','estimate'])if(source.pages.some((p:any)=>conceptEvidence(p.text,feature).length))assert.ok(!b.optimizationPlan.opportunities.some((o:any)=>o.comparativeFeature===feature&&o.semanticStatus==='missing_information'),`${b.business_name}: ${feature} already documented`);
 }
});

test('latest commercial priorities retain substantive research and withhold cosmetic or owner-dependent historical qualification',()=>{
 const businesses=replay();
 const maintenanceIds=[140,145];
 const unresolvedFacts=[139,144,147,148];
 for(const original of full.businesses.filter((b:any)=>b.confirmed&&b.optimizationPlan.prospectAssessment.decision==='Ready to pitch'))assert.equal(businesses.find((b:any)=>b.id===original.id).optimizationPlan.prospectAssessment.decision,[...maintenanceIds,...unresolvedFacts].includes(original.id)?'Research further':'Ready to pitch',original.business_name);
 for(const id of unresolvedFacts)assert.ok(businesses.find((b:any)=>b.id===id).optimizationPlan.initialProject.oneDayScope.deferred.some((o:any)=>/Owner-dependent/.test(o.reason)));
 for(const id of maintenanceIds){const cosmetic=businesses.find((b:any)=>b.id===id).optimizationPlan;
 assert.ok(cosmetic.opportunities.some((o:any)=>o.key==='clarity'&&/Proofread/.test(o.work)),'Preserve the original proofreading observation');
 assert.ok(!cosmetic.confirmedImplementationOpportunities.some((o:any)=>o.key==='clarity'),'Proofreading without verified customer impact cannot sustain paid qualification');
 }
 for(const id of [136,144,147,148]){
  const plan=businesses.find((b:any)=>b.id===id).optimizationPlan;
  const first=[...plan.investigationPriorities,...plan.priorities][0];
  if(!first){assert.ok(plan.initialProject.oneDayScope.deferred.some((o:any)=>/Owner-dependent/.test(o.reason)));continue;}
  if(!/phone|name|entity|contact|coverage|service.area|territor/i.test(first.problem)){
   // A rejected historic identity/location claim must yield to supported copy.
   assert.equal(first.key,'clarity');
   assert.match(first.problem,/locksmith technology|supplied Cedar Park and Pflugerville pages/);
   assert.ok(first.evidence.every((e:any)=>full.sources.some((s:any)=>s.pages.some((p:any)=>p.url===e.url))),'A supported copy correction retains original page provenance');
  }
  for(const o of plan.priorities)assert.ok(!plan.rejectedRecommendations.some((r:any)=>r.problem===o.problem));
 }
 for(const b of businesses.filter((b:any)=>b.confirmed)){
  assert.ok(b.optimizationPlan.contactPlan.role);
  for(const o of b.optimizationPlan.priorities){assert.ok(o.evidence.length);assert.ok(o.work);assert.ok(o.measurement.completion);}
  assert.equal(b.optimizationPlan.monthlyStrategy.status,'Do not propose a subscription yet','One current sample and one-time corrections do not establish ongoing work');
  assert.equal(b.assessment.score,null);assert.equal(b.assessment.coverage,55,'Historical score remains partial because buyer factors were never collected');
 }
});

test('qualified target completion succeeds while exclusions and partial assessments remain separate',()=>{
 const businesses=replay();
 const result=completionStatus({...full.parameters,results:businesses},full.counts,full.tasks,requests,false);
 assert.equal(result.state,'succeeded');assert.equal(result.summary.excluded.length,3);assert.ok(result.incompleteAssessments.length);
 const incomplete=completionStatus({...full.parameters,results:businesses},{...full.counts,measured:9},[],requests,false);assert.equal(incomplete.state,'finished_unresolved');
});


test('recurring monitoring requires independent dated changes and build provenance identifies local code',()=>{
 const original=full.businesses.find((b:any)=>b.id===144),source=full.sources.find((s:any)=>s.id===original.auditId);
 const raw={...source.findings,pages:source.pages,verification:original.verification};
 const saved=original.classifications[0],base={...saved,query:'Who should I contact for garage door repair?',recommendationEligible:true,reviewRequired:false};
 const visibility={observations:[{...base,id:1,observedAt:'2026-12-01',recommended:1},{...base,id:2,observedAt:'2026-12-17',recommended:0},{...base,id:3,observedAt:'2026-12-17',recommended:0}]};
 const plan=actionableIntelligence(raw,visibility,[]);
 assert.equal(plan.monthlyStrategy.status,'Monitoring and evidence-led optimization proposal for review');
 assert.ok(plan.monthlyStrategy.independentReasons[0].responseIds.includes(1));
 const build=buildIdentity();assert.match(build.sourceFingerprint??'',/^[a-f0-9]{64}$/);
 assert.equal(typeof build.modified,'boolean');
 assert.ok(full.diagnostics.application.creation,'Historical creation identity remains in the immutable fixture');
});

test('actual saved emergency answer drives three shared official-site crawls without extra paid analysis',async t=>{
 const f=await fixture();t.after(()=>f.close());
 const savedAuditIds=new Set((db.prepare('SELECT id FROM audits').all() as any[]).map(a=>a.id));
 const transport=globalThis.fetch,answer=requests.find((r:any)=>r.id===232);
 globalThis.fetch=async(url,init)=>{
  const result=await transport(url,init),body=JSON.parse(String(init?.body));
  if(!body.tools||String(body.input).startsWith('Independent business discovery'))return result;
  const payload=await result.json();payload.output.push({type:'message',content:[{type:'output_text',text:answer.answer,annotations:answer.citations.map((c:any)=>({type:'url_citation',url:c.url,title:''}))}]});return Response.json(payload);
 };
 const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:20,approved:true});
 const done=await f.wait(start.id);
 assert.equal(done.completion.state,'succeeded');
 const crawls=done.tasks.filter((t:any)=>t.key.startsWith('competitor-source:'));
 assert.equal(crawls.length,3);assert.ok(crawls.every((t:any)=>t.state==='complete'));
 assert.equal(f.calls.analysis,10,'External official evidence does not dispatch paid analysis');
 const ecosystem=done.tasks.filter((t:any)=>t.key.startsWith('ecosystem-source:'));
 assert.equal(ecosystem.length,0,'Unrelated HVAC citations stay in competitor research rather than target Roofing inspection');
 assert.ok(ecosystem.every((t:any)=>t.state==='complete'));
 const externalIds=new Set([...crawls,...ecosystem].map((t:any)=>t.runId).filter((id:number)=>id&&!savedAuditIds.has(id)));
 assert.equal(f.calls.crawls,10+externalIds.size,'Prospect and distinct external source crawls; shared successful sources are reused');
 const before=JSON.stringify(f.calls);await f.call('/research/'+start.id+'/authorize',{approved:true,maxBudget:20});await f.wait(start.id);assert.equal(JSON.stringify(f.calls),before);
});
