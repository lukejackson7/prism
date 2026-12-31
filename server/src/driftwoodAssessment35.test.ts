import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createApp} from './app.js';
import {db} from './db.js';
import {one,rows,write} from './intelligenceStore.js';
import {groundAnalysis} from './optimization.js';
import {customerQuestions,prepareCohortQuestions,validateGeneratedQuestions} from './customerQuestions.js';
import {providerFailure,normalizeProviderFailure,ProviderError,requestSearch,normalize} from './intelligenceProviders.js';
import {dispatchEcosystemSearch,ecosystemSearchQuote,savedEcosystemDiscovery} from './ecosystemDispatch.js';
import {withResearchDiagnostics} from './runtimeDiagnostics.js';
import {researchCommitted} from './researchBudget.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {corroborationLinks} from './holisticStrategy.js';
import {ecosystemPlan,inspectEcosystemSource,sourceRelevance} from './ecosystemResearch.js';
import {inspectPage} from './crawlEvidence.js';
import {commercialPageScore} from './pageSelection.js';
import {recommendationRejection} from './recommendationQuality.js';

const body=gunzipSync(readFileSync('server/src/fixtures/driftwood-assessment-35.json.gz'));
const saved=JSON.parse(body.toString()),raw={...saved.raw,industry:'Roofing',researchLocation:'austin, texas'};
const manifest=JSON.parse(readFileSync('server/src/fixtures/driftwood-assessment-35.manifest.json','utf8'));
createApp(async()=>{throw Error('No live crawl allowed');},async()=>{throw Error('No live discovery allowed');});
after(()=>db.close());
const result={model:'fixture-only',answer:'Mock discovery lead; never a live finding',complete:true,searches:1,citations:['https://fixture.example/driftwood-builders-roofing'],input:100,output:100,reported:null};
function operation(id:string,budget=2){write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.operation.'+id,JSON.stringify({id,maxBudget:budget,phase:'complete',items:[],groups:[]}));}
function transient(status=503,wait=0){return providerFailure(status,undefined,{httpStatus:status,code:null,type:null,message:'Fixture transient rejection',requestId:'req_fixture',retryAfterSeconds:wait,rateLimits:{}},'External ecosystem research');}

test('assessment #35 original diagnostics establish an ambiguous provider block, not a proven malformed request',async()=>{
 assert.equal(createHash('sha256').update(body).digest('hex'),manifest.sha256);
 assert.equal(saved.report.id,35);assert.equal(saved.report.prospect_id,403);assert.equal(saved.run.id,866);
 const before=JSON.stringify(saved.failure),failure=normalizeProviderFailure(saved.failure);
 assert.equal(failure.category,'provider_blocked');assert.equal(failure.providerError.httpStatus,400);
 assert.equal(failure.providerError.code,'invalid_response');assert.equal(failure.providerError.requestId,'req_a064f27970f94c648c5d05c00bb14a32');
 assert.match(failure.message,/unconfirmed/);assert.equal(JSON.stringify(saved.failure),before);
 const original=globalThis.fetch;process.env.OPENAI_API_KEY='fixture-never-live';let calls=0;
 globalThis.fetch=async(_url,init)=>{
   calls++;const b=JSON.parse(String(init?.body));
   assert.deepEqual(b.tools,[{type:'web_search'}]);assert.equal(b.max_tool_calls,3);assert.equal(b.tool_choice,'required');
   assert.deepEqual(b.include,['web_search_call.action.sources']);assert.equal(b.store,false);assert.equal(b.text,undefined);
   return Response.json({error:{code:'invalid_response',type:'invalid_request_error',message:'Request blocked.'}},{status:400,headers:{'x-request-id':failure.providerError.requestId}});
 };
 try{await assert.rejects(requestSearch('openai','gpt-6-luna','Fixture request',4096,'ecosystem'),(e:any)=>e.category==='provider_blocked'&&e.response.stage==='External ecosystem research');assert.equal(calls,1);}
 finally{globalThis.fetch=original;delete process.env.OPENAI_API_KEY;}
 assert.equal(providerFailure(400,'invalid_json').category,'malformed_request');
 assert.equal(providerFailure(400,'unsupported_tool').category,'provider_configuration');
 assert.equal(normalize('openai','fixture',{status:'completed',output:[{type:'message',content:[{type:'refusal',refusal:'Fixture explicit refusal'}]}]}).refused,true);
});

test('assessment #35 service-area table is coverage; only the evidenced Manchaca street address is physical',()=>{
 const a=groundAnalysis(saved.raw.analysis,saved.raw.pages);
 assert.ok(a.areas.some(c=>c.value.includes('Round Rock')));
 assert.ok(a.locations.some(c=>c.value==='12308 Twin Creek Rd, Ste 101A, Manchaca, TX 78652'));
 assert.ok(a.locations.every(c=>!c.value.includes('Round Rock')));
 const questions=customerQuestions('Roofing','Austin, Texas',a.services,10);
 assert.equal(questions.filter(q=>q.intendedPurpose==='provider_selection').length,6);
 assert.deepEqual(new Set(questions.slice(0,6).filter(q=>q.service!=='Roofing').map(q=>q.service)),new Set(['roof replacement','roof repair']));
 for(const panel of [questions,customerQuestions('Roofing','Austin, Texas')]){const validation=validateGeneratedQuestions('Austin, Texas',panel.map(q=>({...q,rationale:'Primary purchasing question.'})),'Roofing');assert.equal(validation.valid,true,JSON.stringify(validation.failures));}
 assert.ok(!questions.some(q=>/gutter|window|siding/i.test(q.query)));
 const gutter={...questions[0],service:'Gutter repair',query:'Who should I hire for gutter repair in Austin, Texas?'};
 const prepared=prepareCohortQuestions('Roofing','Austin, Texas',[gutter,...questions.slice(1)],[{id:403,services:a.services}]);
 assert.ok(!prepared.questions.some(q=>/gutter/i.test(q.query)));
 assert.ok(prepared.repairs.some(r=>/Prioritize roof/.test(r.reason)));
 const urls=saved.raw.pages[0].links;
 for(const service of ['roof-replacement-new-roof-installation-in-austin-tx/','roof-repair-leak-repair-in-austin-tx/']){
   const url=urls.find((u:string)=>u.endsWith(service));assert.ok(url);
   assert.ok(commercialPageScore(url,[{url:raw.url}])<commercialPageScore(raw.url+'about-us/',[{url:raw.url}]));
 }
});

test('assessment #35 prompt excludes full ecosystem records, retains verifiable task evidence and paired independent checks',()=>{
 const original=JSON.stringify(saved.report.snapshot);
 const p=generateImplementationPrompt({assessment:saved.report.snapshot,analysis:saved.raw.analysis,pages:saved.raw.pages,reportId:35,revision:1,auditId:794});
 const context=JSON.parse(p.markdown.split('## Selected business context')[1].match(/```json\n([\s\S]*?)\n```/)![1]);
 assert.ok(Buffer.byteLength(p.markdown)<Buffer.byteLength(saved.savedPrompts.markdown)/4);
 assert.equal(context.strategicResearch.ecosystemResearch,undefined);assert.ok(context.strategicResearch.fullResearchReference);
 assert.equal(context.strategicResearch.dispatchCoverage[0].error,undefined);assert.match(context.strategicResearch.dispatchCoverage[0].diagnosticsReference,/provider.failure.866/);
 assert.ok(context.business.physicalLocations.every((c:any)=>!JSON.stringify(c).includes('Round Rock')));
 assert.ok(context.business.serviceCoverage.some((c:any)=>/Round Rock/.test(c.value)));
 const sources=new Map(context.evidenceSources.map((e:any)=>[e.sourceId,e]));
 const section=p.markdown.split('## Business-specific implementation instructions')[1];
 const references=[...section.matchAll(/assessment:35:evidence:\d+/g)].map(m=>m[0]);assert.ok(references.length>0);
 for(const id of references){const e:any=sources.get(id);assert.ok(e?.url&&e.excerpt);assert.ok(p.testingMarkdown.includes(id));}
 assert.match(p.markdown,/\$750/);assert.match(p.testingMarkdown,/Independent regression matrix/);
 assert.equal(JSON.stringify(saved.report.snapshot),original);
});

test('a blocked first ecosystem question retains its failure and reservation while other questions finish and cache independently',async()=>{
 process.env.OPENAI_API_KEY='fixture-never-live';const id='driftwood-35-block';operation(id);
 try{await withResearchDiagnostics(id,async()=>{
   const q=ecosystemSearchQuote(raw,403);let calls=0;
   const response=await dispatchEcosystemSearch(raw,403,{approved:true,token:q.token},'openai',async()=>{
     calls++;if(calls===1)throw providerFailure(400,'invalid_response',saved.failure.providerError,'External ecosystem research');return result;
   });
   assert.equal(calls,q.requests.length);assert.ok(calls>=2);
   assert.equal(response.coverage[0].status,'failed');assert.equal(response.coverage[0].category,'provider_blocked');
   assert.ok(response.coverage.slice(1).every(c=>c.status==='ecosystem_complete'));
   const failureId=response.coverage[0].runId,committed=researchCommitted(id);assert.ok(committed>0);
   const again=ecosystemSearchQuote(raw,403);assert.equal(again.allowed,true);assert.equal(again.estimate,0);
   await dispatchEcosystemSearch(raw,403,{approved:true,token:again.token},'openai',async()=>{throw Error('Cached/blocked searches must not dispatch');});
   assert.equal(researchCommitted(id),committed);
   assert.equal(savedEcosystemDiscovery(raw,403,id).coverage[0].category,'provider_blocked');
   assert.throws(()=>ecosystemSearchQuote(raw,403,'openai',[failureId]),/cannot be replaced/);
 });}finally{delete process.env.OPENAI_API_KEY;}
});

test('recoverable HTTP failure gets one budgeted replacement, with immutable failed rows and no retry loop',async()=>{
 process.env.OPENAI_API_KEY='fixture-never-live';
 try{for(const success of [true,false]){
   const id='driftwood-35-retry-'+success;operation(id);
   await withResearchDiagnostics(id,async()=>{
     const q=ecosystemSearchQuote(raw,403);let calls=0;
     const r=await dispatchEcosystemSearch(raw,403,{approved:true,token:q.token},'openai',async()=>{calls++;if(!success||calls===1)throw transient();return result;});
     assert.equal(calls,success?q.requests.length+1:q.requests.length*2);
     assert.equal(r.coverage.filter(c=>c.status==='failed').length,success?1:q.requests.length*2);
     assert.equal(one('SELECT status FROM provider_responses WHERE id=?',r.coverage[0].runId)?.status,'failed');
     assert.equal(rows('SELECT * FROM research_request_budgets WHERE operation_id=?',id).length,calls);
     assert.ok(researchCommitted(id)<=2);
   });
 }}finally{delete process.env.OPENAI_API_KEY;}
});

test('budget exhaustion, uncertain completion and long Retry-After retain truthful per-question coverage without paid recovery',async()=>{
 process.env.OPENAI_API_KEY='fixture-never-live';
 try{for(const category of ['budget','timeout','wait','policy','refusal']){
   const id='driftwood-35-no-retry-'+category;operation(id);
   await withResearchDiagnostics(id,async()=>{
     let q=ecosystemSearchQuote(raw,403);
     if(category==='budget'){operation(id,q.requests[0].reservation+0.000001);q=ecosystemSearchQuote(raw,403);assert.equal(q.allowed,true);}
     let calls=0;
     const r=await dispatchEcosystemSearch(raw,403,{approved:true,token:q.token},'openai',async()=>{
       calls++;if(category==='timeout')throw new ProviderError('provider_timeout','Fixture uncertain completion',{apiSucceeded:false,completionUncertain:true});
       if(category==='policy')throw new ProviderError('policy_rejection','Fixture explicit refusal',{apiSucceeded:false});
       if(category==='refusal')return {...result,complete:false,refused:true,rawOutput:'{"fixture":"explicit refusal"}'};
       throw transient(503,category==='wait'?60:0);
     });
     assert.equal(calls,category==='budget'?1:q.requests.length);
     assert.ok(r.coverage.every(c=>c.status!=='ecosystem_complete'));
     assert.ok(r.candidates.length===0);
     if(category==='refusal')assert.ok(r.coverage.every(c=>c.category==='policy_rejection'));
     if(category==='budget'){assert.ok(r.coverage.some(c=>c.status==='not_dispatched'&&/budget/i.test(c.error)));assert.ok(researchCommitted(id)<=q.requests[0].reservation+0.000001);}
   });
 }}finally{delete process.env.OPENAI_API_KEY;}
});

test('official outbound evidence survives extraction without crawling publishers and manufacturer aliases need identity corroboration',()=>{
 const url='https://www.gaf.com/en-us/roofing-contractors/residential/usa/tx/manchaca/driftwood-builders-1004227';
 const p=inspectPage(raw.url,{status:200,headers:{},body:''},`<p>Driftwood Builders Roofing</p><a href="${url}">GAF credential</a>`,false);
 assert.ok(p.externalLinks.includes(url));assert.ok(!p.links.includes(url));
 assert.ok(ecosystemPlan({...raw,pages:[p]}).sourcePool.some(s=>s.url===url));
 assert.equal(sourceRelevance(raw,{url}).eligible,true);
 const source={pages:[{url,status:200,text:'Driftwood Builders\nGAF Master Elite® - Certification\n(512) 894-0129',links:[raw.url]}]};
 assert.equal(inspectEcosystemSource(raw,{url},source,'2026-12-30').identity,'matched');
 assert.equal(inspectEcosystemSource(raw,{url},{pages:[{...source.pages[0],text:'Driftwood Builders',links:[]}]},'2026-12-30').identity,'unresolved');
 const inspected={...inspectEcosystemSource(raw,{url},source,'2026-12-30'),recordRole:'original issuer'};
 const target={...raw.pages[0],url:raw.url+'roof-replacement-new-roof-installation-in-austin-tx/',externalLinks:[],links:[],text:'Driftwood Builders Roofing provides roof replacement in Austin. GAF Master Elite® contractor.'};
 const context={...raw,pages:[...raw.pages,target],ecosystemResearch:{sourceHash:manifest.sha256,expiresAt:new Date(Date.now()+86400000).toISOString(),sources:[inspected]}};
 const opportunities=corroborationLinks(context);assert.equal(opportunities.length,1);
 assert.match(opportunities[0].work,/visible descriptive link/);assert.match(opportunities[0].why,/unproven/);
 assert.ok(opportunities[0].evidence.some((e:any)=>e.url===url));
 assert.equal(recommendationRejection(opportunities[0],context),'');
 assert.match(recommendationRejection(opportunities[0],{...context,ecosystemResearch:{...context.ecosystemResearch,expiresAt:'2020-01-01'}}),/Supporting passage/);
 assert.equal(corroborationLinks({...context,pages:[{...target,externalLinks:[url]}]}).length,0);
 assert.equal(corroborationLinks({...context,ecosystemResearch:{sources:[{...inspected,identity:'unresolved'}]}}).length,0);
});
