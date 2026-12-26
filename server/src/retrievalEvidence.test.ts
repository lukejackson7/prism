import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {retrievalTrace,discoveryDiagnosis,diagnosisHtml,diagnosisLines} from './retrievalEvidence.js';
import {validatedAssessment} from './assessmentAccuracy.js';
import {reportPriorities} from './clientReports.js';
import {optimizationPlan} from './optimization.js';
import {reportHtml} from './commercialReport.js';
import {generateImplementationPrompt,promptText} from './implementationPrompt.js';
import {evidence,initIntelligence} from './intelligenceStore.js';
import {db} from './db.js';
import {requestSearch} from './intelligenceProviders.js';

const target='https://target.example/service',other='https://other.example/';
const native={status:'completed',output:[{type:'web_search_call',status:'completed',action:{type:'search',queries:['service in Austin'],sources:[{url:target,title:'Service in Austin'},{url:other}]}},{type:'message',content:[{type:'output_text',text:'Use Other',annotations:[{type:'url_citation',url:other,start_index:0,end_index:9}]}]}]};
const observation={id:12,provider:'API / openai',query:'Who should I hire?',recommended:0,reviewRequired:false,recommendationEligible:true,citations:[other],retrieval:retrievalTrace('openai',native)};
test('OpenAI visibility requests expose sources within the existing single tool-call limit',async t=>{
 const previous=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='fixture-only';
 t.after(()=>{if(previous===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=previous;});
 t.mock.method(globalThis,'fetch',async(_u:unknown,init?:RequestInit)=>{
   const body=JSON.parse(String(init?.body));assert.deepEqual(body.include,['web_search_call.action.sources']);assert.equal(body.max_tool_calls,1);assert.equal(body.tool_choice,'required');
   return Response.json(native);
 });
 const result=await requestSearch('openai','fixture','Who should I hire?',500);
 assert.equal(result.searches,1);assert.deepEqual(retrievalTrace('openai',result.rawOutput).queries,['service in Austin']);
});
test('source exposure, missing citations, uncertain outcomes and legacy evidence stay distinct',()=>{
 const raw={url:target,pages:[{url:target,text:'Service in Austin'}]};
 const d=discoveryDiagnosis(raw,{observations:[observation],observedCompetitors:[{responseId:12,name:'Other',url:other}]});
 assert.equal(d.observations[0].status,'Target source observed');
 assert.match(d.observations[0].observed.join(' '),/not recommended/);
 assert.equal(d.observations[0].sampledPagesAbsentFromCitations.length,1);
 assert.match(d.observations[0].competitors[0].evidenceStrength,/Unknown/);
 assert.match(diagnosisLines(d).join(' '),/Inferred.*unverified/);
 for(const retrieval of [undefined,retrievalTrace('openai',{output:[]}),retrievalTrace('openai','invalid')]){
   const x=discoveryDiagnosis(raw,{observations:[{...observation,retrieval}]}).observations[0];
   assert.equal(x.status,'Retrieval unknown');assert.match(x.hypotheses[0],/cannot distinguish/);
 }
 const cited=discoveryDiagnosis(raw,{observations:[{...observation,citations:[target],reviewRequired:true}]}).observations[0];
 assert.equal(cited.status,'Target cited');assert.equal(cited.hypotheses.length,0);
 assert.equal(cited.citations[0].support,'Not assessed');
 const malicious=retrievalTrace('openai',{output:[{type:'web_search_call',action:{sources:[{url:'https://user:secret@target.example'},{url:'javascript:alert(1)'}]}}]});
 assert.equal(malicious.sources.length,0);
});
test('Claude result lists, Gemini grounding and query/citation mappings remain provider-specific',()=>{
 const c=retrievalTrace('claude',{content:[{type:'server_tool_use',name:'web_search',input:{query:'Austin service'}},{type:'web_search_tool_result',content:[{type:'web_search_result',url:target,title:'Service'}]},{type:'text',text:'Call Target',citations:[{url:target,cited_text:'Serving Austin'}]}]});
 assert.deepEqual(c.queries,['Austin service']);assert.equal(c.sources[0].kind,'returned search result');assert.equal(c.citations[0].sourceExcerpt,'Serving Austin');
 const g=retrievalTrace('gemini',{candidates:[{groundingMetadata:{webSearchQueries:['service Austin'],groundingChunks:[{web:{uri:target,title:'Target'}}],groundingSupports:[{segment:{text:'Call Target'},groundingChunkIndices:[0]}]}}]});
 assert.equal(g.citations[0].claim,'Call Target');assert.equal(g.sources[0].kind,'grounding chunk');
 const quoted=discoveryDiagnosis({url:target,pages:[{url:target,text:'Serving Austin'}]},{observations:[{...observation,retrieval:c}]}).observations[0];
 assert.equal(quoted.citations.find(x=>x.url===target)?.support,'Not assessed');
 assert.match(quoted.citations.find(x=>x.url===target)?.mappings[0].quoteScreen??'',/quote located/);
 assert.match(retrievalTrace('claude',{content:[{type:'web_search_tool_result',content:{error_code:'overloaded'}}]}).availability,/not exposed/);
 const redirect=discoveryDiagnosis({url:target},{observations:[{...observation,retrieval:retrievalTrace('gemini',{candidates:[{groundingMetadata:{groundingChunks:[{web:{uri:'https://vertexaisearch.cloud.google.com/grounding-api-redirect/a'}}]}}]})}]}).observations[0];
 assert.equal(redirect.status,'Retrieval unknown');assert.match(redirect.sources[0].relationship,/unresolved/);
});
test('stored native evidence reaches the local observation projection without returning raw payloads',()=>{
 initIntelligence();
 const market=Number(db.prepare("INSERT INTO markets(name,industry,location) VALUES('Retrieval fixture','Service','Austin')").run().lastInsertRowid);
 const prompt=Number(db.prepare('INSERT INTO market_prompts(market_id) VALUES(?)').run(market).lastInsertRowid);
 const version=Number(db.prepare("INSERT INTO prompt_versions(prompt_id,query,service,location,intent) VALUES(?,'Who should I hire?','Service','Austin','selection')").run(prompt).lastInsertRowid);
 const id=Number(db.prepare("INSERT INTO market_runs(market_id,version_id,provider,channel,requested_model,requested_at) VALUES(?,?,'openai','API','fixture','2026-12-22')").run(market,version).lastInsertRowid);
 db.prepare("INSERT INTO provider_responses(id,model,status,answer,searches,native_response) VALUES(?,'fixture','confirmed','Use Other',1,?)").run(id,JSON.stringify(native));
 const projected=evidence(market)[0];
 assert.deepEqual(projected.retrieval.queries,['service in Austin']);assert.equal(projected.retrieval.sources[0].url,target);
 assert.equal(projected.native_response,undefined);
 assert.equal(db.prepare('SELECT native_response FROM provider_responses WHERE id=?').pluck().get(id),JSON.stringify(native));
});
test('saved full exports replay without network, retain exact hashes and quantify diagnostic missingness',t=>{
 t.mock.method(globalThis,'fetch',async()=>{throw Error('No external requests allowed');});
 const base=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/report-refinement.json.gz')).toString())[0].assessment;
 const summary:any[]=[];
 for(const name of ['latest','roofing','plumbing','pest','hvac','electrician']){
   const bytes=gunzipSync(readFileSync(`server/src/fixtures/${name}-full-research.json.gz`));
   const full=JSON.parse(bytes.toString()),manifest=JSON.parse(readFileSync(`server/src/fixtures/${name}-full-research.manifest.json`,'utf8'));
   assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);
   let observations=0,withSources=0,unknown=0,queries=0,exposedNotRecommended=0,websiteDeficiencies=0;
   for(const b of full.businesses){
     const s=full.sources.find((s:any)=>s.id===b.auditId);
     const obs=(b.classifications??b.visibility?.observations??[]).map((o:any)=>{
       const r=full.requests.find((r:any)=>r.id===o.id);
       return {...o,retrieval:retrievalTrace(r?.provider??'',r?.nativeResponse),citations:o.citations??r?.citations?.map((c:any)=>c.url)??[]};
     });
     const d=discoveryDiagnosis({...s?.findings,url:b.website,pages:s?.pages??[]},{observations:obs});
     if(obs.length&&b.optimizationPlan?.initialProject){
       const assessment=validatedAssessment({...base,business:b.business_name,industry:b.industry,website:b.website,
         services:(b.analysis?.services??[]).map((v:any)=>v.value),samples:obs.map((o:any)=>({...o,prompt:o.query})),
         optimizationPlan:{...b.optimizationPlan,discoveryDiagnosis:d}});
       const scope=assessment.optimizationPlan!.initialProject!.oneDayScope;
       assert.deepEqual(reportPriorities(assessment).map(p=>p.work),scope.recommended.map((r:any)=>r.work));
       const pair=generateImplementationPrompt({assessment,analysis:b.analysis,reportId:1,revision:1,auditId:b.auditId});
       for(const text of [pair.markdown,pair.testingMarkdown]){
         const context=JSON.parse(text.split('## Selected business context')[1].split('```json')[1].split('```')[0]);
         assert.equal(context.measurements.samples.length,obs.length);
         assert.equal(context.discoveryEvidence.length,obs.length);
         for(const o of obs)assert.ok(context.discoveryEvidence.some((record:any)=>record.responseId===o.id));
         if(pair.mode==='investigation_only'){
           assert.equal(scope.recommended.length,0);assert.match(text,/No qualified implementation scope is selected/);
         }else{
           const workload=JSON.parse(text.split('## Consolidated implementation scope\n')[1].split('\nIndividual task estimates')[0]);
           assert.deepEqual(workload.recommended.map((r:any)=>r.work),scope.recommended.map((r:any)=>promptText(r.work)),b.business_name);
         }
       }
     }
     websiteDeficiencies+=d.websiteEvidence.length;
     for(const o of d.observations){observations++;withSources+=Number(o.sources.length>0);queries+=Number(o.queries.length>0);unknown+=Number(o.status==='Retrieval unknown');exposedNotRecommended+=Number(o.status==='Target source observed'&&o.observed.some(x=>x.startsWith('Target not recommended')));}
     assert.ok(d.observations.every(o=>o.citations.every(c=>c.support==='Not assessed')));
   }
   summary.push({fixture:name,businesses:full.businesses.length,observations,withSources,withQueries:queries,retrievalUnknown:unknown,exposedNotRecommended,websiteDeficiencies,sha256:manifest.sha256});
 }
 mkdirSync('tmp/discovery-validation',{recursive:true});writeFileSync('tmp/discovery-validation/replay.json',JSON.stringify(summary,null,2));
 assert.ok(summary.every(s=>s.observations>0));
});
test('existing saved findings and retrieval limits flow through assessment, all report formats and both prompts',t=>{
 t.mock.method(globalThis,'fetch',async()=>{throw Error('Offline only');});
 const saved=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/report-refinement.json.gz')).toString());
 for(const row of saved){
   const before=JSON.stringify(row),plan=optimizationPlan(row.raw,{...row.visibility,observations:[observation]});
   const withoutTrace=optimizationPlan(row.raw,{...row.visibility,observations:[{...observation,retrieval:undefined}]});
   assert.deepEqual(plan.businessOpportunities,withoutTrace.businessOpportunities,'A retrieval hypothesis cannot create implementation scope');
   assert.equal(plan.discoveryDiagnosis.observations.length,1);
   const assessment={...row.assessment,optimizationPlan:plan};
   for(const format of ['executive','proposal','monthly','comprehensive'] as const){
     const html=reportHtml({...assessment,format});assert.match(html,/Discovery and retrieval evidence/);assert.match(html,/not proof of non-retrieval/);
   }
   const pair=generateImplementationPrompt({assessment,analysis:row.raw.analysis,reportId:1,revision:1,auditId:1});
   for(const text of [pair.markdown,pair.testingMarkdown]){
     assert.match(text,/discoveryEvidence/);assert.match(text,/No observed citation is not proof of non-retrieval/);assert.match(text,/owner authorization/);assert.match(text,/\$750/);
   }
   assert.equal(JSON.stringify(row),before);
 }
});

