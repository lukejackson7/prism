import {fixtureValue} from '../../scripts/strategy-value-fixture.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {replayPhase2} from './phase2Replay.js';
import {allocatePurchasingQuestions,purchasingEligibility} from './purchasingIntelligence.js';
import {customerQuestions} from './customerQuestions.js';
import {competitiveOpportunities,opportunityLines,type OpportunityReview} from './competitiveOpportunities.js';
import {competitiveSources} from './competitiveSources.js';
import {commercialPageScore} from './pageSelection.js';
import {freezeMeasurement,compareFrozenMeasurement} from './matchedResearch.js';
import {reportHtml} from './commercialReport.js';
import {generateImplementationPrompt} from './implementationPrompt.js';

test('purchasing allocation preserves count/core anchors and includes a one-business specialty without changing old questions',()=>{
  const questions=customerQuestions('pool care','Austin, Texas'),before=structuredClone(questions);
  const claim={value:'pool equipment repair',url:'https://pool.example/services',excerpt:'We repair pool equipment in Austin.'};
  const cohort=Array.from({length:10},(_,id)=>({id,services:id?[{...claim,value:'pool care',excerpt:'Weekly pool care.'}]:[claim]}));
  const result=allocatePurchasingQuestions('pool care','Austin, Texas',questions,cohort);
  assert.equal(result.questions.length,questions.length);assert.deepEqual(questions,before);
  const selection=result.questions.filter(q=>q.intendedPurpose==='provider_selection');
  assert.equal(selection.length,6);assert.equal(selection.filter(q=>q.purchasing?.panel==='core').length,5);
  assert.match(selection.find(q=>q.purchasing?.panel==='specialty')!.query,/failure.*service-call/);
  const q=result.questions.find(q=>q.purchasing?.panel==='specialty')!;
  assert.equal(purchasingEligibility('pool care','Austin, Texas',[claim],q).state,'eligible');
  assert.equal(purchasingEligibility('pool care','Austin, Texas',cohort[1].services,q).state,'unknown');
  assert.equal(purchasingEligibility('pool care','Dallas, Texas',[claim],q).state,'ineligible');
});

test('committed real-world replay reproduces 10/13 repair URLs, preserves Blue Premier facts and holds every case for review',t=>{
  t.mock.method(globalThis,'fetch',async()=>{throw Error('Offline replay forbids requests');});
  const original=readFileSync('server/src/fixtures/integrity-replay.json.gz');
  const replay=replayPhase2();
  assert.equal(replay.repairPattern.distinctRecommendedBusinesses,13);
  assert.equal(replay.repairPattern.repairUrlBusinesses,10);
  assert.equal(replay.labelAudit.labels,124);
  assert.equal(replay.businesses.length,5);
  const pool=replay.businesses.find((b:any)=>b.auditId===643)!;
  assert.equal(pool.engine.opportunities.length,1,'647/650 are one intent');
  const o=pool.engine.opportunities[0];
  assert.deepEqual(o.responseIds,[647,650]);
  assert.ok(o.competitorEvidence.some((e:any)=>e.name==='Hill Country Pools'&&e.url==='https://hillcountrypoolsaustin.com/services/pool-equipment-repair/'));
  const counter=o.counterevidence.map((e:any)=>e.excerpt).join(' ');
  assert.match(counter,/repair/i);assert.match(counter,/150|service.call/i);assert.match(counter,/request|contact/i);
  for(const b of replay.businesses)assert.equal(b.engine.opportunities.filter((o:any)=>o.state==='qualified').length,0);
  assert.deepEqual(readFileSync('server/src/fixtures/integrity-replay.json.gz'),original);
});

