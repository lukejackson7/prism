import test from 'node:test';
import assert from 'node:assert/strict';
import {actionableIntelligence} from './actionableIntelligence.js';
import {fixture} from '../../scripts/research-fixture.js';
import {rows} from './intelligenceStore.js';

const url='https://target.example/repair';
const raw={url,analysis:{identity:{value:'Target Roofing'},eligible:true,services:[{value:'Roof repair'}],areas:[{value:'Austin'}]}};
const opportunity=(key='services')=>({key,problem:'Roof repair page omits estimate steps',work:'Publish owner-approved roof repair estimate steps on '+url,
  evidence:[{url,excerpt:'Roof repair'}],urls:[url],page:url,status:'Improvement opportunity',confidence:'high',priority:'High',difficulty:'Low',required:['CMS access','Owner estimate process'],materials:[]});
const observation=(id:number,extra={})=>({id,query:'Who should I hire for roof repair in Austin?',service:'Roof repair',location:'Austin',intent:'Hire provider',
  answer:'1. **Peer Roofing** — recommended for roof repair.',provider:'API / openai',channel:'API',model:'fixture',configuration:'fixture-config',observedAt:'2026-12-15',
  recommended:0,mentioned:0,cited:false,reviewRequired:false,citations:['https://peer.example/repair'],...extra});
const visibility={campaignId:3,observations:[observation(1),observation(2,{reviewRequired:true,mentioned:1,answer:'Target Roofing has a listing.'})],
  observedCompetitors:[{name:'Peer Roofing',url:'https://peer.example/repair',responseId:1,excerpt:'Recommended Peer Roofing'}]};

test('question dimensions preserve uncertainty and configuration; low visibility alone does not create work',()=>{
  const plan=actionableIntelligence(raw,visibility,[]);
  assert.equal(plan.questions[0].outcome,'Absent in saved response');assert.equal(plan.questions[1].outcome,'Uncertain');
  assert.equal(plan.questions[0].configuration,'fixture-config');
  assert.equal(plan.dimensions.service[0].denominator,1);assert.equal(plan.dimensions.service[0].uncertain,1);
  assert.equal(plan.prospectAssessment.decision,'Research further');
  assert.equal(plan.initialProject.deliverables.length,0);assert.equal(plan.monthlyStrategy.status,'Do not propose a subscription yet');
  assert.equal(plan.sources[0].recommendationResponseIds.length,0);
  assert.equal(plan.competitors[0].recommended,1);assert.equal(plan.competitors[0].cited,2);
});
test('commercial plans link only related questions, separate maintenance, and never imply causation',()=>{
  const items=[opportunity('invalid-schema'),opportunity()];
  // Maintenance unrelated to a measured service must not inherit all visibility weaknesses.
  items[0].problem='Invalid JSON-LD';items[0].work='Repair JSON syntax';items[0].evidence=[{url,excerpt:'Invalid JSON'}];
  const plan=actionableIntelligence(raw,visibility,items);
  assert.equal(items[0].key,'services');assert.equal(plan.initialProject.deliverables.length,0,'Estimate-step copy alone has no demonstrated incremental value');
  assert.equal(plan.prospectAssessment.opportunityQuality.maintenanceOnly,1);
  assert.equal(plan.monthlyStrategy.activities.length,5);
  assert.equal((items[0] as any).relatedQuestions.length,2);
  assert.match((items[0] as any).measurement.limitation,/Sampling variation/);
  assert.match(plan.initialProject.completion,/not a completion condition/);
  const unverified=actionableIntelligence({...raw,verification:{commercialEligible:false}},visibility,[opportunity()]);
  assert.equal(unverified.monthlyStrategy.status,'Do not propose a subscription yet');
});
test('competitor advantages need matched identity and grounded saved page evidence',()=>{
  const evidence={url:'https://peer.example/repair',excerpt:'Our roof repair estimate includes an on-site inspection and a written scope before work.'};
  const library=[{website:'https://peer.example/',observedAt:'2026-12-14',analysis:{identity:{value:'Peer Roofing'},assessments:[{key:'services',status:'Existing strength',problem:'Repair estimate process explained',evidence:[evidence]}]},pages:[{url:evidence.url,text:evidence.excerpt}]}];
  let result=actionableIntelligence(raw,visibility,[opportunity()],library);
  assert.equal(result.competitors[0].comparisons.length,1);
  assert.equal(result.competitors[0].strengths[0].observedAt,'2026-12-14');
  assert.match(result.competitors[0].comparisons[0].limitation,/not a proven explanation/);
  library[0].pages[0].text='Different page';result=actionableIntelligence(raw,visibility,[opportunity()],library);
  assert.equal(result.competitors[0].comparisons.length,0);
  library[0].analysis.identity.value='Unrelated business';result=actionableIntelligence(raw,visibility,[opportunity()],library);
  assert.equal(result.competitors[0].researchStatus,'Cited pages need research');
});

