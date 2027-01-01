import fs from 'node:fs';
import Database from 'better-sqlite3';
import {parseAnalysis} from '../server/src/aiResponse.js';
import {semanticDiscovery} from '../server/src/semanticResearch.js';
import {prioritizeSources,inspectEcosystemSource} from '../server/src/ecosystemResearch.js';
import {competitiveFindingRejection,competitiveOptimizations} from '../server/src/competitiveOptimization.js';
import {inspectSourceDocument} from '../server/src/sourceDocument.js';
import {pinnedDocumentRequest} from '../server/src/crawlNetwork.js';
import {buildIdentity} from '../server/src/runtimeDiagnostics.js';
import {actionableIntelligence} from '../server/src/actionableIntelligence.js';
import {generateImplementationPrompt} from '../server/src/implementationPrompt.js';

const operation='d17627d4-28f8-44b7-b0c1-97788f1dc21d',folder='output/landscaping-review';
const db=new Database('data/aeo.db',{readonly:true});fs.mkdirSync(folder,{recursive:true});
const get=(key:string)=>JSON.parse((db.prepare('SELECT value FROM settings WHERE key=?').get(key) as any)?.value??'{}');
const e=get('ecosystem.operationEvidence.'+operation+'.447');
const raw:any={...JSON.parse((db.prepare('SELECT findings FROM audits WHERE id=1325').get() as any).findings),pages:e.officialPages,industry:'Commercial landscaping',researchLocation:'Austin, Texas'};
const runs:any[]=db.prepare("SELECT r.id,r.configuration,s.status,s.answer,s.error FROM market_runs r JOIN research_request_budgets b ON b.run_id=r.id JOIN provider_responses s ON s.id=r.id WHERE b.operation_id=? AND r.channel='Ecosystem' ORDER BY r.id").all(operation);
const trace=runs.map(r=>{let parsed:any,parseError;try{parsed=parseAnalysis(r.answer)}catch{parseError='unreadable';}return {runId:r.id,status:r.status,kind:JSON.parse(r.configuration).kind,findings:parsed?.findings?.length,parseError,error:r.error,validation:get('ecosystem.search.'+r.id).semanticValidation};});
fs.writeFileSync(folder+'/response-trace.json',JSON.stringify(trace,null,2));
const proposal=(parseAnalysis(runs.find(r=>r.id===1372).answer) as any).findings[0];
const candidates:any[]=[];let pending:any[]=[];
for(const r of runs.filter(r=>JSON.parse(r.configuration).businessId===447)){
 const saved=get('ecosystem.search.'+r.id),urls=[...saved.sources??[],...saved.citations??[]];
 const semantic=semanticDiscovery(raw,r.answer,urls);pending.push(...semantic.pendingFindings);
 for(const s of semantic.sources){const old=candidates.find(c=>c.url===s.url);if(old)Object.assign(old,s);else candidates.push({...s,key:s.url,responseId:r.id});}
}
const context={...raw,ecosystemResearch:{pendingFindings:pending}},selected=prioritizeSources(context,candidates);
const documents=selected.filter(c=>proposal.evidence.some((p:any)=>p.url===c.url)&&/\.pdf#/i.test(c.url));
let sources:any[]=[];
for(const [i,c] of documents.entries()){
 const file=folder+'/document-'+i+'.json';
 let result:any;
 if(fs.existsSync(file)&&!process.argv.includes('--refresh-documents'))result=JSON.parse(fs.readFileSync(file,'utf8'));
 else if(process.argv.includes('--inspect')){
  try{result=await inspectSourceDocument(c.url,async(url,timeout)=>{const r=await pinnedDocumentRequest(url,timeout);if(r.bytes&&/^application\/pdf/.test(String(r.headers['content-type'])))fs.writeFileSync(folder+'/document-'+i+'.pdf',r.bytes);return r;});}
  catch(error){result={pages:[],error:String(error)};}
  fs.writeFileSync(file,JSON.stringify(result,null,2));
 }else result={pages:[],error:'Not inspected; rerun with --inspect for bounded original-source fetch only'};
 sources.push({...inspectEcosystemSource(raw,c,result,new Date().toISOString()),error:result.error});
}
const verified={...raw,ecosystemResearch:{sources,expiresAt:new Date(Date.now()+86400000).toISOString(),findings:[proposal]}};
const plan=actionableIntelligence(verified,{},[]);
const report:any=db.prepare('SELECT * FROM reports WHERE id=42').get(),assessment=JSON.parse(report.snapshot);
const savedPrompt:any=db.prepare('SELECT configuration FROM implementation_prompts WHERE report_id=42 ORDER BY id DESC LIMIT 1').get();
const configuration=JSON.parse(savedPrompt.configuration);
const prompt=generateImplementationPrompt({assessment,analysis:JSON.parse((db.prepare('SELECT findings FROM audits WHERE id=?').get(report.audit_id) as any).findings).analysis,reportId:42,revision:report.revision,auditId:report.audit_id,configuration});
fs.writeFileSync(folder+'/assessment-42-implementation.md',prompt.markdown);
fs.writeFileSync(folder+'/assessment-42-independent-testing.md',prompt.testingMarkdown);
let runningBuild:any;
if(process.argv.includes('--check-runtime')){try{const response=await fetch('http://127.0.0.1:3001/api/diagnostics/runtime',{signal:AbortSignal.timeout(3000)});if(response.ok)runningBuild=await response.json();}catch{runningBuild={unavailable:true};}}
const runtimeMatchesReplay=!!runningBuild?.sourceFingerprint&&runningBuild.sourceFingerprint===buildIdentity().sourceFingerprint;
const review={operation,runningBuild,liveReadiness:{runtimeMatchesReplay,contentDevelopment:configuration.contentDevelopment,nextAction:runtimeMatchesReplay?'Runtime fingerprint matches this replay. Content Development remains disabled; preserve this setting unless explicitly configured and approved. No paid live test was run.':'Restart API and verify its source fingerprint against replayBuild before a paid live test. Content Development remains disabled; public asset production needs explicit configuration and actual approval.'},assessment:{id:42,business:assessment.business,revision:report.revision,configuration},historicalBuild:db.prepare('SELECT * FROM research_runtime_build WHERE operation_id=?').get(operation),replayBuild:buildIdentity(),responses:{total:trace.length,empty:trace.filter(r=>r.findings===0).length,nonempty:trace.filter(r=>r.findings!>0).length,unreadable:trace.filter(r=>r.parseError).length},proposal,historicalRejection:competitiveFindingRejection({...raw,ecosystemResearch:e},proposal),selected,sources,currentRejection:competitiveFindingRejection(verified,proposal),admitted:competitiveOptimizations(verified),implementation:{selected:plan.initialProject?.oneDayScope?.recommended,deferred:plan.initialProject?.oneDayScope?.deferred,rejected:plan.rejectedRecommendations},limits:'Replay only; no provider requests, DB writes, publication, or external contacts. Saved response remains unchanged.'};
fs.writeFileSync(folder+'/review.json',JSON.stringify(review,null,2));
console.log(JSON.stringify({responses:review.responses,documents:documents.map(c=>c.url),sources:sources.map(s=>({url:s.url,identity:s.identity,status:s.status,error:s.error})),historicalRejection:review.historicalRejection,currentRejection:review.currentRejection,admitted:review.admitted.length,contentDevelopment:configuration.contentDevelopment},null,2));
db.close();