const url='https://target.example/services';
const excerpt='Our pool equipment repair team serves Austin, Texas. Pumps, filters and heaters are repaired. Request a diagnostic visit through our existing repair form.';
const raw={url:'https://target.example/',industry:'pool care',pages:[{url,text:excerpt}],analysis:{identity:{value:'Target Pools'},services:[{value:'pool equipment repair',url,excerpt}],areas:[{value:'Austin, Texas',url,excerpt}]}};
const observation={id:1,versionId:1,query:'Which pool equipment repair providers should I contact in Austin, Texas?',service:'pool equipment repair',location:'Austin, Texas',provider:'API / openai',channel:'API',model:'frozen-model',configuration:'["frozen"]',observedAt:'2026-12-20T12:00:00Z',recommended:0,reviewRequired:false,
  answer:'Providers to compare:\n- **Peer Pools** — Repairs pumps. [Repair](https://peer.example/services/pool-repair/)'};
const visibility={observations:[observation]};

test('review requires inspectable impact, distinct reviewers, peer eligibility and matching evidence revision',()=>{
  const candidate={page:url,urls:[url],evidence:[{url,excerpt}],confidence:'high',work:'Restore the existing repair-form route from the service navigation and test it on mobile and desktop.',valueAssessment:fixtureValue([{url,excerpt}],'Complete a pool equipment repair request.','The synthetic buyer-task control stipulates that repairing the existing navigation restores a failed repair request journey.')};
  const initial=competitiveOpportunities(raw,visibility,[candidate]),o=initial.opportunities[0];assert.ok(o);
  const review:OpportunityReview={opportunityId:o.id,revision:o.revision,reviewer:'Owner reviewer',independentReviewer:'Independent reviewer',reviewedAt:'2026-12-23T12:00:00Z',
    customerImpact:{url,excerpt,detail:'Independent mobile buyer task could not find the repair request route from the existing service section.'},
    ownerApprovalArtifact:'records/owner-approval.json',accessArtifact:'records/cms-access.json',approvedFactsArtifact:'records/current-facts.json',independentReviewArtifact:'records/buyer-task.json',comparatorEligibilityArtifact:'records/peer-scope.json',scope:'existing_page'};
  const qualify=(r:any,input=raw)=>competitiveOpportunities(input,visibility,[candidate],[],[r]).opportunities[0].state;
  assert.equal(qualify(review),'qualified');
  const lead=competitiveOpportunities(raw,visibility).opportunities[0];
  assert.equal(competitiveOpportunities(raw,visibility,[],[],[{...review,opportunityId:lead.id,revision:lead.revision}]).opportunities[0].state,'needs_review','Review flags cannot promote the answer-pattern template into paid scope');
  assert.equal(qualify({...review,independentReviewer:review.reviewer}),'needs_review');
  assert.equal(qualify({...review,comparatorEligibilityArtifact:''}),'needs_review');
  assert.equal(qualify({...review,scope:'new_content'}),'needs_review');
  assert.equal(qualify({...review,customerImpact:{...review.customerImpact,excerpt:'fabricated customer passage'}}),'needs_review');
  assert.equal(qualify(review,{...raw,pages:[{url,text:excerpt+' Updated facts.'}]}),'needs_review');
  const lines=opportunityLines(initial).join('\n');
  for(const term of [o.question,'https://peer.example/services/pool-repair/',excerpt,'Independent completion','Permissions/resources','Future measurement'])assert.ok(lines.includes(term),term);
});

test('source-only and neutral appearances cannot create opportunities; URL parameters and source origins survive',()=>{
  const answer='A useful shortlist:\n- **Peer Pools** — Compare repair scope. https://peer.example/repair?service=pump&utm_source=test\n\nOther experience not established:\nPrecision Heating & Air has good reviews.\n\nSources:\nFox Service Company https://fox.example/repair';
  const sources=competitiveSources({observations:[{...observation,answer}],observedCompetitors:[{responseId:1,name:'Fox Service Company',url:'https://fox.example/'},{responseId:1,name:'Precision Heating & Air',url:'https://precision.example/'}]});
  assert.equal(sources.records.find(r=>r.name==='Fox Service Company')!.classification,'source_only');
  assert.equal(sources.records.find(r=>r.name==='Precision Heating & Air')!.classification,'neutral_mention');
  const relation=sources.records.find(r=>r.name==='Peer Pools')!.relationships[0];
  assert.match(relation.originalUrl,/utm_source/);assert.match(relation.canonicalUrl,/service=pump/);assert.doesNotMatch(relation.canonicalUrl,/utm_source/);
  assert.equal(relation.independence,'unknown');assert.equal(relation.sourcePassages.length,0);
  assert.equal(competitiveOpportunities(raw,{observations:[{...observation,answer:'Sources:\nFox Service Company https://fox.example/repair'}]}).opportunities.length,0);
});