test('domain labels resolve to saved identities, source labels stay outside competitors, and external listings stay unverified',()=>{
  const v={...visibility,observedCompetitors:[{name:'peer.example',url:'https://peer.example/repair',responseId:1},
    {name:'Company website',url:'',responseId:1},{name:'Reliability and accountability:',url:'',responseId:1},{name:'bbb.org',url:'https://bbb.org/listing',responseId:1}]};
  const result=actionableIntelligence(raw,v,[opportunity()],[{website:'https://peer.example/',analysis:{identity:{value:'Peer Roofing'}},pages:[]}]);
  assert.deepEqual(result.competitors.map(c=>c.name),['Peer Roofing']);
  assert.match(result.externalSourceReviews[0].status,/unverified/);
  assert.match(result.externalSourceReviews[0].limitation,/does not prove/);
});

test('website benchmarks require saved service and market relevance independently of quantitative eligibility',()=>{
  const evidence={url:'https://peer.example/repair',excerpt:'In Austin, our roof repair estimate includes an inspection and written scope before customers approve the work.'};
  const library=[{website:'https://peer.example/',analysis:{identity:{value:'Peer Roofing'},assessments:[{key:'services',status:'Existing strength',problem:'Written estimate scope explained',evidence:[evidence]}]},pages:[{url:evidence.url,text:evidence.excerpt}]}];
  const result=actionableIntelligence(raw,{...visibility,competitors:[]},[opportunity()],library);
  assert.equal(result.competitors[0].qualitativeEligible,true);
  assert.equal(result.competitors[0].identityVerified,true);
  assert.ok(result.competitors[0].comparisons.length);
  const unrelated=actionableIntelligence({...raw,analysis:{...raw.analysis,areas:[{value:'Seattle'}]}},{...visibility,competitors:[]},[opportunity()],library);
  assert.equal(unrelated.competitors[0].qualitativeEligible,false);
});

test('authorized worker reuses shared competitor crawls without additional paid analysis or duplicate collection',async t=>{
  const f=await fixture();t.after(()=>f.close());
  const mocked=globalThis.fetch;
  globalThis.fetch=async(url,init)=>{
    const response=await mocked(url,init),body=JSON.parse(String(init?.body));
    if(!body.tools||String(body.input).startsWith('Independent business discovery'))return response;
    const result=await response.json();result.output.push({type:'message',content:[{type:'output_text',text:'1. [Peer Roofing](https://peer.example/repair) - recommended for roof repair.',annotations:[{type:'url_citation',url:'https://peer.example/repair',title:'Peer Roofing'}]}]});
    return Response.json(result);
  };
  const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:20,approved:true});
  const done=await f.wait(start.id);
  assert.equal(done.phase,'complete');
  assert.equal(rows("SELECT id FROM audits WHERE url='https://peer.example/'").length,1,'Ten businesses share one cited-page crawl');
  assert.equal(f.calls.analysis,10,'Competitor evidence does not introduce an unbudgeted AI analysis');
  const before=JSON.stringify(f.calls);
  await f.call('/research/'+start.id+'/authorize',{approved:true,maxBudget:20});await f.wait(start.id);
  assert.equal(JSON.stringify(f.calls),before,'Continuing completed research preserves successful paid work and free crawls');
});
