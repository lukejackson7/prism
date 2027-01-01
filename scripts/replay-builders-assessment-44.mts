import fs from 'node:fs';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {db} from '../server/src/db.js';
import {withResearchDiagnostics,buildIdentity} from '../server/src/runtimeDiagnostics.js';
import {researchCommitted} from '../server/src/researchBudget.js';
import {ecosystemSearchQuote,dispatchEcosystemSearch} from '../server/src/ecosystemDispatch.js';
import {inspectEcosystemSource,prioritizeSources,ecosystemPlan} from '../server/src/ecosystemResearch.js';
import {validatedCompetitiveFindings,competitiveFindingRejection} from '../server/src/competitiveOptimization.js';
import {optimizationPlan} from '../server/src/optimization.js';
import {generateImplementationPrompt} from '../server/src/implementationPrompt.js';
import {validatedAssessment} from '../server/src/assessmentAccuracy.js';
import {auditSite} from '../server/src/audit.js';
import {inspectSourceDocument} from '../server/src/sourceDocument.js';
import {sourceEvidenceKey} from '../server/src/retrievalEvidence.js';
import {distinctResearchQuestions} from '../server/src/researchQuestionIdentity.js';
import {semanticDiscovery} from '../server/src/semanticResearch.js';

type Row=Record<string,any>;
const folder='output/assessment-44-review';
const fixture='server/src/fixtures/builders-assessment-44.json.gz';
const bytes=fs.readFileSync(fixture),saved=JSON.parse(gunzipSync(bytes).toString());
const {operation:op}=saved,live=process.argv.includes('--live');
const archivePath='server/src/fixtures/builders-assessment-44-refinement.json.gz';
const archive=fs.existsSync(archivePath)?JSON.parse(gunzipSync(fs.readFileSync(archivePath)).toString()):{businesses:[]};
let checkoutModified:boolean|null=null;
try{checkoutModified=!!execFileSync('git',['status','--porcelain','--untracked-files=normal'],{encoding:'utf8',timeout:15000,windowsHide:true}).trim();}catch{}
// The runtime helper's one-second status probe can time out on a busy host.
// Unknown is not a clean checkout, and historical generation IDs stay separate.
const replayBuild={...buildIdentity(),modified:checkoutModified};
fs.mkdirSync(folder,{recursive:true});
const beforeCommitted=researchCommitted(op.id);
const current:any=db.prepare('SELECT value FROM settings WHERE key=?').get('research.operation.'+op.id);
if(live&&(!current||JSON.parse(current.value).maxBudget!==op.maxBudget||!JSON.parse(current.value).authorization))throw Error('Original operation authorization changed or unavailable');
const outcomes:Row[]=[];
for(const b of saved.businesses.filter((b:Row)=>b.confirmed)){
 const raw={...b.raw,url:b.website,industry:op.industry,researchLocation:op.location};
 const ecosystem={...b.ecosystem,findings:[],sources:(b.ecosystem?.sources??[]).map((s:Row)=>s.status==='inspected'?{...s,...inspectEcosystemSource(raw,s,{pages:s.passages.map((p:Row)=>({...p,status:200,text:p.excerpt}))},s.observedAt),provenance:'Retained original inspection; identity re-evaluated'}:s)};
 raw.ecosystemResearch=ecosystem;
 const refinement=process.argv.includes('--refine')&&[415,416,472].includes(b.id);
 const archived=archive.businesses.find((v:Row)=>v.id===b.id);
 const originalFile=folder+'/'+b.id+'-new-research.json';
 const previous:Row=refinement?(fs.existsSync(originalFile)?JSON.parse(fs.readFileSync(originalFile,'utf8')):archived?.initial??{}):{};
 if(refinement){
  const firstSources=folder+'/'+b.id+'-new-sources.json';
  if(fs.existsSync(firstSources))ecosystem.sources.push(...JSON.parse(fs.readFileSync(firstSources,'utf8')));
  raw.analysis={...raw.analysis,researchLeads:previous.researchLeads??raw.analysis.researchLeads};
  ecosystem.dispatchCoverage=[...ecosystem.dispatchCoverage??[],...previous.coverage??[]];
 }
 const file=refinement?folder+'/'+b.id+'-refinement-research.json':originalFile;
 let result:Row=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):(!live&&(refinement?archived?.refinement:archived?.initial))??{findings:[],pendingFindings:[],coverage:[],candidates:[]};
 if(live&&!fs.existsSync(file)){
  result=await withResearchDiagnostics(op.id,async()=>{
   const context={...raw,ecosystemResearch:{...ecosystem,reviewInspectedSources:true}};
   const q=ecosystemSearchQuote(context,b.id,'openai',[],['inspected source opportunities']);
   if(!q.allowed)return {findings:[],pendingFindings:[],coverage:[{status:'not_dispatched',error:q.blockedReason}],candidates:[]};
   console.log('Replaying',b.id,b.business_name,'reservation',q.estimate,'remaining',op.maxBudget-researchCommitted(op.id));
   return dispatchEcosystemSearch(context,b.id,{approved:true,token:q.token},'openai',undefined,[],['inspected source opportunities']);
  });
  fs.writeFileSync(file,JSON.stringify(result,null,2));
 }
 // Reparse successful original answers locally after format corrections. This
 // never spends again, reconstructs a source, or admits a failed response.
 for(const observation of result.observations??[]){
  const response:any=archived?.rawAnswers?.find((r:Row)=>r.id===observation.id)??db.prepare('SELECT status,answer FROM provider_responses WHERE id=?').get(observation.id);
  if(response?.status!=='ecosystem_complete')continue;
  const semantic=semanticDiscovery(raw,response.answer,[...observation.citations??[],...(observation.retrieval?.sources??[]).map((s:Row)=>s.url)]);
  const originals=semantic.pendingFindings.flatMap((f:Row)=>f.verificationUrls??[]);
  const linked=semantic.sources.filter((s:Row)=>new URL(s.url).hostname.replace(/^www\./,'')===new URL(raw.url).hostname.replace(/^www\./,'')&&(raw.pages??[]).some((p:Row)=>(p.links??[]).some((link:string)=>sourceEvidenceKey(link)===sourceEvidenceKey(s.url)))&&!(raw.pages??[]).some((p:Row)=>p.url===s.url)).map((s:Row)=>s.url);
  result={...result,findings:semantic.findings,pendingFindings:semantic.pendingFindings,validation:semantic.validation,candidates:[...result.candidates??[],...[...new Set([...originals,...linked])].map(url=>({...semantic.sources.find((s:Row)=>s.url===url),url,key:sourceEvidenceKey(url),officialService:new URL(url).hostname.replace(/^www\./,'')===new URL(raw.url).hostname.replace(/^www\./,''),provenance:'Provider-returned original from a grounded proposal or saved official link'}))]};
 }
 const sourceFile=folder+'/'+b.id+(refinement?'-refinement-sources.json':'-new-sources.json');
 let newSources:Row[]=fs.existsSync(sourceFile)?JSON.parse(fs.readFileSync(sourceFile,'utf8')):!live?archived?.newSources??[]:[];
 if((live||process.argv.includes('--inspect'))&&(!fs.existsSync(sourceFile)||process.argv.includes('--inspect'))){
  const remaining=Math.max(0,8-ecosystem.sources.length-newSources.length);
  const context={...raw,ecosystemResearch:{...ecosystem,pendingFindings:result.pendingFindings??[]}};
  const candidates=prioritizeSources(context,(result.candidates??[]).filter((c:Row)=>![...ecosystem.sources,...newSources].some((s:Row)=>sourceEvidenceKey(s.url)===sourceEvidenceKey(c.url))),remaining);
  for(const c of candidates){
   console.log('Inspecting',b.id,c.url);
   let inspected:Row;
   try{inspected=/\.pdf(?:$|[?#])|#page=/.test(c.url)?await inspectSourceDocument(c.url):await auditSite(c.url,{maxPages:1,timeout:12000,delay:350});}
   catch(e){inspected={pages:[],error:String(e)};}
   newSources.push({...inspectEcosystemSource(raw,c,inspected,new Date().toISOString()),provenance:'New original inspection during bounded replay'});
  }
  fs.writeFileSync(sourceFile,JSON.stringify(newSources,null,2));
 }
 const allSources=[...ecosystem.sources,...newSources];
 raw.pages=[...raw.pages,...allSources.filter(s=>s.officialService).flatMap(s=>s.passages.map((p:Row)=>({...p,text:p.excerpt,status:200}))).filter(p=>!raw.pages.some((x:Row)=>x.url===p.url))];
 raw.ecosystemResearch={...ecosystem,officialPages:raw.pages,sources:allSources.filter(s=>!s.officialService)};
 // Revalidate original proposals against the enlarged inspected source set.
 const reviewed=JSON.parse(fs.readFileSync('docs/assessment-44-supported-portions.json','utf8'));
 const reviewedPortions=reviewed.businesses.find((v:Row)=>v.id===b.id)?.findings??[];
 const modelProposals=[...previous.findings??[],...previous.pendingFindings??[],...result.findings??[],...result.pendingFindings??[]];
 const proposals=[...modelProposals,...reviewedPortions];
 raw.ecosystemResearch.findings=validatedCompetitiveFindings(raw,proposals);
 const plan=optimizationPlan(raw,b.plan.visibility??{},b.raw);
 const scope=plan.initialProject.oneDayScope;
 const historicalQuestions=b.ecosystem.dispatchCoverage??[];
 const outcome={id:b.id,name:b.business_name,baselineQualified:b.plan.initialProject.oneDayScope.eligible,
  qualified:scope.eligible,scope,decision:plan.prospectAssessment.decision,
  retainedSources:ecosystem.sources.filter((s:Row)=>!s.provenance?.startsWith('New original')).map((s:Row)=>({url:s.url,status:s.status,identity:s.identity,identityBasis:s.identityBasis})),newSources:allSources.filter((s:Row)=>s.provenance?.startsWith('New original')),
  newResearch:result.coverage,proposalValidation:result.validation,newStrategies:raw.ecosystemResearch.findings,
  admittedModelStrategies:validatedCompetitiveFindings(raw,modelProposals).length,reviewedPortions:validatedCompetitiveFindings(raw,reviewedPortions),reviewProvenance:reviewedPortions.length?reviewed.provenance:undefined,
  rejectedProposals:proposals.map(p=>({opportunity:p.opportunity,reason:competitiveFindingRejection(raw,p)})).filter(p=>p.reason),
  questionEfficiency:{before:historicalQuestions.length,distinct:distinctResearchQuestions(historicalQuestions).length,nextPlan:ecosystemPlan(raw).questions.map(q=>q.query)},
  plan};
 outcomes.push(outcome);
 fs.writeFileSync(folder+'/'+b.id+'-review.json',JSON.stringify(outcome,null,2));
 if(b.id===416){
  const original=saved.report.snapshot;
  const assessment=validatedAssessment({...original,optimizationPlan:plan},raw.pages,JSON.parse(saved.prompts.at(-1).configuration));
  const prompt=generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId:44,revision:saved.report.revision,auditId:b.auditId,configuration:JSON.parse(saved.prompts.at(-1).configuration)});
  const provenance='Review projection: retains immutable assessment #44/revision 1 as the baseline and adds newly inspected originals plus the separately labeled assistant-reviewed supported portion. This is not historical prompt #16 and does not rewrite that prompt or grant implementation authorization.';
  fs.writeFileSync(folder+'/implementation.md',prompt.markdown.replace('\n\nTemplate version:','\n\n'+provenance+'\n\nTemplate version:'));
  fs.writeFileSync(folder+'/independent-testing.md',provenance+'\n\n'+prompt.testingMarkdown);
  fs.writeFileSync(folder+'/prompt-provenance.json',JSON.stringify({operation:op.id,reportId:44,revision:saved.report.revision,originalPromptId:saved.prompts.at(-1).id,templateVersion:prompt.templateVersion,sourceHash:prompt.sourceHash,configuration:prompt.configuration,provenance},null,2));
  fs.writeFileSync(folder+'/assessment-44-projection.json',JSON.stringify(assessment,null,2));
 }
 console.log(b.business_name,'qualified',scope.eligible,'selected',scope.recommended.length,'hours',scope.range);
}
const summary={operation:op.id,assessment:44,fixtureSha256:createHash('sha256').update(bytes).digest('hex'),build:replayBuild,
 mode:live?'Bounded live refinement of the same authorized operation':'Frozen evidence and saved refinement replay; no requests',
 before:{businesses:outcomes.length,qualified:outcomes.filter(o=>o.baselineQualified).length},
 after:{businesses:outcomes.length,qualified:outcomes.filter(o=>o.qualified).length,modelOnlyQualified:outcomes.filter(o=>o.qualified&&o.admittedModelStrategies>0).length,selectedInterventions:outcomes.reduce((n,o)=>n+o.scope.recommended.length,0)},
 budget:{authorized:op.maxBudget,committedAtBaseline:saved.requests.reduce((n:number,r:Row)=>n+(r.reported??r.reserved??0),0),committedBefore:beforeCommitted,committedAfter:researchCommitted(op.id)},
 outcomes:outcomes.map(({plan,newSources,retainedSources,...o})=>({...o,retainedSourceCount:retainedSources.length,newSourceCount:newSources.length})),
 limits:'Research qualification only; current equivalence, original passage interpretation, access and exact factual approval remain mandatory. No client changes, contacts or visibility gain measured. Original report, prompt and audit evidence remain unchanged.'};
fs.writeFileSync(folder+'/replay.json',JSON.stringify(summary,null,2));
fs.writeFileSync(folder+'/refinement.json.gz',gzipSync(JSON.stringify(outcomes.map(o=>({id:o.id,result:fs.existsSync(folder+'/'+o.id+'-new-research.json')?JSON.parse(fs.readFileSync(folder+'/'+o.id+'-new-research.json','utf8')):null,sources:o.newSources})))));
console.log(JSON.stringify({before:summary.before,after:summary.after,budget:summary.budget}));
