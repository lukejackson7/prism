import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {sameResearchQuestion,distinctResearchQuestions} from './researchQuestionIdentity.js';
import {ecosystemPlan,inspectEcosystemSource,prioritizeSources} from './ecosystemResearch.js';
import {semanticResearchContext,semanticDiscovery} from './semanticResearch.js';
import {validatedCompetitiveFindings} from './competitiveOptimization.js';
import {competitiveOptimizations} from './competitiveOptimization.js';
import {commercialQualification} from './recommendationQuality.js';
const fixture=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/builders-assessment-44.json.gz',import.meta.url))).toString());
const strobel=fixture.businesses.find((b:any)=>b.id===416);
const refinement=JSON.parse(gunzipSync(fs.readFileSync(new URL('./fixtures/builders-assessment-44-refinement.json.gz',import.meta.url))).toString());

test('latest builder cohort retains eight eligible businesses and zero historical one-day projects',()=>{
 assert.equal(fixture.operation.id,'3216b22c-0b96-4e04-8919-c7cb928dc352');
 assert.equal(fixture.report.id,44);assert.equal(fixture.operation.maxBudget,5);
 assert.equal(fixture.businesses.length,8);
 assert.ok(fixture.businesses.every((b:any)=>!b.plan.initialProject.oneDayScope.eligible));
 assert.match(fixture.prompts[0].markdown,/investigation-only/);
});

test('paraphrased credential searches deduplicate while different people and years remain separate',()=>{
 const a={query:'site:nahb.org Jeff Fox Graduate Master Builder Capital Construction Austin'};
 const b={query:'Jeff Fox Graduate Master Builder Austin Capital Construction'};
 assert.ok(sameResearchQuestion(a,b));assert.equal(distinctResearchQuestions([a,b]).length,1);
 assert.ok(!sameResearchQuestion({query:'J Angelo MAX awards 2024'},{query:'J Angelo MAX awards 2025'}));
 assert.ok(!sameResearchQuestion({query:'Bryan Strobel Certified Graduate Builder'},{query:'Pete Strobel Certified Graduate Builder'}));
 const old=fixture.businesses.flatMap((b:any)=>b.ecosystem.dispatchCoverage??[]);
 assert.ok(distinctResearchQuestions(old).length<old.length);
});

test('research planning preserves noncredential routes and actual process body in bounded model context',()=>{
 const raw={...strobel.raw,industry:fixture.operation.industry,researchLocation:fixture.operation.location};
 const plan=ecosystemPlan(raw);
 assert.ok(plan.questions.length<=4);
 assert.ok(plan.questions.filter(q=>q.kind==='credential verification').length<=2);
 const context=JSON.parse(semanticResearchContext(raw));
 const process=context.pages.find((p:any)=>/our-process\/$/.test(p.url));
 assert.match(process.text,/Pre-Construction Services Agreement/);
 assert.ok(Buffer.byteLength(JSON.stringify(context))<32000);
 const project={url:'https://strobelcustomhomes.com/newly-inspected-project/',text:'Newly inspected project evidence remains an exact contiguous passage.'};
 const expanded={...raw,pages:[...raw.pages,project],ecosystemResearch:{pendingFindings:[{verificationUrls:[project.url],evidence:[]}]}};
 assert.equal(JSON.parse(semanticResearchContext(expanded)).pages[0].url,project.url,'New supporting originals must not disappear behind the original fifteen-page sample');
});

test('identity accepts grounded phone punctuation and exact printed domain, rejects names, lookalike hosts and invented contacts',()=>{
 const url='https://builder.example/',page={url,text:'Distinct Builder phone (512) 555-0100'};
 const raw={url,industry:'custom home builders',pages:[page],analysis:{identity:{value:'Distinct Builder'},contacts:[{value:'(512) 555-0100',url,excerpt:page.text,confidence:'high'}]}};
 const inspect=(text:string,ctx:any=raw)=>inspectEcosystemSource(ctx,{url:'https://record.example/builder'},{pages:[{url:'https://record.example/builder',status:200,text}]},new Date().toISOString());
 assert.equal(inspect('Distinct Builder Phone 512.555.0100').identity,'matched');
 assert.equal(inspect('Distinct Builder Website www.builder.example').identity,'matched');
 assert.equal(inspect('Distinct Builder Website builder.example.evil.test').identity,'unresolved');
 assert.equal(inspect('Distinct Builder').identity,'unresolved');
 assert.equal(inspect('Distinct Builder Phone 512.555.0100',{...raw,pages:[]}).identity,'unresolved');
 assert.equal(inspect('Another Builder Phone 512.555.0100').identity,'unresolved');
 assert.equal(inspect('Distinct Builder Phone 512.555.0100').independence,'unverified');
});