test('source-heavy answers retain later questions and the client summary separates source exposure from citations',()=>{
 const base=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/report-refinement.json.gz')).toString())[0].assessment;
 const trace=observation.retrieval;
 const sources=[...Array.from({length:180},(_,i)=>({...trace.sources[1],url:other+'/'+i})),trace.sources[0]];
 const observations=Array.from({length:41},(_,i)=>({...observation,id:i+1,query:'Measured question '+(i+1),
   retrieval:i===0?{...trace,sources}:undefined,citations:i===40?[target]:[],recommended:i===40?1:0}));
 const d=discoveryDiagnosis({url:target},{observations});
 const html=diagnosisHtml(d);
 assert.match(html,/2 of 41 saved answers/);
 assert.match(html,/<td>41<\/td><td>1<\/td><td>1<\/td><td>39<\/td>/);
 assert.match(html,/1 recommended your business/);
 assert.ok(!html.includes(other));
 const assessment={...base,samples:observations.map(o=>({...o,responseId:o.id,prompt:o.query})),optimizationPlan:{opportunities:[],discoveryDiagnosis:d}};
 const pair=generateImplementationPrompt({assessment,reportId:1,revision:1,auditId:1});
 for(const text of [pair.markdown,pair.testingMarkdown]){
   const context=JSON.parse(text.split('## Selected business context')[1].split('```json')[1].split('```')[0]);
   const record=context.discoveryEvidence.find((r:any)=>r.responseId===41);
   assert.equal(record.status,'Target cited');assert.equal(record.sampleSourceId,'assessment:1:sample:41');
   const sample=context.measurements.samples.find((s:any)=>s.sourceId===record.sampleSourceId);
   assert.equal(context.measurements.questionSources.find((q:any)=>q.sourceId===sample.questionSourceId).question,'Measured question 41');
   assert.ok(record.citations.some((c:any)=>c.url===target));
   assert.ok(context.discoveryEvidence[0].sources.some((s:any)=>s.url===target),'Prioritize first-party sources within each bounded record');
   assert.ok(!text.includes(other+'/179'));
 }
});
