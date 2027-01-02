// Bounded research replay under the original operation authorization. Report,
// audit, prompt and ecosystem snapshots remain immutable; research charges are
// appended through the existing atomic request ledger. No client execution.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {db} from '../server/src/db.js';
import {ecosystemSearchQuote,dispatchEcosystemSearch} from '../server/src/ecosystemDispatch.js';
import {withResearchDiagnostics,initRuntimeDiagnostics} from '../server/src/runtimeDiagnostics.js';
import {researchCommitted} from '../server/src/researchBudget.js';
import {prioritizeSources,inspectEcosystemSource} from '../server/src/ecosystemResearch.js';
import {validatedCompetitiveFindings,competitiveFindingRejection} from '../server/src/competitiveOptimization.js';
import {commercialQualification} from '../server/src/recommendationQuality.js';
import {competitiveOptimizations} from '../server/src/competitiveOptimization.js';
import {auditSite} from '../server/src/audit.js';
import {inspectSourceDocument} from '../server/src/sourceDocument.js';
import {sourceEvidenceKey} from '../server/src/retrievalEvidence.js';
const saved=JSON.parse(gunzipSync(fs.readFileSync('server/src/fixtures/dallas-strategy-evidence.json.gz')).toString());
const op=saved.operation,folder=process.argv.includes('--concise')?'output/strategy-correction/dallas-refinement-concise':'output/strategy-correction/dallas-refinement';fs.mkdirSync(folder,{recursive:true});
const live=process.argv.includes('--live');
const current=JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.operation.'+op.id) as string||'null');
if(live&&(!current?.authorization||current.maxBudget!==op.maxBudget))throw Error('Original authorization is unavailable or changed');
initRuntimeDiagnostics();
const committedBefore=researchCommitted(op.id),outcomes:any[]=[];
async function refine(b:any){
 const file=`${folder}/${b.id}.json`;
 if(fs.existsSync(file)){outcomes.push(JSON.parse(fs.readFileSync(file,'utf8')));return;}
 const e=b.ecosystem??{},pages=[...b.raw.pages??[],...(e.officialPages??[]).filter((p:any)=>!(b.raw.pages??[]).some((q:any)=>p.url===q.url))];
 const sources=[...e.sources??[]];
 const competitors=(b.plan?.competitors??[]).slice(0,6).map((c:any)=>{
  const audit=c.url?db.prepare("SELECT findings FROM audits WHERE url=? AND status='complete' ORDER BY id DESC LIMIT 1").pluck().get(c.url):undefined;
  return {name:c.name,url:c.url,pages:audit?JSON.parse(audit as string).pages:[],limitation:'Saved comparator evidence only; eligibility and source meaning require review'};
 });
 const raw={...b.raw,industry:op.industry,researchLocation:op.location,pages,strategicContext:{observations:b.plan?.questions??[],competitors},ecosystemResearch:{...e,sources,reviewInspectedSources:true}};
 let research:any={findings:[],pendingFindings:[],candidates:[],coverage:[]};
 if(live)research=await withResearchDiagnostics(op.id,async()=>{
  const q=ecosystemSearchQuote(raw,b.id,'openai',[],['inspected source opportunities']);
  if(!q.allowed)return {...research,coverage:[{status:'not_dispatched',error:q.blockedReason}]};
  return dispatchEcosystemSearch(raw,b.id,{approved:true,token:q.token},'openai',undefined,[],['inspected source opportunities']);
 });
 const extraOfficial=pages.filter(p=>!(b.raw.pages??[]).some((q:any)=>p.url===q.url)).length;
 const remaining=Math.max(0,8-sources.length-extraOfficial),newSources:any[]=[];
 const candidates=prioritizeSources({...raw,ecosystemResearch:{...raw.ecosystemResearch,pendingFindings:research.pendingFindings}},research.candidates.filter((c:any)=>!sources.some((s:any)=>sourceEvidenceKey(s.url)===sourceEvidenceKey(c.url))&&!pages.some((p:any)=>sourceEvidenceKey(p.url)===sourceEvidenceKey(c.url))),remaining);
 if(live)for(const c of candidates){
  let inspected:any;
  try{inspected=/\.pdf(?:$|[?#])|#page=/.test(c.url)?await inspectSourceDocument(c.url):await auditSite(c.url,{maxPages:1,timeout:12000,delay:350});}
  catch(error){inspected={pages:[],error:String(error)};}
  const source={...inspectEcosystemSource(raw,c,inspected,new Date().toISOString()),provenance:'New bounded original inspection during strategy correction'};
  newSources.push(source);
  if(c.officialService)pages.push(...(inspected.pages??[]).filter((p:any)=>p.status===200&&!pages.some((q:any)=>q.url===p.url)));
  else sources.push(source);
 }
 const context={...raw,pages,ecosystemResearch:{...raw.ecosystemResearch,sources,officialPages:pages}};
 const proposals=[...research.findings,...research.pendingFindings];
 const findings=validatedCompetitiveFindings(context,proposals);
 const qualification=commercialQualification(competitiveOptimizations({...context,ecosystemResearch:{...context.ecosystemResearch,findings}}),true);
 const result={id:b.id,name:b.business_name,research,newSources,findings,qualification,
  sourceAttemptsBefore:e.sources?.length??0,extraOfficialAttempts:extraOfficial,sourceAttemptsAfter:(e.sources?.length??0)+extraOfficial+newSources.length,
  rejected:proposals.map(p=>({opportunity:p.opportunity,reason:competitiveFindingRejection(context,p)})).filter(p=>p.reason),
  limitation:'Research proposal only; no client implementation, report approval, external account action or measured visibility improvement.'};
 fs.writeFileSync(file,JSON.stringify(result,null,2));outcomes.push(result);
 console.log(JSON.stringify({business:b.business_name,admitted:findings.length,selected:qualification.workload.recommended.length,attempts:result.sourceAttemptsAfter}));
}
const selectedIds=process.argv.find(a=>a.startsWith('--businesses='))?.slice('--businesses='.length).split(',').map(Number);
const businesses=saved.businesses.filter((b:any)=>b.confirmed&&(!selectedIds||selectedIds.includes(b.id)));
// Existing reservations are atomic; cap concurrent calls at three and preserve
// failures/uncertain billing. No retry or provider substitution in this replay.
for(let i=0;i<businesses.length;i+=3)await Promise.all(businesses.slice(i,i+3).map(refine));
const result={operation:op.id,live,committedBefore,committedAfter:researchCommitted(op.id),authorized:op.maxBudget,
 businesses:outcomes.length,qualified:outcomes.filter(o=>o.qualification.suitable).length,selected:outcomes.reduce((s,o)=>s+o.qualification.workload.recommended.length,0),
 inspectedOriginals:outcomes.reduce((s,o)=>s+o.newSources.length,0),outcomes};
fs.writeFileSync(folder+'/summary.json',JSON.stringify(result,null,2));console.log(JSON.stringify({...result,outcomes:undefined},null,2));