test('specific target record outranks a broad query index without admitting its claims',()=>{
 const raw={url:'https://distinct.example/',analysis:{identity:{value:'Distinct Builder'},services:[],areas:[]}};
 const candidates=[{url:'https://issuer.example/results/results.aspx?keywords=distinct+builder',title:'Distinct Builder awards',researchRole:'credential'},
  {url:'https://issuer.example/distinct-builder-award',title:'Distinct Builder award record',researchRole:'credential'}];
 assert.equal(prioritizeSources(raw,candidates,1)[0].url,candidates[1].url);
});

test('one unavailable external intervention does not suppress a separate fully supported process intervention',()=>{
 const url='https://builder.example/process',text='Distinct Builder coordinates design specifications before the construction agreement. Buyers receive access to project communication.';
 const raw={url,pages:[{url,text}],analysis:{identity:{value:'Distinct Builder'}}};
 const valid={kind:'competitive',opportunity:'Make the published design-to-agreement sequence easier for a buyer to evaluate.',targetUrl:url,delivery:'existing-page',content:'existing',evidence:[{url,excerpt:text}],
  mechanism:'A concise decision summary can help a buyer understand the existing project sequence; visibility impact is unknown.',actions:'Organize the existing design specifications and project communication facts into a concise visible summary on this process page. Preserve current terms.',commercialRelevance:'A buyer choosing a custom builder can assess when specifications are considered and how communication works.',buyerQuestion:'How are my design specifications and project communications handled?',permissions:['Obtain website CMS access and owner approval of the exact final draft.'],independentValidation:['Compare every edited statement with the original process passage; cancel if equivalent summary already exists.'],counterevidence:'The existing page already describes this process; cancel if the proposed summary adds no useful decision support.'};
 const invalid={...valid,opportunity:'Prepare recognition evidence from an unavailable issuer record.',evidence:[...valid.evidence,{url:'https://issuer.example/award',excerpt:'Distinct Builder won a construction award.'}]};
 assert.equal(validatedCompetitiveFindings(raw,[invalid,valid]).length,1);
 assert.equal(validatedCompetitiveFindings(raw,[{...valid,requiredOriginals:valid.evidence}]).length,1,'An exact official original is not an external-record dependency');
 assert.equal(validatedCompetitiveFindings(raw,[{...valid,actions:[valid.actions]}]).length,1,'A bounded action array preserves the same facts and execution boundary');
 const result=semanticDiscovery(raw,JSON.stringify({findings:[invalid,valid]}),['https://issuer.example/award']);
 assert.equal(result.findings.length,1);assert.equal(result.pendingFindings.length,1);
 assert.equal(validatedCompetitiveFindings(raw,[{...valid,evidence:[{url,excerpt:'Invented design and pricing guarantees.'}]}]).length,0);
});

test('frozen live results and separately reviewed portion reproduce two bounded projects without provider requests',()=>{
 let qualified=0,modelOnly=0;
 for(const b of fixture.businesses){
  const replay=refinement.businesses.find((v:any)=>v.id===b.id);
  assert.ok((b.ecosystem.sources.length+replay.newSources.length)<=8);
  const pages=[...b.raw.pages,...replay.newSources.filter((s:any)=>s.officialService).flatMap((s:any)=>s.passages.map((p:any)=>({...p,text:p.excerpt,status:200})))];
  const raw={...b.raw,url:b.website,industry:fixture.operation.industry,pages,ecosystemResearch:{...b.ecosystem,officialPages:pages,findings:replay.admitted}};
  assert.equal(validatedCompetitiveFindings(raw,replay.admitted).length,replay.admitted.length);
  const scope=commercialQualification(competitiveOptimizations(raw),true).workload;
  if(scope.eligible){qualified++;assert.ok(scope.range.max<=8);if(b.id!==416)modelOnly++;}
  if(b.id===416){
   assert.equal(scope.recommended.length,1);
   assert.doesNotMatch(scope.recommended[0].work,/within 24 hours|inspection results are verified/);
   assert.ok(b.plan.initialProject.oneDayScope.deferred.some((v:any)=>/Owner-dependent/.test(v.reason)),'Original owner-dependent correction remains deferred');
  }
 }
 assert.equal(qualified,2);assert.equal(modelOnly,1);
});
