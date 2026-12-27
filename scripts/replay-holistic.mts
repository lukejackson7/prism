// Offline comparison: read-only production connection, isolated backup for all
// application-derived caches, immutable source evidence and no paid requests.
import Database from 'better-sqlite3';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {once} from 'node:events';
const directory='output/holistic';mkdirSync(directory,{recursive:true});mkdirSync('tmp/holistic',{recursive:true});
const fixturePaths=['server/src/fixtures/integrity-replay.json.gz','server/src/fixtures/royalty-assessment-28.json.gz'];
const fixtureHashes=()=>Object.fromEntries(fixturePaths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')]));
const originalFixtures=fixtureHashes();
const source=new Database('data/aeo.db',{readonly:true});
const protectedTables=['audits','reports','provider_responses','provider_usage','settings'];
const fingerprints=()=>Object.fromEntries(protectedTables.map(t=>[t,createHash('sha256').update(JSON.stringify(source.prepare('SELECT * FROM '+t+' ORDER BY rowid').all())).digest('hex')]));
const before=fingerprints();
const operations=(source.prepare("SELECT value FROM settings WHERE key LIKE 'research.operation.%'").all() as any[]).map(r=>JSON.parse(r.value));
const pool=operations.filter(o=>/pool/i.test(o.industry)&&/Austin/i.test(o.location)).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))[0];
assert.ok(pool,'Saved Austin pool operation required');
const savedExport=process.argv.includes('--saved-export');
if(!savedExport)await source.backup('tmp/holistic/replay.db');
process.env.DATABASE_PATH=savedExport?':memory:':'tmp/holistic/replay.db';process.env.NODE_ENV='test';
for(const key of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(key))delete process.env[key];
const transport=globalThis.fetch;let externalRequests=0;
globalThis.fetch=async(input,init)=>{if(String(input).startsWith('http://127.0.0.1:'))return transport(input,init);externalRequests++;throw Error('Offline replay blocks external requests');};
// Compare with the previous synthesis against identical raw evidence. Shared
// safety gates are unchanged; source code is obtained from the starting commit.
const baselineCommit='1e6b2a5a47ce2723d77693acdefa0b6638de4e0e';
const rewrite=(s:string)=>s.replaceAll("'./","'../server/src/").replaceAll("'../../src/","'../src/");
const baselineModule=(name:string)=>rewrite(execFileSync('git',['show',baselineCommit+':server/src/'+name+'.ts'],{encoding:'utf8'}))
 .replaceAll("'../server/src/recommendationQuality.js'","'./holistic-before-quality.js'")
 .replaceAll("'../server/src/assessmentAccuracy.js'","'./holistic-before-assessment.js'");