test('representative selection prioritizes existing coverage/request links over brand repeats and duplicate home/cart pages',()=>{
  const base='https://strategic.example',visited=[{url:base+'/'}];
  const urls=['/brands/carrier','/brands/trane','/cart','/home','/service-areas','/request-service','/services/repair'].map(p=>base+p);
  const ordered=urls.sort((a,b)=>commercialPageScore(a,visited)-commercialPageScore(b,visited));
  assert.ok(ordered.indexOf(base+'/service-areas')<ordered.indexOf(base+'/brands/carrier'));
  assert.ok(ordered.indexOf(base+'/request-service')<ordered.indexOf(base+'/cart'));
});

test('frozen measurement rejects model, channel, configuration, eligibility and date drift; completion never implies efficacy',()=>{
  const base={...observation,market_id:1,campaign_id:1,version_id:1,provider:'openai',status:'confirmed',requested_at:observation.observedAt,eligibility:{eligible:true},citations:['https://peer.example/repair']};
  const frozen=freezeMeasurement([base],{outcomeWindow:'14–28 days after publication',stopRule:'One approved repeat; report all outcomes'});
  const before=JSON.stringify(frozen),fresh={...observation,id:2,observedAt:'2026-12-23T12:00:00Z',eligibility:{eligible:true},classification:'shortlist_inclusion',cited:true,citations:['https://target.example/services']};
  const compare=(r:any)=>compareFrozenMeasurement(frozen,[r]).comparisons[0];
  assert.equal(compare(fresh).shortlist,1);assert.equal(compare(fresh).businessLinkedCitations,1);
  assert.deepEqual(compare(fresh).sourceChanges[0].removed,['https://peer.example/repair']);
  for(const change of [{model:'new-model'},{channel:'Consumer'},{configuration:'changed'},{intent:'different intent'},{versionId:2},{status:'failed'},{eligibility:{eligible:false}},{observedAt:'2026-12-19T00:00:00Z'}])assert.equal(compare({...fresh,...change}).completed,0);
  assert.equal(compareFrozenMeasurement(frozen,[fresh]).visibilityImprovement,'unestablished');assert.equal(JSON.stringify(frozen),before);
});

test('blocked opportunities have client summaries and concise traceable investigation context, with no empty priced proposal',()=>{
  const fixture=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/integrity-replay.json.gz')).toString());
  const b=fixture.businesses.find((b:any)=>b.auditId===643);
  const engine=competitiveOpportunities(raw,visibility);
  const assessment={...b.assessment,optimizationPlan:{opportunities:[],businessOpportunities:[],competitiveIntelligence:engine}};
  for(const format of ['executive','proposal','comprehensive'] as const){const html=reportHtml({...assessment,format});assert.match(html,/Competitive purchasing opportunities/);assert.doesNotMatch(html,/Future measurement:|revision [a-f0-9]{64}|Permissions\/resources|Customer evidence:|Counterevidence \(already published\)/);if(format==='proposal')assert.doesNotMatch(html,/\$750|One-time project fee|Delivery agreement/);}
  const pair=generateImplementationPrompt({assessment,analysis:raw.analysis,reportId:1,revision:1,auditId:643});
  for(const prompt of [pair.markdown,pair.testingMarkdown]){assert.match(prompt,/permissions/);assert.match(prompt,/fullResearchReference/);assert.match(prompt,/original records/);assert.doesNotMatch(prompt,/futureMeasurement/);assert.match(prompt,/evidenceSources/);assert.match(prompt,/No qualified implementation scope/);}
});