const old=baselineModule('actionableIntelligence');
writeFileSync('tmp/holistic-before-quality.ts',baselineModule('recommendationQuality'));
writeFileSync('tmp/holistic-before-assessment.ts',baselineModule('assessmentAccuracy'));
writeFileSync('tmp/holistic-before-prompt.ts',baselineModule('implementationPrompt'));
writeFileSync('tmp/holistic-before.ts',old);
const {actionableIntelligence:previous}=await import('../tmp/holistic-before.js');
const {actionableIntelligence:revised}=await import('../server/src/actionableIntelligence.js');
const {generateImplementationPrompt}=await import('../server/src/implementationPrompt.js');
const {generateImplementationPrompt:previousPrompt}=await import('../tmp/holistic-before-prompt.js');
const {validatedAssessment}=await import('../server/src/assessmentAccuracy.js');
const {reportHtml}=await import('../server/src/commercialReport.js');
const {createApp}=await import('../server/src/app.js');
const {db}=await import('../server/src/db.js');
const server=createApp(async()=>{throw Error('No crawling');},async()=>{throw Error('No discovery');}).listen(0,'127.0.0.1');await once(server,'listening');
try{
 const address=server.address() as any;
 let full:any;
 if(savedExport)full=JSON.parse(readFileSync(directory+'/pool-export.json','utf8'));
 else {const response=await fetch(`http://127.0.0.1:${address.port}/api/research/${pool.id}/export`);assert.equal(response.status,200);full=await response.json();writeFileSync(directory+'/pool-export.json',JSON.stringify(full,null,2));}
 assert.equal(full.researchId,pool.id,'Comparison must use the latest saved Austin pool operation');
 const integrity=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/integrity-replay.json.gz')).toString());
 const royalty=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/royalty-assessment-28.json.gz')).toString());
 const cases:any[]=[];
 for(const b of full.businesses.filter((b:any)=>/AquaTech|Hyatt|Sullivan|Ph\.D\./i.test(b.business_name))){
   const audit=full.sources.find((s:any)=>s.id===b.auditId);
   const raw={...audit.findings,pages:audit.pages??audit.findings.pages,url:b.website,industry:b.industry,verification:b.verification};
   // Export projection may omit observation bodies; reuse the same saved
   // campaign through the copied application database when needed.
   cases.push({name:b.business_name,raw,visibility:b.visibility,assessment:b.reports?.at(-1)?.snapshot,existing:b.savedOptimizationPlan?.opportunities??b.optimizationPlan?.opportunities??[],auditId:b.auditId});
 }
 for(const b of integrity.businesses.filter((b:any)=>/Air|Clima|Heating/i.test(b.business_name))){
   const responses=integrity.responses.filter((r:any)=>r.id>=681);
   const {classifyAnswer}=await import('../server/src/answerClassification.js');
   const visibility={observations:responses.map((r:any)=>({...r,...classifyAnswer(r.answer,[b.business_name],new URL(b.website).hostname.replace(/^www\./,''),[],r.query)})),observedCompetitors:[],count:responses.length};
   cases.push({name:b.business_name,raw:{...b.raw,url:b.website,industry:b.industry},visibility,assessment:b.assessment,auditId:b.auditId});
 }
 cases.push({name:royalty.assessment.business,raw:{url:royalty.assessment.website,industry:royalty.assessment.industry,pages:royalty.pages,analysis:royalty.analysis,verification:royalty.assessment.verification},visibility:{observations:royalty.assessment.samples.map((s:any)=>({...s,id:s.responseId,query:s.prompt})),count:royalty.assessment.samples.length},assessment:royalty.assessment,auditId:royalty.auditId});
 const results=[];
 for(const c of cases){
   const original=JSON.stringify(c.raw),vOriginal=JSON.stringify(c.visibility);
   const existing=structuredClone((c.existing??c.assessment?.optimizationPlan?.opportunities??[]).filter((o:any)=>!o.comparativeFeature&&!o.id?.startsWith('proactive:')));
   const beforeItems=structuredClone(existing),afterItems=structuredClone(existing);
   const start=performance.now();const prior=previous(c.raw,c.visibility,beforeItems);const midpoint=performance.now();const after=revised(c.raw,c.visibility,afterItems);const end=performance.now();
   const samples=(c.visibility.observations??[]).map((o:any)=>({...o,responseId:o.id,prompt:o.query,urls:o.citations??[],date:o.observedAt??'Saved date unavailable'}));
   const assessment={business:c.name,website:c.raw.url,date:full.exportedAt,title:'AI search visibility assessment',summary:'Saved evidence assessment',plan:'',pages:c.raw.pages?.length??0,technical:c.raw.score??null,auditDate:c.assessment?.auditDate??'',visibility:c.visibility.recommendationRate??null,count:samples.length,samples,findings:[],limitations:[],delivered:[],competitors:[],industry:c.raw.industry,services:c.raw.analysis?.services?.map((s:any)=>s.value)??[],verification:c.raw.verification??c.assessment?.verification,optimizationPlan:{opportunities:afterItems,businessOpportunities:after.confirmedImplementationOpportunities,...after}};
   const base={...assessment,optimizationPlan:{opportunities:beforeItems,businessOpportunities:prior.confirmedImplementationOpportunities,...prior}};
   const prompt=(a:any)=>generateImplementationPrompt({assessment:a,analysis:c.raw.analysis,pages:c.raw.pages,reportId:1,revision:1,auditId:c.auditId});
   // Some exports have a compact non-report assessment. Use a real saved report
   // shape from the cross-industry fixture while retaining this case's evidence.
   const reportBase={...royalty.assessment,samples:[],findings:[],...assessment};
   const reportBefore={...reportBase,...base};
   const p=prompt(reportBase),bp=previousPrompt({assessment:reportBefore,analysis:c.raw.analysis,pages:c.raw.pages,reportId:1,revision:1,auditId:c.auditId});
   const summarize=(x:any,items:any[],p:any)=>({decision:x.prospectAssessment.decision,opportunities:items.map(o=>({category:o.optimizationCategory??'existing',problem:o.problem,work:o.work,pages:o.urls,evidence:o.evidence,measurement:o.measurement})),scope:x.initialProject.oneDayScope,promptMode:p.mode,promptTasks:p.tasks?.length??null});
   const slug=c.name.toLowerCase().replace(/[^a-z0-9]+/g,'-');
   const replayNotice='> Offline replay artifact. Assessment #1 and revision 1 are synthetic comparison identifiers, not a saved historical report. Audit and provider-response identifiers and source URLs refer to the saved evidence.\n\n';
   writeFileSync(`${directory}/${slug}-before.md`,replayNotice+bp.markdown);writeFileSync(`${directory}/${slug}-after.md`,replayNotice+p.markdown);
   writeFileSync(`${directory}/${slug}.html`,reportHtml({...validatedAssessment(reportBase,c.raw.pages),format:'executive'}));
   results.push({name:c.name,auditId:c.auditId,localSynthesisMilliseconds:{before:midpoint-start,after:end-midpoint},before:summarize(prior,beforeItems,bp),after:summarize(after,afterItems,p),coverage:after.holisticStrategy.coverage,diagnosis:after.holisticStrategy.diagnosis,ownerQuestions:after.holisticStrategy.ownerQuestions});
   assert.equal(JSON.stringify(c.raw),original);assert.equal(JSON.stringify(c.visibility),vOriginal);
 }
 assert.equal(results.filter(r=>/AquaTech|Hyatt|Sullivan|Ph\.D\./i.test(r.name)).length,4);
 assert.deepEqual(fingerprints(),before);assert.deepEqual(fixtureHashes(),originalFixtures);assert.equal(externalRequests,0);
 const summary={baselineCommit,poolResearchId:pool.id,sourceCreatedAt:pool.createdAt,externalRequests,additionalProviderCost:0,sourceUnchanged:true,sourceFingerprints:before,fixtureFingerprints:originalFixtures,results};
 writeFileSync(directory+'/comparison.json',JSON.stringify(summary,null,2));
 writeFileSync(directory+'/comparison.md',`# Saved-business comparison\n\nBaseline: ${baselineCommit}. Latest saved Austin pool operation: ${pool.id}. No external requests or provider cost. Source audits, reports, answers, usage, settings and fixture hashes remain unchanged.\n\n| Business | Previous decision | Revised decision | Previous/revised initial tasks | Revised hours | Previous/revised prompt | Owner questions |\n|---|---|---|---|---|---|---|\n`+
  results.map(r=>`| ${r.name} | ${r.before.decision} | ${r.after.decision} | ${r.before.scope.recommended.length} / ${r.after.scope.recommended.length} | ${r.after.scope.estimatedHours} | ${r.before.promptMode} / ${r.after.promptMode} | ${r.ownerQuestions.length} |`).join('\n')+
  '\n\nEvery revised case includes five research coverage dimensions, observed visibility outcomes, supported interpretations, hypotheses and missing-information disclosures. Decisions and hour estimates are conditional; they do not establish access, owner approval or visibility improvement. Rejected and cosmetic observations do not count as paid scope.\n\nSee comparison.json for exact evidence, diagnoses, interventions, scopes, owner questions and local synthesis timings. Each business also has before/after implementation Markdown and a revised executive report HTML in this directory. Timings are single sequential local runs with shared caches, not independent cold-start benchmarks.\n');
 console.log(JSON.stringify({poolResearchId:pool.id,externalRequests,results:results.map(r=>({name:r.name,before:r.before.decision,after:r.after.decision,beforeTasks:r.before.opportunities.length,afterTasks:r.after.opportunities.length,ownerQuestions:r.ownerQuestions.length}))},null,2));
}finally{server.close();server.closeAllConnections();db.close();source.close();globalThis.fetch=transport;}
