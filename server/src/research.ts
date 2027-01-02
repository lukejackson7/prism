import {interventionValue} from './interventionValue.js';
import {serviceConcepts} from './serviceMatching.js';
import {savedPlanSummary,savedSummary,saveSummary,savedPlanRevision} from './savedResearchView.js';
import {ecosystemEvidence,ecosystemEvidenceCurrent} from './ecosystemEvidence.js';
import {sourceEvidenceKey} from './retrievalEvidence.js';
import {validatedCompetitiveFindings} from './competitiveOptimization.js';
import {ecosystemPlan,inspectEcosystemSource,prioritizeSources} from './ecosystemResearch.js';
import {distinctResearchQuestions} from './researchQuestionIdentity.js';
import {ecosystemSearchQuote,dispatchEcosystemSearch,ecosystemHash,savedEcosystemDiscovery} from './ecosystemDispatch.js';
import {compareEcosystemClaims,validateExternalReview,externalOpportunitySupported} from './ecosystemClaims.js';
import {newMeasurementPlan,type MeasurementPlan} from './measurementPlan.js';
import {recommendationIntent} from '../../src/questionIntent.js';
import {recoverStaleRequests} from './staleRequests.js';
import {competitorResearchCandidates} from './competitorIdentity.js';
import {initResearchBudgets,researchCommitted,researchBudgetError} from './researchBudget.js';
import {completionStatus,researchSummary,sendResearchJson} from './researchReporting.js';
import {fullResearchExport} from './fullResearchExport.js';
import {compactResearchExport} from './compactResearchExport.js';
import {gzipSync} from 'node:zlib';
import {recoverSavedOperation} from './recovery.js';
import {concurrentEach,providerReady,backoffProvider} from './concurrency.js';
import {setImmediate as yieldWorker} from 'node:timers/promises';
import {initRuntimeDiagnostics,buildIdentity,recordDiagnostic,recordExecutionBuild,timedDiagnostic,withResearchDiagnostics,researchRevision,diagnosticActivity} from './runtimeDiagnostics.js';
import {visibilityRevision,emptyVisibility} from './intelligenceStore.js';
import {Router} from 'express';
import {randomUUID,createHash} from 'node:crypto';
import {z} from 'zod';
import {db,parse} from './db.js';
import {one,rows,write,strings,checkBrand,visibilityFor,classifyAnswer} from './intelligenceStore.js';
import {parseAnalysis} from './aiResponse.js';
import {customerQuestions,prepareGeneratedQuestions,prepareCohortQuestions} from './customerQuestions.js';
import {allocatePurchasingQuestions} from './purchasingIntelligence.js';
import {serviceCategories} from '../../src/serviceCategories.js';
import {discoveryEstimate,discoverBusinesses,prepareMarket,readDiscoveryDiagnostics,saveDiscoveryDiagnostics} from './discovery.js';
import {quote,execute} from './intelligence.js';
import {saveProspect,evidenceFactors} from './prospects.js';
import {normalizeWebsite} from './audit.js';
import {analysisQuote,executeAnalysis,normalizeScope,optimizationPlan} from './optimization.js';
import {refreshedFindings} from './crawlEvidence.js';
import {ProviderError,normalizeProviderFailure} from './intelligenceProviders.js';
import {providerTimeoutMs} from './providerTimeouts.js';
import {companyLabel,reevaluateSaved,currentVerification,reconcileVerification,persistVerification,mergeVerificationEvidence,evidenceFingerprint,verificationVersion} from './verification.js';
import {exploratoryFor,evidence} from './intelligenceStore.js';

type Row=Record<string,any>;
type Item={id:number;auditId?:number;error?:string;confirmed?:boolean;verificationEvidence?:string;verificationVersion?:number};
type Group={marketId:number;campaignId:number;versionIds:number[];prospectIds?:number[]};
type Operation={holisticResearch?:boolean;expandedEcosystem?:boolean;ecosystemPending?:boolean;ecosystemAuthorization?:{at:string;provider:'openai'|'claude'|'gemini'|'perplexity'|'grok';businessIds:number[];replaceRunIds:number[];sourceHashes:Record<string,string>;quoteTokens:Record<string,string>};measurementPlan?:MeasurementPlan;id:string;kind:'find'|'analyze';industry:string;verificationIndustry?:string;location:string;website:string;maxBudget:number;count?:10|25|50;discoveryRound?:number;discoveryStopped?:boolean;
  replacements?:Record<string,number>;questionPreparation?:{source:string;runId?:number;reason:string;validation?:unknown[]};
  phase:string;items:Item[];groups:Group[];analysisRuns?:number[];discoveryRun?:number;discoveryRuns?:number[];retryOf?:number;marketId?:number;error?:string;requestErrors?:Record<string,string>;retries?:Record<string,number>;createdAt:string;authorization?:{at:string;scope:string;budget:number};coverage?:number;measurementReserve?:number;events?:{at:string;message:string}[]};
const active=new Set<string>();
const workerOwner=randomUUID();
const prefix='research.operation.';
const field=z.string().trim().min(1).max(150);
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const friendlyError=(value:string|undefined)=>value&&(/^[\s]*[\[{]/.test(value)||/ZodError|"code"\s*:\s*"(?:too_big|invalid_type)"/.test(value))?'A saved response contained invalid fields. Continue research to recover supported information. Original details remain in technical diagnostics.':value;
const phases=new Map<string,string>();
const save=(op:Operation)=>{if(op.measurementPlan)for(const g of op.groups)write('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)','measurement.plan.'+g.campaignId,JSON.stringify(op.measurementPlan));if(phases.get(op.id)!==op.phase){recordDiagnostic(op.id,'stage_transition',{stage:op.phase,requested:op.count??10,budget:op.maxBudget,coverage:op.coverage});phases.set(op.id,op.phase);}return write('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',prefix+op.id,JSON.stringify(op));};
function readOperation(value:string,id:string):Operation {
  try{
    const op=JSON.parse(value);
    if(!op||typeof op!=='object'||Array.isArray(op))throw new Error('Invalid research record');
    return {...op,id,items:Array.isArray(op.items)?op.items:[],groups:Array.isArray(op.groups)?op.groups:[],createdAt:typeof op.createdAt==='string'?op.createdAt:''};
  }catch{throw Object.assign(new Error('This saved research record could not be read. Its original data is retained; other research can still be opened.'),{status:422});}
}
function get(id:string){const row=one('SELECT value FROM settings WHERE key=?',prefix+id);if(!row)throw Object.assign(new Error('Research operation not found. Choose another saved research session.'),{status:404});return readOperation(row.value,id);}
function committed(op:Operation){return researchCommitted(op.id);}
const discoveryRounds=(op:Operation)=>Math.min(8,Math.ceil((op.count??10)/5)+1);
const qualifiedCount=(op:Operation)=>op.items.filter(i=>i.confirmed).length;
function nextDiscoveryInput(op:Operation){return {industry:op.industry,location:op.location,count:op.count??10,batchSize:Math.min(10,(op.count??10)-qualifiedCount(op)),round:(op.discoveryRound??0)+1,
  excludeWebsites:op.items.map(i=>one('SELECT website FROM prospects WHERE id=?',i.id)!.website),
  excludeSources:[...new Set((op.discoveryRuns??[]).flatMap(id=>readDiscoveryDiagnostics(id)?.sources??[]))].slice(0,150)};}
function discoveryRecovery(op:Operation){
  if(op.kind!=='find'||qualifiedCount(op)>=(op.count??10))return null;
  const attempts=[...new Set([...(op.discoveryRuns??[]),...(op.discoveryRun?[op.discoveryRun]:[])])].map(id=>({runId:id,...readDiscoveryDiagnostics(id)}));
  const last=attempts.at(-1),roundsRemaining=Math.max(0,discoveryRounds(op)-(op.discoveryRound??0));
  const reason=op.discoveryStopped?(last?.apiSucceeded&&last.imported===0?'The last supplemental search returned no new distinct supported businesses.':roundsRemaining===0?'The bounded discovery pass limit was reached.':'Discovery stopped; inspect the saved candidate rejection and task diagnostics.'):'The requested business count has not yet been reached.';
  let quote:Row|undefined,quoteError:string|undefined;
  if(roundsRemaining)try{quote=withResearchDiagnostics(op.id,()=>discoveryEstimate(nextDiscoveryInput(op)));}catch{quoteError='A fresh estimate is unavailable. Check provider configuration before recovery.';}
  const fits=!!quote?.allowed&&committed(op)+(quote?.estimate??0)+(op.measurementReserve??0)<=op.maxBudget+1e-10;
  return {reason,attempts,roundsRemaining,nextRound:(op.discoveryRound??0)+1,estimate:quote?.estimate??null,withinAuthorizedBudget:fits,canRecover:roundsRemaining>0&&fits,quoteError,
    limitation:'Another distinct search may recover candidates; success is not guaranteed. No request is dispatched by viewing this assessment. Existing businesses and sources are excluded. Search passes remain bounded.',
    action:!roundsRemaining?'The bounded search limit is exhausted.':fits?'A distinct search can run within the existing authorization during research.':'Available qualified results are retained; further discovery cannot fit alongside the protected measurement budget.'};
}
function savedDiscoveryInput(run:number){return parse<Row>(one('SELECT configuration FROM market_runs WHERE id=?',run)?.configuration??'{}',{});}
function discoveryInput(op:Operation){return op.retryOf?{...savedDiscoveryInput(op.retryOf),retryOf:op.retryOf}:{industry:op.industry,location:op.location,count:op.count??10,batchSize:10};}
function advance(op:Operation){
  if(op.phase==='screening'&&op.items.every(i=>i.error||i.auditId&&one('SELECT status FROM audits WHERE id=?',i.auditId)?.status!=='running')){
    op.phase='confirmation';save(op);
  }
  return op;
}

function proposedServices(p:Row,raw:Row,op:Operation):string[]{
  // Display proposals separately from evidence-supported, verified services.
  let claims:Row={};try{claims=JSON.parse(String(p.notes||'').replace(/^Discovery claims awaiting operator confirmation: /,''));}catch{}
  const candidates=[...strings(claims.observed_services),...strings(raw.identity?.services),...((raw.identity?.evidence??[]).flatMap((e:Row)=>strings(e.services)))];
  return [...new Set(candidates.map(s=>s.trim()).filter(s=>s.length>1&&s.length<=150))].slice(0,5).concat(candidates.length?[]:[p.industry||op.industry].filter(Boolean));
}
function measurementKey(op:Operation,campaignId:number,versionId:number,provider:string){return campaignId+':'+versionId+(op.measurementPlan?':'+provider:'');}
function requestStates(op:Operation,g:Group):Row[]{
  return g.versionIds.flatMap(versionId=>(op.measurementPlan?.providers??['openai']).map(provider=>{
    const r=one(`SELECT r.id,s.status,s.error,v.query FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN prompt_versions v ON v.id=r.version_id WHERE r.campaign_id=? AND r.version_id=? AND r.provider=? ORDER BY r.id DESC LIMIT 1`,g.campaignId,versionId,provider);
    const error=op.requestErrors?.[measurementKey(op,g.campaignId,versionId,provider)];
    return {provider,...(r??{status:'planned',query:one('SELECT query FROM prompt_versions WHERE id=?',versionId)?.query}),campaignId:g.campaignId,versionId,...(error&&(!r||r.status==='pending')?{status:'failed',error}:{})};
  }));
}
function measurementState(op:Operation,item:Item,group:Group|undefined,count:number,coverage?:{partial:boolean;valid:number;planned:number}){
  const requests=group?requestStates(op,group):[],failed=requests.filter(r=>!['confirmed','pending','planned'].includes(r.status)).length;
  let label:string,explanation:string,action:string;
  if(!item.confirmed){label=op.authorization?'Verification unresolved':'Awaiting business confirmation';explanation='Identity, relevant services or explicit service coverage remains unsupported. This business is retained for review while others continue.';action='Review grouped business exceptions';}
  else if(op.phase==='paused'){label='Measurement paused';explanation=op.error||'Research needs attention before remaining searches can run.';action='Resolve the blocker and continue research';}
  else if(op.authorization&&op.phase==='partially_complete'&&requests.some(r=>r.status!=='confirmed')){label='Measurement partially complete';explanation=`${count} eligible responses retained. ${failed} unsuccessful requests excluded; ${requests.filter(r=>r.status==='planned').length} searches remain planned.`;action='Review research exceptions';}
  else if(op.phase==='measuring'){label='Measurement running';explanation='Approved customer questions are being searched. Answers are shared across eligible businesses.';action='View search progress';}
  else if(count&&coverage?.partial){label='Measurement partially complete';explanation=`${coverage.valid} of ${coverage.planned} planned observations are classifiable. Unavailable, failed and uncertain observations are excluded.`;action='Review measurement coverage';}
  else if(count&&requests.some(r=>r.status!=='confirmed')){label='Measurement partially complete';explanation=`${count} eligible responses retained from ${requests.length} planned searches. Unsuccessful or unavailable observations are excluded.`;action='Review research exceptions';}
  else if(count){label='Measurement complete';explanation=`${count} eligible responses. ${requests.filter(r=>r.status==='planned').length} searches still planned. ${failed?failed+' unsuccessful requests excluded.':'A business absent from a successful response receives zero recommendations.'}`;action='Review findings';}
  else if(failed){label='Measurement unsuccessful';explanation='Requests failed or did not complete verified web search. They are excluded from visibility rates.';action='Review failures and retry estimate';}
  else if(!requests.length||requests.every(r=>r.status==='confirmed')){label='No eligible observations';explanation='No successful responses match the confirmed service and location. Review business scope and saved questions.';action='Review eligibility';}
  else{label='Ready to measure';explanation=op.authorization?'Verified scope is ready for shared searches within the saved authorization.':'Business details confirmed. Review the shared search estimate and explicitly approve cost.';action=op.authorization?'Continue research':'Review measurement cost';}
  if(op.verificationIndustry&&normalizeScope(op.verificationIndustry)!==normalizeScope(op.industry))explanation+=' Verification uses the corrected industry '+op.verificationIndustry+'. Saved searches retain the original wording '+op.industry+'; interpret this sample with that limitation.';
  return {label,explanation,action,planned:requests.length,completed:requests.filter(r=>r.status==='confirmed').length,failed};
}

type SnapshotView={summary?:boolean;businessId?:number};
function buildSnapshot(op:Operation,view:SnapshotView={},baseline?:{results:Row[]}){
  advance(op);
  if(op.kind==='find'&&op.discoveryRun&&op.phase==='confirmation'&&!op.items.length){
    op.phase='discovery_empty';op.error='Previous discovery imported no businesses. Older requests did not retain rejection diagnostics. Review the saved response and request a fresh estimate to retry.';save(op);
  }
  const classificationCache=new Map<string,any>();
  const results=op.items.map(item=>{
    try{
    const compact=view.summary&&item.id!==view.businessId;
    const prior=baseline?.results.find(r=>r.id===item.id);
    if(compact&&prior)return prior;
    const p=one('SELECT * FROM prospects WHERE id=?',item.id)!;
    const audit=item.auditId?one('SELECT * FROM audits WHERE id=?',item.auditId):undefined;
    const raw=parse<Row>(audit?.findings??'{}',{});
    const verification=currentVerification(raw,p,op.verificationIndustry||op.industry||p.industry||'',op.location||p.location||'');
    item={...item,confirmed:!!item.confirmed&&verification.commercialEligible};
    const verificationIssue=op.authorization&&!item.confirmed?one('SELECT error FROM research_tasks WHERE operation_id=? AND task_key=?',op.id,'verification:'+item.id)?.error:undefined;
    const group=item.confirmed?op.groups.find(g=>g.prospectIds?g.prospectIds.includes(p.id):g.marketId===p.market_id):undefined;
    let e:ReturnType<typeof evidenceFactors>,calculationError:string|undefined;
    try{e=compact?{visibility:group?visibilityFor(p.id,group.campaignId,classificationCache):emptyVisibility(),assessment:{possibleRange:[0,100],provisional:true},deficiencies:0} as ReturnType<typeof evidenceFactors>:evidenceFactors(p,group?.campaignId??0,classificationCache,prior?.visibility);}
    catch{calculationError='Visibility aggregation needs review for this business. Other businesses continue.';recordDiagnostic(op.id,'business_failure',{businessId:item.id,category:'aggregation_failure'});e={visibility:emptyVisibility(),deficiencies:0,assessment:{possibleRange:[0,100],provisional:true}} as ReturnType<typeof evidenceFactors>;}
    const visibility=group?e.visibility:emptyVisibility();
    recordDiagnostic(op.id,'visibility_inputs',{businessId:item.id,campaignId:group?.campaignId,count:visibility.count,recommendations:visibility.recommendations,mentions:visibility.mentions,citations:visibility.citations,recommendationDenominator:visibility.recommendationDenominator,mentionDenominator:visibility.mentionDenominator,citationDenominator:visibility.citationDenominator,uncertainRecommendations:visibility.reviewCount});
    const marketGroup=op.groups[0];
    const exploratory=!compact&&marketGroup&&!item.confirmed?exploratoryFor(p,marketGroup.marketId,marketGroup.campaignId,verification.exploratoryEligible):undefined;
    const plan=compact?savedPlanSummary(op.id,item.id):optimizationPlan({...raw,verification,industry:op.industry||p.industry},visibility,raw);
    return {...item,assessmentState:compact?(plan as Row).assessmentState:'current',verification,exploratory,verificationIssue,contactEmail:p.contact_email,contactPhone:p.contact_phone,analysis:raw.analysis??null,optimizationPlan:plan,business_name:p.business_name,website:p.website,industry:p.industry||op.industry,location:p.location,
      services:serviceCategories(verification.services),auditStatus:audit?.status??'Not started',readiness:audit?.status==='complete'?audit.score:null,
      error:friendlyError(calculationError||item.error||(audit?.status==='failed'?raw.error:undefined)),identity:raw.identity??{},findings:compact?[]:refreshedFindings(raw,audit?.finished_at),limitations:raw.limitations??[],
      visibility,measurement:measurementState(op,item,group,visibility.count,visibility.measurementCoverage),
      proposedServices:strings(p.service_categories).length?strings(p.service_categories):proposedServices(p,raw,op),assessment:e.assessment,deficiencies:e.deficiencies,
      // Rank only supported opportunity evidence. Commercial fit remains operator judgment.
      evidencePoints:e.assessment.possibleRange[0],outreach_status:p.outreach_status,calculationFailed:!!calculationError};
    }catch{
      recordDiagnostic(op.id,'business_failure',{businessId:item.id,category:'snapshot_failure'});
      const p=one('SELECT * FROM prospects WHERE id=?',item.id)??{};
      return {...item,confirmed:false,verification:{commercialEligible:false,exploratoryEligible:false,observationClass:'ineligible',identity:'missing',officialWebsite:'uncertain',reasons:['incomplete_analysis'],services:[],explicitCoverage:[]},business_name:p.business_name??'Saved business',website:p.website??'',industry:p.industry??'',location:p.location??'',services:[],contactEmail:undefined,contactPhone:undefined,verificationIssue:undefined,
        analysis:null,assessmentState:'unavailable',optimizationPlan:view.summary?savedPlanSummary(op.id,item.id):optimizationPlan({}),auditStatus:'Needs review',readiness:null,error:'Saved research calculation needs review for this business. Other results are retained.',identity:{},findings:[],limitations:[],visibility:emptyVisibility(),measurement:measurementState(op,item,undefined,0),proposedServices:[],assessment:{possibleRange:[0,100],provisional:true},deficiencies:0,evidencePoints:0,outreach_status:p.outreach_status,calculationFailed:true};
    }
  }).sort((a,b)=>b.evidencePoints-a.evidencePoints||b.deficiencies-a.deficiencies||a.id-b.id);
  const searches=op.groups.flatMap(g=>requestStates(op,g));
  const attempts=op.groups.flatMap(g=>rows(`SELECT r.id,r.provider,r.requested_model model,r.campaign_id campaignId,r.version_id versionId,v.query,s.status,s.error FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN prompt_versions v ON v.id=r.version_id WHERE r.campaign_id=? ORDER BY r.id`,g.campaignId));
  const discoveryDiagnostics=op.discoveryRun?readDiscoveryDiagnostics(op.discoveryRun):null;
  const tasks:Row[]=op.authorization?rows('SELECT task_key key,stage,business_id businessId,state,attempts,error,run_id runId,started_at startedAt,finished_at finishedAt FROM research_tasks WHERE operation_id=?',op.id).map(t=>({...t,diagnostics:t.runId?normalizeProviderFailure(parse<Row|null>(one('SELECT value FROM settings WHERE key=?','provider.failure.'+t.runId)?.value??'null',null),t.stage)??readDiscoveryDiagnostics(t.runId):null})):[];
  const ownedRuns=new Set<number>(rows('SELECT run_id FROM research_request_budgets WHERE operation_id=?',op.id).map(r=>r.run_id));
  const pending=active.has(op.id)?rows("SELECT r.id,r.channel,r.requested_at FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE s.status='pending' ORDER BY r.id DESC").find(r=>ownedRuns.has(r.id)):undefined;
  const currentTask=pending?tasks.find(t=>t.runId===pending.id):undefined;
  const activity=pending?{stage:pending.channel==='Discovery'?'Business discovery':pending.channel==='Analysis'?'Website evidence analysis':pending.channel==='Ecosystem'?'Independent ecosystem research':'AI visibility search',
    business:results.find(r=>r.id===currentTask?.businessId)?.business_name,startedAt:pending.requested_at,
    elapsedSeconds:Math.max(0,Math.floor((Date.now()-Date.parse(pending.requested_at))/1000)),
    timeoutSeconds:providerTimeoutMs(pending.channel==='Discovery'?'discovery':pending.channel==='Analysis'?'analysis':'visibility')/1000}:null;
  const charges=[...ownedRuns].reduce((n,id)=>n+(one('SELECT reported FROM provider_usage WHERE run_id=?',id)?.reported??0),0);
  const estimatedExpenditure=[...ownedRuns].reduce((n,id)=>{const u=one('SELECT reported,estimated FROM provider_usage WHERE run_id=?',id);return n+(u?.reported??u?.estimated??0);},0);
  const counts={requested:op.kind==='find'?(op.count??10):1,discovered:results.length,analyzed:results.filter(r=>r.analysis).length,verified:results.filter(r=>r.confirmed).length,unresolved:results.filter(r=>!r.confirmed||r.error||r.calculationFailed).length,measured:results.filter(r=>r.visibility.count).length,planned:results.filter(r=>r.optimizationPlan.opportunities.length).length,incomplete:results.filter(r=>!r.confirmed||r.error||!r.visibility.count).length};
  const recovery=discoveryRecovery(op);
  const shortfall=recovery?`${counts.verified} of ${counts.requested} requested businesses qualified; ${results.length} candidates assessed. ${recovery.reason} ${recovery.action}`:undefined;
  return {...op,phase:op.phase==='complete'&&(counts.verified<counts.requested||results.some(r=>r.confirmed&&r.calculationFailed))?'partially_complete':op.phase,activity,completion:completionStatus({...op,results},counts,tasks,searches,active.has(op.id)),discoveryRecovery:recovery,count:op.count??10,counts,shortfall,technicalError:op.error,tasks,estimatedExpenditure,reportedCharges:charges,outstandingReservations:[...ownedRuns].reduce((n,id)=>{const u=one('SELECT reported,reserved FROM provider_usage WHERE run_id=?',id);return n+(u?.reported==null?u?.reserved??0:0);},0),remainingBudget:Math.max(0,op.maxBudget-committed(op)),exceptions:results.filter(r=>!r.confirmed||r.error).map(r=>({id:r.id,name:r.business_name,reason:r.error||r.verificationIssue||r.analysis?.conflicts?.join('; ')||'Identity, services or explicit service coverage needs additional evidence.'})),error:friendlyError(op.error&&discoveryDiagnostics?.category==='unknown_429'&&!discoveryDiagnostics.providerError?discoveryDiagnostics.message:op.error),discoveryDiagnostics,discoveryAnswer:op.discoveryRun?one('SELECT answer FROM provider_responses WHERE id=?',op.discoveryRun)?.answer:null,committed:committed(op),results,marketIntelligence:op.groups.map(g=>({marketId:g.marketId,campaignId:g.campaignId,completed:evidence(g.marketId).filter(r=>r.campaign_id===g.campaignId&&r.status==='confirmed').map(r=>({id:r.id,query:r.query,answer:r.answer,citations:r.citations}))})),searches:{planned:op.groups.reduce((s,g)=>s+g.versionIds.length*(op.measurementPlan?.providers.length??1),0),processed:searches.filter(s=>!['pending','planned'].includes(s.status)).length,successful:searches.filter(s=>s.status==='confirmed').length,failures:searches.filter(s=>!['pending','planned','confirmed'].includes(s.status)),requests:searches,attempts}};
}
const snapshotCache=new Map<string,{signature:string;data:ReturnType<typeof buildSnapshot>;hitRecorded?:boolean}>();
export const researchWork={snapshots:0,cacheHits:0,summaryDiskHits:0,reconciliations:0};
function snapshot(op:Operation,view:SnapshotView={}){
  const signature=()=>{const {identityRelationships,...stored}=op as Operation&{identityRelationships?:unknown};return hash([buildIdentity().sourceFingerprint,stored,visibilityRevision(),researchRevision(),savedPlanRevision()]);};
  const cacheId=op.id+(view.summary?':summary:'+String(view.businessId??'table'):':full');
  const key=signature();
  let saved=snapshotCache.get(cacheId)??(view.summary?snapshotCache.get(op.id+':full'):undefined);
  if(!saved&&view.summary&&!view.businessId&&!active.has(op.id)&&buildIdentity().sourceFingerprint){const disk=savedSummary(op.id,key);if(disk){researchWork.summaryDiskHits++;saved={signature:key,data:disk as ReturnType<typeof buildSnapshot>};snapshotCache.set(cacheId,saved);}}
  const fresh=(entry:typeof saved)=>!!entry&&entry.signature===key&&!entry.data.results.some(r=>r.assessmentState==='current'&&Date.parse((r.optimizationPlan.holisticStrategy?.ecosystemResearch as Row)?.expiresAt??'')<=Date.now());
  const table=view.summary&&view.businessId?snapshotCache.get(op.id+':summary:table'):undefined;
  const baseline=fresh(table)?table!.data:undefined;
  if(!fresh(saved)&&baseline?.results.some(r=>r.id===view.businessId&&r.assessmentState==='current'))saved=table;
  let data:ReturnType<typeof buildSnapshot>;
  if(fresh(saved)){researchWork.cacheHits++;data=saved!.data;if(!saved!.hitRecorded){recordDiagnostic(op.id,'cache_hit',{stage:'snapshot_generation',cached:true});saved!.hitRecorded=true;}}
  else{
    if(!active.has(op.id)&&!baseline){researchWork.reconciliations++;reconcileVerification(op,{plans:!view.summary});}
    advance(op);
    researchWork.snapshots++;
    data=withResearchDiagnostics(op.id,()=>timedDiagnostic(op.id,'snapshot_generation',()=>buildSnapshot(op,view,baseline)));
    if(!view.summary&&!active.has(op.id)&&data.completion.eligibilityHealth.abnormal){
      recordDiagnostic(op.id,'eligibility_anomaly',{category:'zero_observations',eligibleBusinesses:data.counts.verified,count:0});
      db.transaction(()=>recoverSavedOperation(op))();
      data=buildSnapshot(op);
    }
    if(snapshotCache.size>=24)snapshotCache.delete(snapshotCache.keys().next().value!);
    snapshotCache.set(cacheId,{signature:signature(),data});
    if(view.summary&&!active.has(op.id)){if(buildIdentity().sourceFingerprint)saveSummary(op.id,signature(),data);snapshotCache.set(op.id+':summary:table',{signature:signature(),data});}
  }
  while(snapshotCache.size>24)snapshotCache.delete(snapshotCache.keys().next().value!);
  const local=diagnosticActivity(op.id);
  const activity=active.has(op.id)?(data.activity?{...data.activity,kind:'provider_execution',elapsedSeconds:Math.max(0,Math.floor((Date.now()-Date.parse(data.activity.startedAt))/1000))}:local?{...local,kind:local.stage,elapsedSeconds:Math.floor((Date.now()-Date.parse(local.startedAt))/1000)}:null):null;
  return {...data,revision:signature(),activity,completion:completionStatus(data,data.counts,data.tasks,data.searches.requests,active.has(op.id))};
}
function safeVisibilityQuote(marketId:number,versionId:number,provider:'openai'|'claude'|'gemini',campaignId:number,retryOf?:number){
  try{return {...quote(marketId,versionId,provider,campaignId,retryOf),blocker:undefined as string|undefined};}
  catch(e){return {cached:null,reserve:0,allowed:false,token:hash([marketId,versionId,provider,String(e)]),blocker:(e as Error).message,query:one('SELECT query FROM prompt_versions WHERE id=?',versionId)?.query??''};}
}
function visibilityQuote(op:Operation){
  if(!['visibility_approval','complete'].includes(op.phase))throw new Error('Confirm business services and locations first.');
  const quotes=op.groups.flatMap(g=>g.versionIds.flatMap(versionId=>(op.measurementPlan?.providers??['openai'] as const).map(provider=>({provider,marketId:g.marketId,versionId,...safeVisibilityQuote(g.marketId,versionId,provider,g.campaignId,op.retries?.[measurementKey(op,g.campaignId,versionId,provider)]),retryOf:op.retries?.[measurementKey(op,g.campaignId,versionId,provider)],campaignId:g.campaignId}))));
  const estimate=quotes.reduce((sum,q)=>sum+(q.cached?0:q.reserve),0);
  const allowed=quotes.some(q=>q.allowed&&(q.cached||committed(op)+q.reserve<=op.maxBudget+1e-10));
  return {quotes,estimate,allowed,partial:estimate>Math.max(0,op.maxBudget-committed(op)),remainingBudget:Math.max(0,op.maxBudget-committed(op)),token:hash([op.id,op.maxBudget,quotes.map(q=>q.token)]),committed:committed(op)};
}
export function researchRouter(enqueueAudit:(input:{url:string;prospectId?:number;verification?:boolean;sourcePage?:boolean;sourcePageLimit?:number})=>{id:number},discover=discoverBusinesses){
  const router=Router();
  router.use('/research/:id',(req,_res,next)=>withResearchDiagnostics(String(req.params.id),next));
  db.exec(`CREATE TABLE IF NOT EXISTS research_tasks(operation_id TEXT NOT NULL,task_key TEXT NOT NULL,stage TEXT NOT NULL,business_id INTEGER,state TEXT NOT NULL DEFAULT 'planned',attempts INTEGER NOT NULL DEFAULT 0,error TEXT,run_id INTEGER,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(operation_id,task_key));
    CREATE TABLE IF NOT EXISTS research_jobs(operation_id TEXT PRIMARY KEY,state TEXT NOT NULL DEFAULT 'queued',owner TEXT,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);`);
  for(const column of ['started_at','finished_at'])if(!rows('PRAGMA table_info(research_tasks)').some(c=>c.name===column))db.exec('ALTER TABLE research_tasks ADD COLUMN '+column+' TEXT');
  initRuntimeDiagnostics();
  initResearchBudgets();
  recoverStaleRequests();
  // A restart never grants fresh paid approval. Saved run IDs preserve uncertain charges.
  for(const row of rows("SELECT key,value FROM settings WHERE key LIKE 'research.operation.%'")){
    let op:Operation;try{op=readOperation(row.value,row.key.slice(prefix.length));}catch{continue;}
    if(!op.authorization&&['discovering','measuring','analyzing'].includes(op.phase)){op.phase='interrupted';op.error='Server stopped. Resume saved work; remaining paid requests need a new approval.';save(op);}
  }
  const owner=workerOwner;
  write("UPDATE research_jobs SET state='queued',owner=NULL WHERE state='running' AND owner IS NOT ?",owner);
  function event(op:Operation,message:string){recordDiagnostic(op.id,'operation_event',{stage:op.phase,completed:op.items.filter(i=>i.confirmed).length});(op.events??=[]).push({at:new Date().toISOString(),message});save(op);}
  function task(op:Operation,key:string,stage:string,businessId?:number){
    write('INSERT OR IGNORE INTO research_tasks(operation_id,task_key,stage,business_id) VALUES(?,?,?,?)',op.id,key,stage,businessId??null);
    return one('SELECT * FROM research_tasks WHERE operation_id=? AND task_key=?',op.id,key)!;
  }
  function taskState(op:Operation,key:string,state:string,error?:string,runId?:number){
    const previous=one('SELECT * FROM research_tasks WHERE operation_id=? AND task_key=?',op.id,key);
    if(previous?.state===state&&(previous?.error??undefined)===(error??undefined)&&(!runId||runId===previous?.run_id))return;
    const now=new Date().toISOString();
    write("UPDATE research_tasks SET state=?,error=?,run_id=coalesce(?,run_id),started_at=CASE WHEN (?='running' AND state!='running') OR (started_at IS NULL AND ? IN ('complete','failed','review')) THEN ? ELSE started_at END,finished_at=CASE WHEN ? IN ('complete','failed','review') THEN ? WHEN ?='running' THEN NULL ELSE finished_at END,updated_at=CURRENT_TIMESTAMP WHERE operation_id=? AND task_key=?",state,error??null,runId??null,state,state,now,state,now,state,op.id,key);
    if(previous?.state!==state||runId&&runId!==previous?.run_id)recordDiagnostic(op.id,'task_state',{taskKey:key,stage:previous?.stage,state,businessId:previous?.business_id,runId:runId??previous?.run_id,startedAt:state==='running'?now:previous?.started_at??now,finishedAt:['complete','failed','review'].includes(state)?now:undefined,attempts:previous?.attempts});
  }
  function dispatched(op:Operation,key:string){recordDiagnostic(op.id,'task_dispatched',{taskKey:key,attempts:(one('SELECT attempts FROM research_tasks WHERE operation_id=? AND task_key=?',op.id,key)?.attempts??0)+1});write('UPDATE research_tasks SET attempts=attempts+1 WHERE operation_id=? AND task_key=?',op.id,key);}
  function pause(op:Operation,message:string){op.phase='paused';op.error=message;event(op,message);}
  function within(op:Operation,estimate:number,allowed:boolean){
    if(estimate===0&&allowed)return;
    const protectedBudget=op.phase==='measuring'?0:(op.measurementReserve??0);
    if(committed(op)+estimate+protectedBudget>op.maxBudget+1e-10)throw researchBudgetError(op.maxBudget,committed(op),estimate+protectedBudget);
    if(!allowed)throw new Error('This request is unavailable. Review its saved provider diagnostics or API setup, then continue research.');
  }
  const delay=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
  // One local worker, SQLite claims, and provider reservations before dispatch. GET/polling never dispatches work.
  function prepareRequestedMarket(op:Operation){
    if(op.groups.length)return;
    const mid=prepareMarket(op.industry,op.location,op.industry).marketId;
    const cid=Number(write('INSERT INTO measurement_campaigns(market_id,name) VALUES(?,?)',mid,'Market research '+op.createdAt).lastInsertRowid);
    const claims=op.items.filter(i=>i.confirmed).flatMap(i=>{
      const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',i.auditId??0)?.findings??'{}',{});
      return raw.analysis?.services??[];
    });
    const candidates=customerQuestions(op.industry,op.location,claims,10);
    const questions=op.measurementPlan?candidates.filter(q=>recommendationIntent(q.query).recommendationEligible).slice(0,6):candidates.slice(0,op.coverage??10);
    const ids:number[]=[];
    for(const q of questions){checkBrand(mid,q.query);const pid=write('INSERT INTO market_prompts(market_id) VALUES(?)',mid).lastInsertRowid;const vid=Number(write('INSERT INTO prompt_versions(prompt_id,query,service,location,intent) VALUES(?,?,?,?,?)',pid,q.query,q.service,q.location,q.intent).lastInsertRowid);ids.push(vid);write('INSERT INTO campaign_prompts VALUES(?,?)',cid,vid);}
    write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.marketCampaign.'+cid,op.id);
    op.groups.push({marketId:mid,campaignId:cid,versionIds:ids,prospectIds:[]});save(op);
  }
  function syncRequestedMembers(op:Operation){
    if(op.kind!=='find')return;
    for(const g of op.groups){g.prospectIds=op.items.filter(i=>i.confirmed).map(i=>i.id);
      for(const id of g.prospectIds){write('INSERT INTO prospect_market_scopes VALUES(?,?,?,?) ON CONFLICT(prospect_id,market_id) DO UPDATE SET location=excluded.location,services=excluded.services',id,g.marketId,op.location,JSON.stringify([op.industry]));recordDiagnostic(op.id,'cohort_membership',{businessId:id,marketId:g.marketId,campaignId:g.campaignId,count:g.versionIds.length,eligible:true});}
    }save(op);
  }
  async function acquireEcosystem(op:Operation,item:Item,visibility:Row){
      const original=one('SELECT findings FROM audits WHERE id=?',item.auditId??0);
      const targetRaw=parse<Row>(original?.findings??'{}',{});
      const strategicContext={observations:visibility.observations??[],competitors:(visibility.observedCompetitors??[]).slice(0,12).map((c:Row)=>{
        const audit=c.url?one("SELECT findings FROM audits WHERE url=? AND status='complete' ORDER BY id DESC LIMIT 1",c.url):undefined;
        return {...c,pages:parse<Row>(audit?.findings??'{}',{}).pages??[]};
      })};
      const externalPlan=ecosystemPlan({...targetRaw,industry:op.industry,researchLocation:op.location},visibility);
      if(op.holisticResearch&&op.authorization&&item.confirmed&&targetRaw.analysis&&!op.ecosystemAuthorization?.businessIds.includes(item.id)){
        for(const provider of ['openai','claude'] as const)try{
          const q=ecosystemSearchQuote({...targetRaw,industry:op.industry,researchLocation:op.location},item.id,provider);
          if(!q.allowed)continue;
          const prior=op.ecosystemAuthorization;
          // A single provider per operation keeps the existing authorization contract intact.
          if(prior&&prior.provider!==provider)continue;
          op.ecosystemAuthorization={at:new Date().toISOString(),provider,businessIds:[...(prior?.businessIds??[]),item.id],replaceRunIds:[],sourceHashes:{...prior?.sourceHashes,[item.id]:hash(targetRaw)},quoteTokens:{...prior?.quoteTokens,[item.id]:q.fingerprint}};
          write('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)','ecosystem.baseline.'+op.id+'.'+item.id,one('SELECT value FROM settings WHERE key=?','research.plan.'+op.id+'.'+item.id)?.value??'{}');
          save(op);break;
        }catch(error){recordDiagnostic(op.id,'ecosystem_planning_unavailable',{businessId:item.id,message:(error as Error).message});}
      }
      const searchDeferred=op.holisticResearch&&item.confirmed&&!op.ecosystemAuthorization?.businessIds.includes(item.id);
      if(searchDeferred){task(op,'ecosystem-dispatch:'+item.id,'independent ecosystem research',item.id);taskState(op,'ecosystem-dispatch:'+item.id,'review','Independent searches need a configured provider and sufficient authorized budget. Review the refinement estimate; saved evidence is retained.');}
      let independent:Row={coverage:searchDeferred?externalPlan.questions.map(q=>({kind:q.kind,query:q.query,status:'not_dispatched',discovered:0,error:'Provider configuration or authorized budget unavailable'})):[],candidates:[]};
      const auth=op.ecosystemAuthorization;
      const searchKey='ecosystem-dispatch:'+item.id;
      if(auth?.businessIds.includes(item.id)){
        task(op,searchKey,'independent ecosystem research',item.id);
        try{
          if(auth.sourceHashes[item.id]!==hash(targetRaw))throw new Error('Target evidence changed since ecosystem authorization; review a fresh estimate.');
          const q=ecosystemSearchQuote({...targetRaw,industry:op.industry,researchLocation:op.location},item.id,auth.provider,auth.replaceRunIds??[]);
          // Successful paid outputs can be reused after a crash; fresh paid dispatch requires the approved exact quote.
          if(q.requests.some(r=>!r.cached)&&q.fingerprint!==auth.quoteTokens[item.id])throw new Error('Ecosystem search quote changed; review a fresh estimate.');
          independent=await dispatchEcosystemSearch({...targetRaw,industry:op.industry,researchLocation:op.location},item.id,{approved:true,token:q.token},auth.provider,undefined,auth.replaceRunIds??[]);
          taskState(op,searchKey,independent.coverage.every((c:Row)=>c.status==='ecosystem_complete')?'complete':'review',independent.coverage.some((c:Row)=>c.status!=='ecosystem_complete')?'Some independent searches failed; original diagnostics and reservations retained.':undefined);
        }catch(error){independent=savedEcosystemDiscovery(targetRaw,item.id,op.id);taskState(op,searchKey,'review',(error as Error).message);}
      }
        if(op.holisticResearch&&op.authorization&&item.confirmed&&targetRaw.analysis){
          if(!auth?.businessIds.includes(item.id)){
            const saved=savedEcosystemDiscovery(targetRaw,item.id,op.id);
            independent={...saved,coverage:[...saved.coverage,...independent.coverage]};
          }
          // The one-click budget authorizes eligible independent research. Never
          // move a refused/blocked question to another provider to evade a decision.
          for(const provider of ['openai','claude','gemini','perplexity','grok'] as const){
            if(provider===auth?.provider&&auth.businessIds.includes(item.id))continue;
            const kinds=externalPlan.questions.filter(q=>!independent.coverage.some((c:Row)=>(c.query===q.query||!c.query&&c.kind===q.kind)&&
              (c.status==='ecosystem_complete'||['policy_rejection','provider_blocked','access_denied','invalid_credentials','spend_limit','usage_limit','insufficient_credits','provider_timeout','completion_uncertain','unknown_429'].includes(c.category)||c.status==='failed'&&c.category==='request_failure'))).map(q=>q.query);
            if(!kinds.length)break;
            try{
              const context={...targetRaw,industry:op.industry,researchLocation:op.location};
              const q=ecosystemSearchQuote(context,item.id,provider,[],kinds);if(!q.allowed)continue;
              recordDiagnostic(op.id,'ecosystem_alternative_provider',{businessId:item.id,provider,kinds,estimate:q.estimate});
              const extra=await dispatchEcosystemSearch(context,item.id,{approved:true,token:q.token},provider,undefined,[],kinds);
              independent={coverage:[...independent.coverage,...extra.coverage],candidates:[...independent.candidates,...extra.candidates],researchLeads:[...independent.researchLeads??[],...extra.researchLeads??[]],pendingFindings:[...independent.pendingFindings??[],...extra.pendingFindings??[]],findings:[...independent.findings??[],...extra.findings??[]]};
            }catch(error){recordDiagnostic(op.id,'ecosystem_alternative_unavailable',{businessId:item.id,provider,message:(error as Error).message});}
          }
          const unresolved=externalPlan.questions.filter(q=>!independent.coverage.some((c:Row)=>c.query===q.query&&c.status==='ecosystem_complete'));
          independent.coverage.push(...unresolved.filter(q=>!independent.coverage.some((c:Row)=>c.query===q.query)).map(q=>({kind:q.kind,query:q.query,status:'not_dispatched',discovered:0,error:'No eligible configured provider request fit the remaining authorized budget; saved task diagnostics retained.'})));
          taskState(op,searchKey,unresolved.length?'review':'complete',unresolved.length?'Independent research remains partial; see per-query coverage and retained provider diagnostics.':undefined);
        }
      // Semantic leads are grounded against original official passages. Pursue at most
      // one additional high-value question inside this same authorized research pass.
      const researchLeads=independent.researchLeads??[];
      if(op.holisticResearch&&op.authorization&&researchLeads.length){
        const context={...targetRaw,industry:op.industry,researchLocation:op.location,analysis:{...targetRaw.analysis,researchLeads}};
        const followup=distinctResearchQuestions(ecosystemPlan(context).questions,[...externalPlan.questions,...independent.coverage]).find(q=>!['branded organic and local','independent mentions'].includes(q.kind));
        if(followup)try{
          const provider=auth?.provider??'openai';
          const q=ecosystemSearchQuote(context,item.id,provider,[],[followup.query]);
          if(q.allowed){
            const result=await dispatchEcosystemSearch(context,item.id,{approved:true,token:q.token},provider,undefined,[],[followup.query]);
            independent={...independent,pendingFindings:[...independent.pendingFindings??[],...result.pendingFindings??[]],coverage:[...independent.coverage,...result.coverage],candidates:[...independent.candidates,...result.candidates],researchLeads:[...researchLeads,...result.researchLeads],findings:[...independent.findings??[],...result.findings??[]]};
          }
        }catch(error){recordDiagnostic(op.id,'ecosystem_semantic_followup_unavailable',{businessId:item.id,message:(error as Error).message});}
      }
      externalPlan.candidates=prioritizeSources({...targetRaw,industry:op.industry,researchLocation:op.location,ecosystemResearch:{pendingFindings:independent.pendingFindings??[]}},[...independent.candidates,...externalPlan.sourcePool].filter((c,i,all)=>all.findIndex(s=>s.key===c.key)===i));
      const officialPages:Row[]=[...(targetRaw.pages??[])];
      const serviceLeads=op.holisticResearch?(targetRaw.pages??[]).flatMap((p:Row)=>p.links??[]).filter((url:string,i:number,all:string[])=>
        all.indexOf(url)===i&&serviceConcepts(new URL(url).pathname.replace(/[-/]/g,' ')).some(t=>serviceConcepts((targetRaw.analysis?.services??[]).map((c:Row)=>c.value).join(' ')).includes(t))&&new URL(url).hostname===new URL(targetRaw.url).hostname&&!officialPages.some(p=>p.url===url)).slice(0,2).map((url:string)=>({url,key:url,officialService:true})):[];
      const externalEvidence:Row[]=[];
      // Existing bounded source inspection also fills demonstrated primary-service
      // gaps; original website audits and source hashes remain immutable.
      const inspectionCandidates=[...serviceLeads,...externalPlan.candidates].slice(0,externalPlan.limits.maxPages-(op.holisticResearch&&op.authorization?2:0));
      const inspectCandidate=async(candidate:Row)=>{
        const sourceKey='ecosystem-source:'+hash(candidate.key);
        const prior=task(op,sourceKey,'external ecosystem source inspection');
        let cached=one("SELECT id,findings,finished_at FROM audits WHERE url=? AND status='complete' AND finished_at>=datetime('now','-7 days') ORDER BY id DESC LIMIT 1",new URL(candidate.url).href);
        if(cached&&new URL(candidate.url).hash&&!parse<Row>(cached.findings,{}).pages?.some((p:Row)=>p.url===candidate.url))cached=undefined;
        if(cached)taskState(op,sourceKey,'complete',undefined,cached.id);
        if(!cached&&!['review','failed'].includes(prior.state)){
          try{
            const id=prior.run_id??enqueueAudit({url:candidate.url,sourcePage:true,sourcePageLimit:1}).id;
            taskState(op,sourceKey,'running',undefined,id);
            const deadline=Date.now()+120000;let state:Row|undefined;
            while((state=one('SELECT status FROM audits WHERE id=?',id))?.status==='running'&&Date.now()<deadline)await delay(250);
            cached=one("SELECT id,findings,finished_at FROM audits WHERE id=? AND status='complete'",id);
            taskState(op,sourceKey,cached?'complete':'review',cached?undefined:'Source unavailable; listing presence remains unknown.',id);
          }catch{taskState(op,sourceKey,'review','Source inspection unavailable; no absence inferred.');}
        }
        const source=parse<Row>(cached?.findings??'{}',{});
        if(candidate.officialService){officialPages.push(...(source.pages??[]).filter((p:Row)=>p.status===200&&new URL(p.url).hostname===new URL(targetRaw.url).hostname&&!officialPages.some(x=>x.url===p.url)));}
        else externalEvidence.push(inspectEcosystemSource(targetRaw,candidate,source,cached?.finished_at??new Date().toISOString()));
      };
      for(const candidate of inspectionCandidates)await inspectCandidate(candidate);
      // Resolve specific interventions from the inspected original evidence in the
      // same acquisition pass. One bounded request, atomically budgeted as usual.
      let findings:Row[]=[...independent.findings??[],...validatedCompetitiveFindings({...targetRaw,pages:officialPages,ecosystemResearch:{sources:externalEvidence,expiresAt:new Date(Date.now()+7*86400000).toISOString()}},independent.pendingFindings??[])];
      // Verified official evidence can support competitive work without any
      // external match. An inaccessible credential must not end exploration.
      if(op.holisticResearch&&op.authorization&&item.confirmed&&officialPages.length&&
        (!findings.some(f=>['existing-page','preparation'].includes(f.delivery)&&f.content==='existing'&&interventionValue(f).sufficient)||externalEvidence.some(s=>s.status==='inspected')))try{
        const context={...targetRaw,strategicContext,pages:officialPages,industry:op.industry,researchLocation:op.location,ecosystemResearch:{sources:externalEvidence,dispatchCoverage:independent.coverage,reviewInspectedSources:true,expiresAt:new Date(Date.now()+7*86400000).toISOString(),pendingFindings:independent.pendingFindings??[]}};
        const provider=auth?.provider??'openai',kinds=['inspected source opportunities'];
        const q=ecosystemSearchQuote(context,item.id,provider,[],kinds);
        if(q.allowed){
          const result=await dispatchEcosystemSearch(context,item.id,{approved:true,token:q.token},provider,undefined,[],kinds);
          independent.pendingFindings=[...independent.pendingFindings??[],...result.pendingFindings??[]];
          const remaining=externalPlan.limits.maxPages-inspectionCandidates.length;
          const targeted=prioritizeSources({...context,ecosystemResearch:{pendingFindings:independent.pendingFindings}},result.candidates.filter(c=>independent.pendingFindings.some((f:Row)=>(f.verificationUrls??[]).includes(c.url))&&!inspectionCandidates.some(s=>sourceEvidenceKey(s.url)===sourceEvidenceKey(c.url))),remaining);
          for(const candidate of targeted){await inspectCandidate(candidate);inspectionCandidates.push(candidate);}
          findings=[...findings,...result.findings,...validatedCompetitiveFindings({...context,ecosystemResearch:{...context.ecosystemResearch,sources:externalEvidence}},independent.pendingFindings)];
          independent.researchLeads=[...independent.researchLeads??[],...result.researchLeads];
          independent.coverage.push(...result.coverage);
        }
      }catch(error){recordDiagnostic(op.id,'ecosystem_source_reasoning_unavailable',{businessId:item.id,message:(error as Error).message});}
      for(const candidate of externalPlan.candidates){
        if(inspectionCandidates.length>=externalPlan.limits.maxPages)break;
        if(inspectionCandidates.some(s=>sourceEvidenceKey(s.url)===sourceEvidenceKey(candidate.url)))continue;
        await inspectCandidate(candidate);inspectionCandidates.push(candidate);
      }
      findings=[...findings,...validatedCompetitiveFindings({...targetRaw,pages:officialPages,ecosystemResearch:{sources:externalEvidence,expiresAt:new Date(Date.now()+7*86400000).toISOString()}},independent.pendingFindings??[])].filter((f,i,all)=>all.findIndex(x=>JSON.stringify(x)===JSON.stringify(f))===i);
      if(original){
        const previous=ecosystemEvidence(parse<unknown>(one('SELECT value FROM settings WHERE key=?','ecosystem.evidence.'+targetRaw.url)?.value??'{}',{}));
        const claims=compareEcosystemClaims({...targetRaw,pages:officialPages},externalEvidence);
        const sidecar={auditId:item.auditId,sourceHash:hash(targetRaw),officialPages,expiresAt:new Date(Date.now()+7*86400000).toISOString(),plan:externalPlan,sources:externalEvidence,pendingFindings:independent.pendingFindings??[],verificationDisposition:(independent.pendingFindings??[]).map((f:Row)=>({opportunity:f.opportunity,verificationUrls:f.verificationUrls,admitted:validatedCompetitiveFindings({...targetRaw,pages:officialPages,ecosystemResearch:{sources:externalEvidence,expiresAt:new Date(Date.now()+7*86400000).toISOString()}},[f]).length===1,status:findings.some(x=>x.opportunity===f.opportunity)?'Exact evidence admitted; implementation qualification still required':'Evidence unresolved; retained as an unverified lead'})),researchLeads:independent.researchLeads??[],findings,claims,dispatchCoverage:independent.coverage,
          reviews:previous.sourceHash===hash(targetRaw)&&hash(previous.sources)===hash(externalEvidence)?previous.reviews??[]:[],
          baselinePlan:previous.baselinePlan??parse<Row>(one('SELECT value FROM settings WHERE key=?','research.plan.'+op.id+'.'+item.id)?.value??'{}',{}),
          costs:rows("SELECT r.id,s.status,u.reserved,u.estimated,u.reported FROM market_runs r JOIN research_request_budgets b ON b.run_id=r.id JOIN provider_usage u ON u.run_id=r.id JOIN provider_responses s ON s.id=r.id WHERE b.operation_id=? AND r.channel='Ecosystem' AND json_extract(r.configuration,'$.businessId')=?",op.id,item.id),
          costRunIds:rows("SELECT r.id FROM market_runs r JOIN research_request_budgets b ON b.run_id=r.id WHERE b.operation_id=? AND r.channel='Ecosystem' AND json_extract(r.configuration,'$.businessId')=?",op.id,item.id).map(r=>r.id)};
        write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','ecosystem.evidence.'+targetRaw.url,JSON.stringify(sidecar));
        write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','ecosystem.operationEvidence.'+op.id+'.'+item.id,JSON.stringify(sidecar));
      }
  }
  async function autonomous(op:Operation){
    if(op.ecosystemPending&&op.ecosystemAuthorization){
      for(const item of op.items.filter(i=>op.ecosystemAuthorization!.businessIds.includes(i.id))){
        const group=op.groups.find(g=>g.prospectIds?g.prospectIds.includes(item.id):g.marketId===one('SELECT market_id FROM prospects WHERE id=?',item.id)?.market_id);
        const visibility=group?visibilityFor(item.id,group.campaignId):{};
        await acquireEcosystem(op,item,visibility);
        const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',item.auditId??0)?.findings??'{}',{});
        const plan=optimizationPlan({...raw,industry:op.industry},visibility,raw);
        write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.plan.'+op.id+'.'+item.id,JSON.stringify(plan));
      }
      op.ecosystemPending=false;
      op.phase=rows("SELECT 1 FROM research_tasks WHERE operation_id=? AND task_key LIKE 'ecosystem-%' AND state<>'complete'",op.id).length?'partially_complete':'complete';
      event(op,'Bounded independent ecosystem research finished. Review actual coverage, source passages, costs and independently qualified changes.');save(op);return;
    }

    recoverSavedOperation(op);
    op.error=undefined;
    if(op.kind==='find'){
      prepareRequestedMarket(op);
      const desired=op.groups.flatMap(g=>g.versionIds.flatMap(v=>(op.measurementPlan?.providers??['openai'] as const).flatMap(provider=>{try{return [quote(g.marketId,v,provider,g.campaignId)];}catch{return [];}}))).reduce((n,q)=>n+(q.cached?0:q.reserve),0);
      // Small authorizations can yield a smaller disclosed sample. Protect up to
      // half the total for measurement rather than consuming it all on websites.
      op.measurementReserve=Math.min(desired,op.maxBudget/2);save(op);
    }
    if(op.kind==='find'&&!op.items.length){
      const t=task(op,'discovery','discovery');
      if(op.discoveryRun){
        const status=one('SELECT status FROM provider_responses WHERE id=?',op.discoveryRun)?.status;
        if(status==='discovered')importDiscovered(op);
        else {const message=readDiscoveryDiagnostics(op.discoveryRun)?.message||'Business discovery did not complete. Review saved diagnostics before authorizing a replacement request.';taskState(op,'discovery','failed',message);pause(op,message);return;}
      }else{
        const q=discoveryEstimate(discoveryInput(op));within(op,q.estimate,q.allowed);
        op.phase='discovering';taskState(op,'discovery','running');save(op);
        for(;;){try{
          const fresh=discoveryEstimate(discoveryInput(op));within(op,fresh.estimate,fresh.allowed);dispatched(op,'discovery');
          await discover({...discoveryInput(op),approved:true,token:fresh.token},undefined,id=>{op.discoveryRun=id;(op.discoveryRuns??=[]).push(id);taskState(op,'discovery','running',undefined,id);save(op);});
          const d=op.discoveryRun?readDiscoveryDiagnostics(op.discoveryRun):null;
          if(d&&(!d.apiSucceeded||one('SELECT status FROM provider_responses WHERE id=?',op.discoveryRun)?.status==='failed'))throw new ProviderError(d.category,d.message,d);
          break;
        }catch(e){
          const count=task(op,'discovery','discovery').attempts;
          if(!(e instanceof ProviderError)||e.category!=='rate_limit'||count>=3)throw e;
          const seconds=e.response?.providerError?.retryAfterSeconds??2**count;
          event(op,`Discovery temporarily rate limited. Retry ${count+1} of 3 after ${seconds} seconds.`);
          await delay(seconds*1000);op.retryOf=op.discoveryRun;save(op);
        }}
        importDiscovered(op);
      }
      taskState(op,'discovery','complete');event(op,`Discovered ${op.items.length} businesses.`);
      if(!op.items.length)event(op,'Initial discovery returned no supported businesses; checking bounded alternatives.');
    }
    // Assess each batch before deciding how many replacements are needed.
    const processed=new Set<number>();
    for(;;){
    screen(op);
    await concurrentEach(op.items.filter(item=>!processed.has(item.id)),2,async item=>{processed.add(item.id);await yieldWorker();try{for(let verificationAttempt=0;verificationAttempt<2;verificationAttempt++){
      if(op.kind!=='find'&&item.confirmed&&!op.groups.some(g=>g.prospectIds?g.prospectIds.includes(item.id):g.marketId===one('SELECT market_id FROM prospects WHERE id=?',item.id)?.market_id)){
        const p=one('SELECT * FROM prospects WHERE id=?',item.id)!;
        if(p.business_name&&p.industry&&p.location&&strings(p.service_categories).length){item.confirmed=false;confirmBusinesses(op,[{id:item.id,business_name:p.business_name,industry:p.industry,location:p.location,services:strings(p.service_categories)}]);}
      }
      const key='crawl:'+item.id;const crawlTask=task(op,key,'website validation and crawling',item.id);
      // Free interrupted crawls may be restarted; completed evidence is always reused.
      let audit=one('SELECT * FROM audits WHERE id=?',item.auditId??0);
      if(audit?.status==='failed'&&crawlTask.attempts<2){
        dispatched(op,key);item.error=undefined;
        item.auditId=enqueueAudit({url:one('SELECT website FROM prospects WHERE id=?',item.id)!.website,prospectId:item.id}).id;save(op);
      }
      const deadline=Date.now()+10*60*1000;
      while((audit=one('SELECT * FROM audits WHERE id=?',item.auditId??0))?.status==='running'){
        taskState(op,key,'running');if(Date.now()>deadline){item.error='Website crawl exceeded its time limit. Continue research to retry this website.';break;}await delay(250);
      }
      if(audit?.status!=='complete'){item.error=item.error||'Website could not be assessed. Check website availability.';taskState(op,key,'failed',item.error);save(op);continue;}
      taskState(op,key,'complete');task(op,'website-validation:'+item.id,'website validation',item.id);taskState(op,'website-validation:'+item.id,'complete');event(op,'Completed website analysis for '+one('SELECT business_name FROM prospects WHERE id=?',item.id)!.business_name+'.');
      const akey='analysis:'+item.id,t=task(op,akey,'business extraction and evidence analysis',item.id);
      let raw=parse<Row>(audit.findings,{});
      const previousVerification=one('SELECT run_id FROM research_tasks WHERE operation_id=? AND task_key=?',op.id,'targeted:'+item.id);
      const savedTarget=previousVerification?.run_id?one("SELECT findings FROM audits WHERE id=? AND status='complete'",previousVerification.run_id):undefined;
      if(savedTarget&&!item.verificationEvidence){raw=mergeVerificationEvidence(raw,parse<Row>(savedTarget.findings,{})).raw;item.verificationEvidence=evidenceFingerprint(raw);save(op);}

      raw=reevaluateSaved(raw,t.run_id);
      if(raw.analysis){
        recordDiagnostic(op.id,'cache_hit',{businessId:item.id,stage:'Website evidence analysis',cached:true});
        write('UPDATE audits SET findings=? WHERE id=?',JSON.stringify(raw),item.auditId);
      }
      if(!raw.analysis){
        // A reservation without a saved result is an uncertain request, never an automatic retry.
        if(t.run_id&&['pending','interrupted'].includes(one('SELECT status FROM provider_responses WHERE id=?',t.run_id)?.status)){
          item.error='A previous analysis has uncertain completion or billing. Its reservation is retained.';taskState(op,akey,'failed',item.error);continue;
        }
        if(t.state==='failed'){
          const failure=normalizeProviderFailure(parse<Row>(one('SELECT value FROM settings WHERE key=?','provider.failure.'+t.run_id)?.value??'{}',{}),t.stage);
          item.error=failure.category==='policy_rejection'?failure.message:t.error;taskState(op,akey,'failed',item.error);continue;
        }
        const q=analysisQuote(item.id,item.auditId!,op.replacements?.[akey]);
        if(!q.allowed&&/research budget/i.test(q.blockedReason??'')){taskState(op,akey,'review',q.blockedReason);continue;}
        if(!q.allowed)throw new Error(q.blockedReason||'Website analysis is unavailable. Review saved provider diagnostics.');
        within(op,q.estimate,q.allowed);
        op.phase='analyzing';taskState(op,akey,'running');save(op);
        try{for(;;){await providerReady();const fresh=analysisQuote(item.id,item.auditId!,op.replacements?.[akey]);within(op,fresh.estimate,fresh.allowed);dispatched(op,akey);
          try{await executeAnalysis(item.id,item.auditId!,{approved:true,token:fresh.token,retryOf:op.replacements?.[akey]},id=>{if(op.replacements)delete op.replacements[akey];(op.analysisRuns??=[]).push(id);taskState(op,akey,'running',undefined,id);save(op);},undefined,reserve=>within(op,reserve,true));break;}
          catch(e){const attempts=task(op,akey,'analysis',item.id).attempts;
            if(e instanceof ProviderError&&e.category==='rate_limit'&&attempts<3){const seconds=e.response?.providerError?.retryAfterSeconds??2**attempts;event(op,`Analysis temporarily rate limited; retrying after ${seconds} seconds.`);backoffProvider(seconds*1000);await providerReady();continue;}
            if((e as Error).message.startsWith('Analysis response could not be read')&&attempts<2){event(op,'Repairing malformed analysis once using saved source evidence; both requests remain cost-accounted.');continue;}
            throw e;
          }
        }}
        catch(e){const message=(e as Error).message;taskState(op,akey,'failed',message);item.error=message;save(op);
          if(!(e instanceof ProviderError)&&/research budget/i.test(message)){taskState(op,akey,'review',message);item.error=undefined;save(op);continue;}
          if(e instanceof ProviderError&&['invalid_credentials','access_denied','insufficient_credits','spend_limit','usage_limit','provider_configuration','unsupported_model','rate_limit'].includes(e.category))throw e;
          continue;
        }
        raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',item.auditId)!.findings,{});
      }
      taskState(op,akey,raw.analysis?.warnings?.some((w:string)=>w.includes('Provider output was incomplete'))?'review':'complete');
      task(op,'extraction:'+item.id,'business information extraction',item.id);taskState(op,'extraction:'+item.id,raw.analysis?.identity?'complete':'review');
      const vkey='verification:'+item.id;task(op,vkey,'business eligibility assessment',item.id);
      op.phase='verifying';save(op);
      const prospect=one('SELECT * FROM prospects WHERE id=?',item.id)!;
      let verification=persistVerification(item.auditId!,raw,prospect,op.verificationIndustry||op.industry,op.location);
      if(!verification.commercialEligible)item.confirmed=false;else item.error=undefined;
      if(verification.commercialEligible&&!item.confirmed){
        const a=raw.analysis;
        if(op.kind==='find'){
          // Confirm only this requested market; specialties and source coverage remain in the audit.
          saveProspect({business_name:companyLabel(a.identity.value),industry:op.industry,location:op.location,service_categories:a.services.map((c:Row)=>c.value)},'edit',item.id);
          item.confirmed=true;
        }else{op.phase='confirmation';confirmBusinesses(op,[{id:item.id,business_name:prospect.business_name,industry:a.services[0].value,location:a.areas[0].value,services:a.services.map((c:Row)=>c.value)}]);}
        event(op,'Verified market relevance for '+prospect.business_name+'.');
      }
      if(!item.confirmed){
        const targetKey='targeted:'+item.id,previousTarget=task(op,targetKey,'targeted service, contact and about verification',item.id);
        const fingerprint=evidenceFingerprint(raw);
        if(item.verificationEvidence!==fingerprint&&(previousTarget.attempts<2&&(previousTarget.state==='planned'||previousTarget.state==='review'||previousTarget.state==='complete'||previousTarget.state==='running'))){
          item.verificationEvidence=fingerprint;item.verificationVersion=verificationVersion;save(op);
          dispatched(op,targetKey);
          const p=one('SELECT * FROM prospects WHERE id=?',item.id)!;
          const targetedId=enqueueAudit({url:p.website,prospectId:item.id,verification:true}).id;
          taskState(op,targetKey,'running',undefined,targetedId);
          let targeted:Row|undefined;const until=Date.now()+120000;
          while((targeted=one('SELECT * FROM audits WHERE id=?',targetedId))?.status==='running'&&Date.now()<until)await delay(250);
          const additional=parse<Row>(targeted?.findings??'{}',{});
          // Reuse retrieved authority listings only; arbitrary discovery claims are never evidence.
          let discoveryClaims:Row={};try{discoveryClaims=JSON.parse(String(p.notes||'').replace(/^Discovery claims awaiting operator confirmation: /,''));}catch{}
          const externalSources=strings(discoveryClaims.source_urls).filter(url=>{try{const host=new URL(url).hostname;
            return /\.gov$/.test(host)||['bbb.org','chamberofcommerce.com'].some(domain=>host===domain||host.endsWith('.'+domain));}catch{return false;}}).slice(0,2);
          if(targeted?.status==='complete')for(const source of externalSources){
            const skey='public-source:'+item.id+':'+hash(source);const sourceTask=task(op,skey,'targeted public-source verification',item.id);
            const existing=one("SELECT id FROM audits WHERE url=? AND status='complete' AND finished_at>=datetime('now','-7 days') ORDER BY id DESC LIMIT 1",source);
            const sourceId=existing?.id??sourceTask.run_id??enqueueAudit({url:source,sourcePage:true}).id;
            taskState(op,skey,'running',undefined,sourceId);
            let sourceAudit:Row|undefined;const deadline=Date.now()+120000;
            while((sourceAudit=one('SELECT * FROM audits WHERE id=?',sourceId))?.status==='running'&&Date.now()<deadline)await delay(250);
            const pages=parse<Row>(sourceAudit?.findings??'{}',{}).pages??[];
            const normalize=(value:string)=>value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
            const host=new URL(p.website).hostname.replace(/^www\./,'');
            const name=raw.analysis?.identity?.confidence==='high'?raw.analysis.identity.value:p.business_name;
            const supported=pages.filter((page:Row)=>typeof page.text==='string'&&normalize(page.text).includes(normalize(name))&&
              (page.text.includes(host)||(page.links??[]).some((link:string)=>{try{return new URL(link).hostname.replace(/^www\./,'')===host;}catch{return false;}})));
            additional.pages=[...new Map([...(additional.pages??[]),...supported.map((page:Row)=>({...page,observedAt:sourceAudit?.finished_at,sourceType:'Retrieved public authority listing'}))].map((page:Row)=>[page.url,page])).values()];
            taskState(op,skey,supported.length?'complete':'review',supported.length?undefined:'Public source did not corroborate both business identity and official website.');
          }
          const merged=mergeVerificationEvidence(raw,additional);
          if(targeted?.status==='complete'&&merged.changed){
            // Retain the successful analysis and all prior findings on the original audit.
            raw=merged.raw;
            persistVerification(item.auditId!,raw,p,op.verificationIndustry||op.industry,op.location);
            write('UPDATE audits SET findings=? WHERE id=?',JSON.stringify(raw),item.auditId);
            item.verificationEvidence=evidenceFingerprint(raw);taskState(op,targetKey,'complete');save(op);continue;
          }
          verification.reasons.push('targeted_verification_no_new_evidence');raw.verification=verification;
          write('UPDATE audits SET findings=? WHERE id=?',JSON.stringify(raw),item.auditId);
          taskState(op,targetKey,'review','targeted_verification_no_new_evidence');
        }
      }
      recordDiagnostic(op.id,'verification',{businessId:item.id,eligible:!!item.confirmed,exploratoryEligible:verification.exploratoryEligible,commercialEligible:verification.commercialEligible,reasons:verification.reasons,...verification.counts});
      taskState(op,vkey,item.confirmed?'complete':'review',item.confirmed?undefined:'Identity, services or explicit service coverage remains uncertain. Other businesses continue.');
      break;
    }}catch(e){
      const message=(e as Error).message;
      // Account-wide provider failures and uncertain billing require an operator;
      // a single malformed business record must not stop the remaining cohort.
      if(e instanceof ProviderError&&['invalid_credentials','access_denied','insufficient_credits','spend_limit','usage_limit','provider_configuration','unsupported_model','rate_limit'].includes(e.category)||/uncertain completion or billing/.test(message))throw e;
      item.error=message;
      for(const t of rows("SELECT task_key FROM research_tasks WHERE operation_id=? AND business_id=? AND state='running'",op.id,item.id))taskState(op,t.task_key,'failed',message);
      task(op,'verification:'+item.id,'business eligibility assessment',item.id);taskState(op,'verification:'+item.id,'review',message);
      recordDiagnostic(op.id,'business_failure',{businessId:item.id,category:'verification_failure'});save(op);
    }});
    if(op.kind==='find'){prepareRequestedMarket(op);syncRequestedMembers(op);}
    reconcileVerification(op);
    if(qualifiedCount(op)>=(op.count??10))for(const t of rows("SELECT task_key FROM research_tasks WHERE operation_id=? AND task_key LIKE 'discovery-extra:%' AND state IN ('planned','review') AND run_id IS NULL",op.id))
      taskState(op,t.task_key,'skipped','Qualified target reached; no additional discovery required.');
    const beforeReplacement=op.items.length;
    if(op.kind==='find'&&!op.discoveryStopped){
      while(qualifiedCount(op)<(op.count??10)&&(op.discoveryRound??0)<discoveryRounds(op)){
        const round=(op.discoveryRound??0)+1,key='discovery-extra:'+round;
        const previous=task(op,key,'additional discovery');
        if(previous.run_id&&!op.replacements?.[key]){
          const status=one('SELECT status FROM provider_responses WHERE id=?',previous.run_id)?.status;
          if(status!=='discovered'){const d=readDiscoveryDiagnostics(previous.run_id);taskState(op,key,'failed',d?.message);if(d?.category==='policy_rejection'){op.discoveryStopped=true;save(op);break;}op.discoveryRound=round;event(op,'Supplemental discovery did not produce usable candidates. Saved evidence and reservation retained; checking the next bounded distinct search.');save(op);continue;}
          const before=op.items.length;op.discoveryRun=previous.run_id;importDiscovered(op);op.discoveryRound=round;
          taskState(op,key,'complete');save(op);if(op.items.length===before)continue;break;
        }
        const replacement=op.replacements?.[key];
        const input=replacement?{...savedDiscoveryInput(replacement),retryOf:replacement}:nextDiscoveryInput(op);
        const q=discoveryEstimate(input);
        if(!q.allowed||committed(op)+q.estimate+(op.measurementReserve??0)>op.maxBudget+1e-10){
          op.discoveryStopped=true;taskState(op,key,'review',q.blockedReason||researchBudgetError(op.maxBudget,committed(op),q.estimate).message);save(op);break;
        }
        const before=op.items.length;taskState(op,key,'running');op.phase='discovering';save(op);dispatched(op,key);
        await discover({...input,approved:true,token:q.token},undefined,id=>{op.discoveryRun=id;(op.discoveryRuns??=[]).push(id);if(op.replacements)delete op.replacements[key];taskState(op,key,'running',undefined,id);save(op);});
        const diagnostics=op.discoveryRun?readDiscoveryDiagnostics(op.discoveryRun):null;
        if(diagnostics&&(!diagnostics.apiSucceeded||one('SELECT status FROM provider_responses WHERE id=?',op.discoveryRun)?.status==='failed')){
          taskState(op,key,'failed',diagnostics.message);op.discoveryStopped=true;op.error=diagnostics.message;event(op,diagnostics.message);break;
        }
        importDiscovered(op);op.discoveryRound=round;taskState(op,key,'complete');
        event(op,`Additional discovery found ${op.items.length-before} distinct businesses.`);
        save(op);if(op.items.length===before)continue;break;
      }
      if((op.discoveryRound??0)>=discoveryRounds(op)){op.discoveryStopped=true;save(op);}
    }
    if(op.items.length===beforeReplacement||qualifiedCount(op)>=(op.count??10))break;
    }
    // Advanced confirmations made before authorization have four base questions.
    // Fill their authorized coverage without replacing successful searches.
    if(op.kind==='analyze')for(const g of op.groups.filter(g=>g.prospectIds?.length!==0)){
      const versions=g.versionIds.map(id=>one('SELECT * FROM prompt_versions WHERE id=?',id)!);
      for(const service of new Set(versions.map(v=>v.service))){const base=versions.find(v=>v.service===service)!;
        const extra=customerQuestions(service,base.location,[],op.coverage??10).filter(q=>!versions.some(v=>v.query===q.query&&v.service===q.service&&v.location===q.location&&v.intent===q.intent));
        const missing=op.measurementPlan?0:Math.max(0,(op.coverage??10)-versions.filter(v=>v.service===service).length);
        for(const q of extra.slice(0,missing)){const query=q.query;checkBrand(g.marketId,query);const pid=write('INSERT INTO market_prompts(market_id) VALUES(?)',g.marketId).lastInsertRowid;const vid=Number(write('INSERT INTO prompt_versions(prompt_id,query,service,location,intent) VALUES(?,?,?,?,?)',pid,query,q.service,q.location,q.intent).lastInsertRowid);write('INSERT INTO campaign_prompts VALUES(?,?)',g.campaignId,vid);g.versionIds.push(vid);}
      }
    }
    if(op.kind==='find'&&!op.questionPreparation){
      // Finalize before the first search. Never replace a measured campaign or
      // mutate saved prompt versions during recovery.
      const started=op.groups.some(g=>one('SELECT id FROM market_runs WHERE campaign_id=? LIMIT 1',g.campaignId));
      let generated:any[]=[];let generatedRun:number|undefined;const validation:unknown[]=[];
      for(const id of [...(op.discoveryRuns??[]),...(op.discoveryRun?[op.discoveryRun]:[])]){
        try{const data=parseAnalysis(one("SELECT answer FROM provider_responses WHERE id=? AND status='discovered'",id)?.answer??'') as Row;
          if(Array.isArray(data.customerQuestions)&&data.customerQuestions.length){
            const prepared=prepareGeneratedQuestions(op.location,data.customerQuestions,op.industry,query=>{for(const g of op.groups)checkBrand(g.marketId,query);});
            try{for(const g of op.groups)for(const q of prepared.questions)checkBrand(g.marketId,q.query);}
            catch(error){validation.push({runId:id,...prepared,brandFailure:(error as Error).message});continue;}
            validation.push({runId:id,...prepared});
            if(!prepared.validation.questions.length)continue;
            generated=prepared.questions.map(q=>({...q,rationale:'Retained or repaired locally from saved discovery; see validation diagnostics.'}));generatedRun=id;break;
          }
        }catch(error){validation.push({runId:id,parseFailure:(error as Error).message});}
      }
      if(!started){
        const cohort=op.items.filter(i=>i.confirmed).map(i=>{const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',i.auditId)?.findings??'{}',{});return {id:i.id,services:raw.verification?.services??raw.analysis?.services??[]};});
        const prepared=prepareCohortQuestions(op.industry,op.location,generated.length?generated:customerQuestions(op.industry,op.location,cohort.flatMap(b=>b.services)),cohort);
        validation.push({stage:'verified_cohort',...prepared});
        const allocation=allocatePurchasingQuestions(op.industry,op.location,prepared.questions,cohort);
        validation.push({stage:'purchasing_allocation',...allocation});
        const questions=op.measurementPlan?allocation.questions.filter(q=>recommendationIntent(q.query).recommendationEligible).slice(0,6):allocation.questions.slice(0,op.coverage??10);
        db.transaction(()=>{for(const g of op.groups){
          for(const id of g.versionIds)write('DELETE FROM campaign_prompts WHERE campaign_id=? AND version_id=?',g.campaignId,id);
          g.versionIds=questions.map(q=>{checkBrand(g.marketId,q.query);const pid=write('INSERT INTO market_prompts(market_id) VALUES(?)',g.marketId).lastInsertRowid;
            const id=Number(write('INSERT INTO prompt_versions(prompt_id,query,service,location,intent,purchasing) VALUES(?,?,?,?,?,?)',pid,q.query,q.service,q.location,q.intent,JSON.stringify(q.purchasing)).lastInsertRowid);
            write('INSERT INTO campaign_prompts VALUES(?,?)',g.campaignId,id);return id;});
        }})();
      }
      op.questionPreparation={source:started?'saved_campaign':generated.length?'discovery_generated':'fallback',runId:generatedRun,validation,
        reason:started?'Existing measurement questions preserved.':generated.length?'Industry purchasing decisions generated within the authorized discovery request; six selection and four informational questions validated.':'Saved discovery lacks a valid generated set; provisional purchasing questions retained.'};save(op);
    }
    task(op,'intent-preparation','shared customer-intent search preparation');taskState(op,'intent-preparation',op.groups.length?'complete':'review');
    op.phase='measuring';op.measurementReserve=0;save(op);
    const measurementTasks=op.groups.filter(g=>op.kind==='find'||g.prospectIds?.length!==0).flatMap(g=>g.versionIds.flatMap(versionId=>(op.measurementPlan?.providers??['openai'] as const).map(provider=>({g,versionId,provider}))));
    const measure=async({g,versionId,provider}:typeof measurementTasks[number])=>{
      const key='visibility:'+measurementKey(op,g.campaignId,versionId,provider),t=task(op,key,'AI visibility measurement');
      try{
      await providerReady(provider);
      let q=quote(g.marketId,versionId,provider,g.campaignId,op.retries?.[measurementKey(op,g.campaignId,versionId,provider)]);
      if(q.cached){
        recordDiagnostic(op.id,'cache_hit',{runId:q.cached,campaignId:g.campaignId,stage:'AI visibility measurement',cached:true});
        const status=one('SELECT status FROM provider_responses WHERE id=?',q.cached)?.status;
        taskState(op,key,status==='confirmed'?'complete':'failed',status==='confirmed'?undefined:one('SELECT error FROM provider_responses WHERE id=?',q.cached)?.error||'Saved request '+status+'. Review before replacing an uncertain or unsuccessful request.',q.cached);return;
      }
      if(committed(op)+q.reserve>op.maxBudget+1e-10){taskState(op,key,'review',researchBudgetError(op.maxBudget,committed(op),q.reserve).message);return;}
      within(op,q.reserve,q.allowed);taskState(op,key,'running');
      let r:Awaited<ReturnType<typeof execute>>;
      for(;;){await providerReady(provider);q=quote(g.marketId,versionId,provider,g.campaignId,op.retries?.[measurementKey(op,g.campaignId,versionId,provider)]);within(op,q.reserve,q.allowed);dispatched(op,key);r=await execute({id:g.marketId},{provider,versionId,campaignId:g.campaignId,retryOf:op.retries?.[measurementKey(op,g.campaignId,versionId,provider)],approved:true,token:q.token},reserve=>within(op,reserve,true));
        const failure=normalizeProviderFailure(parse<Row>(one('SELECT value FROM settings WHERE key=?','provider.failure.'+r.id)?.value??'{}',{}));
        const count=task(op,key,'visibility').attempts;
        if(!(op.measurementPlan?['rate_limit','api_failure','provider_timeout','transport_failure']:['rate_limit']).includes(failure.category)||count>=3)break;
        const seconds=failure.providerError?.retryAfterSeconds??2**count;
        event(op,`${provider} search temporarily interrupted (${failure.category}); retry ${count+1} of 3 after ${seconds} seconds.`);
        backoffProvider(seconds*1000,provider);await providerReady(provider);(op.retries??={})[measurementKey(op,g.campaignId,versionId,provider)]=r.id;save(op);
        q=quote(g.marketId,versionId,provider,g.campaignId,r.id);within(op,q.reserve,q.allowed);
      }
      taskState(op,key,r.status==='confirmed'?'complete':'failed',r.status==='confirmed'?undefined:one('SELECT error FROM provider_responses WHERE id=?',r.id)?.error||'Search unsuccessful; excluded from visibility rates.',r.id);
      event(op,`Completed ${op.groups.flatMap(group=>requestStates(op,group)).filter(r=>r.status==='confirmed').length} shared AI searches.`);
      if(r.status!=='confirmed'){
        const error=one('SELECT error FROM provider_responses WHERE id=?',r.id)?.error||'';
        const failure=normalizeProviderFailure(parse<Row>(one('SELECT value FROM settings WHERE key=?','provider.failure.'+r.id)?.value??'{}',{}));
        if(['invalid_credentials','access_denied','insufficient_credits','spend_limit','usage_limit','provider_configuration','unsupported_model'].includes(failure.category)){throw new Error(error);}
      }
      }catch(e){(op.requestErrors??={})[measurementKey(op,g.campaignId,versionId,provider)]=(e as Error).message;op.error=(e as Error).message;taskState(op,key,/research budget/i.test((e as Error).message)?'review':'failed',(e as Error).message);save(op);return;}
    };
    if(op.measurementPlan)await concurrentEach(op.measurementPlan.providers,3,async provider=>{await concurrentEach(measurementTasks.filter(t=>t.provider===provider),1,measure);});
    else await concurrentEach(measurementTasks,2,measure);
    const planningCache=new Map<string,any>();
    const ranked=op.holisticResearch?op.items.map(item=>{
      const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',item.auditId??0)?.findings??'{}',{}),g=op.groups.find(g=>g.prospectIds?.includes(item.id));
      const score=item.confirmed?(optimizationPlan({...raw,industry:op.industry},g?visibilityFor(item.id,g.campaignId,planningCache):{},raw).prospectAssessment?.opportunityQuality.supported??0):-1;
      return {item,score};
    }).sort((a,b)=>b.score-a.score).map(r=>r.item):op.items;
    for(const item of ranked){await yieldWorker();const key='optimization:'+item.id;task(op,key,'business-specific optimization planning',item.id);
      task(op,'competition:'+item.id,'competitive analysis',item.id);
      const group=op.groups.find(g=>g.prospectIds?g.prospectIds.includes(item.id):g.marketId===one('SELECT market_id FROM prospects WHERE id=?',item.id)?.market_id);
      try{
      const visibility=item.confirmed&&group?visibilityFor(item.id,group.campaignId,planningCache):undefined;
      // Free cited-page research shares the crawl store across businesses and operations.
      // Rank independent official-site candidates by distinct shared selection
      // responses. Research is free, bounded and reused across prospects.
      const selectionVisibility={...visibility,observedCompetitors:(visibility?.observedCompetitors??[]).filter(c=>{
        const response=visibility?.observations.find(o=>o.id===c.responseId);
        if(!response)return false;
        const classification=classifyAnswer(response.answer||'',[c.name],'',[],response.query);
        return classification.recommended&&!classification.reviewRequired;
      })};
      const knownWebsites=op.items.map(i=>one('SELECT website FROM prospects WHERE id=?',i.id)?.website).filter(Boolean);
      for(const {url} of competitorResearchCandidates(selectionVisibility,knownWebsites)){
        const sourceKey='competitor-source:'+hash(url);
        const sourceTask=task(op,sourceKey,'shared cited competitor page');
        const cached=one("SELECT id FROM audits WHERE url=? AND status='complete' AND finished_at>=datetime('now','-7 days') ORDER BY id DESC LIMIT 1",url);
        if(cached){taskState(op,sourceKey,'complete',undefined,cached.id);continue;}
        if(['complete','review','failed'].includes(sourceTask.state))continue;
        try{
          const sourceId=sourceTask.run_id??enqueueAudit({url,sourcePage:true}).id;
          taskState(op,sourceKey,'running',undefined,sourceId);
          let saved:Row|undefined;const deadline=Date.now()+120000;
          while((saved=one('SELECT status FROM audits WHERE id=?',sourceId))?.status==='running'&&Date.now()<deadline)await delay(250);
          taskState(op,sourceKey,saved?.status==='complete'?'complete':'review',saved?.status==='complete'?undefined:'Cited competitor page unavailable; no advantage inferred.',sourceId);
        }catch{taskState(op,sourceKey,'review','Cited competitor page could not be inspected; saved responses remain available.');}
      }
      taskState(op,'competition:'+item.id,visibility?.count?'complete':'review',visibility?.count?undefined:'No eligible observations available for competitor comparison.');
      await acquireEcosystem(op,item,visibility??{});
      const audit=one('SELECT status,findings FROM audits WHERE id=?',item.auditId??0);
      const raw=parse<Row>(audit?.findings??'{}',{});
      const plan=timedDiagnostic(op.id,'optimization_planning',()=>optimizationPlan({...raw,industry:op.industry},visibility,raw),{businessId:item.id});
      if(audit?.status==='complete')write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.plan.'+op.id+'.'+item.id,JSON.stringify(plan));
      taskState(op,key,audit?.status==='complete'?'complete':'failed');
      recordDiagnostic(op.id,'optimization_counts',{businessId:item.id,opportunities:plan.opportunities.length});
      }catch{taskState(op,'competition:'+item.id,'failed','Visibility aggregation needs review for this business.');taskState(op,key,'failed','Optimization calculation needs review for this business.');recordDiagnostic(op.id,'business_failure',{businessId:item.id,category:'planning_failure'});}
    }
    const incomplete=rows("SELECT task_key,business_id FROM research_tasks WHERE operation_id=? AND state IN ('failed','review','running')",op.id)
      .filter(t=>!t.business_id||op.items.some(i=>i.id===t.business_id&&i.confirmed)&&!/^targeted:|^verification:|^extraction:|^competition:/.test(t.task_key)).length;
    const budgetTask=one("SELECT error FROM research_tasks WHERE operation_id=? AND state='review' AND error LIKE '%research budget%' LIMIT 1",op.id);
    if(budgetTask)op.error=budgetTask.error;
    op.phase=incomplete||qualifiedCount(op)<(op.kind==='find'?(op.count??10):1)?'partially_complete':'complete';
    event(op,op.phase==='complete'?'Research complete. Review supported optimization plans.':'Research partially complete. Available findings are retained; review grouped exceptions.');
  }
  let worker=false;
  function requiresOperator(error:unknown){
    return error instanceof ProviderError&&['invalid_credentials','access_denied','insufficient_credits','spend_limit','usage_limit','provider_configuration','unsupported_model','provider_timeout'].includes(error.category)||
      /uncertain|billing|API (?:setup|key|credits)|enabled provider|credential|provider configuration|pricing/i.test((error as Error).message);
  }
  async function drain(){
    if(worker||!db.open)return;worker=true;
    try{for(;;){
      const job=db.transaction(()=>{const row=one("SELECT operation_id FROM research_jobs WHERE state='queued' ORDER BY updated_at LIMIT 1");if(!row)return;
        if(!write("UPDATE research_jobs SET state='running',owner=?,updated_at=CURRENT_TIMESTAMP WHERE operation_id=? AND state='queued'",owner,row.operation_id).changes)return;return row;}).immediate();
      if(!job)break;
      const op=get(job.operation_id);active.add(op.id);
      try{
        for(let recovery=0;;recovery++)try{await withResearchDiagnostics(op.id,()=>autonomous(op));break;}
        catch(e){
          if(recovery||requiresOperator(e)||/research budget/i.test((e as Error).message))throw e;
          event(op,'Recovering saved processing work once within the existing authorization. Successful requests are reused.');
        }
      }catch(e){
        const message=(e as Error).message;
        for(const t of rows("SELECT task_key FROM research_tasks WHERE operation_id=? AND state='running'",op.id))taskState(op,t.task_key,'failed',message);
        if(/research budget/i.test(message)){op.phase='partially_complete';op.discoveryStopped=true;op.error=message;event(op,'Research finished within its authorization; available qualified results and outstanding reservations are retained.');}
        else if(requiresOperator(e))pause(op,message);
        else {op.phase='partially_complete';op.discoveryStopped=true;op.error=message;event(op,'Research finished after bounded processing recovery. Available findings and detailed failure diagnostics are retained.');}
      }finally{active.delete(op.id);write("UPDATE research_jobs SET state='idle',updated_at=CURRENT_TIMESTAMP WHERE operation_id=?",op.id);prepareFinishedView(op);}
    }}finally{worker=false;}
  }
  const wake=()=>{const timer=setTimeout(()=>void drain(),0);timer.unref();};
  const watchdog=setInterval(()=>{if(!db.open){clearInterval(watchdog);return;}recoverStaleRequests();
    for(const job of rows("SELECT operation_id FROM research_jobs WHERE state='running'"))if(!active.has(job.operation_id))write("UPDATE research_jobs SET state='queued',owner=NULL WHERE operation_id=?",job.operation_id);
    wake();
  },5000);watchdog.unref();
  wake();
  router.post('/research/:id/authorize',(req,res)=>{
    const b=z.object({approved:z.literal(true),maxBudget:z.number().finite().positive(),coverage:z.number().int().min(4).max(10).default(10),recoverDiscovery:z.boolean().default(false),budgetOnly:z.boolean().default(false)}).parse(req.body);
    const op=db.transaction(()=>{const op=get(req.params.id);if(active.has(op.id))return op;
      if(b.budgetOnly){
        if(b.maxBudget<Math.max(op.maxBudget,committed(op)))throw new Error('Authorization cannot reduce the existing budget or committed expenditure.');
        op.maxBudget=b.maxBudget;op.authorization={at:new Date().toISOString(),scope:op.kind==='find'?op.industry+' in '+op.location:op.website,budget:b.maxBudget};save(op);return op;
      }
      if(b.recoverDiscovery){const recovery=discoveryRecovery(op);if(!recovery?.canRecover)throw new Error('A distinct discovery pass is unavailable within the current authorization. Review the shortfall assessment.');op.discoveryStopped=false;}
      if(b.maxBudget>op.maxBudget&&(op.discoveryRound??0)<discoveryRounds(op))op.discoveryStopped=false;
      if(!op.items.length&&op.discoveryRun){
        const diagnostics=readDiscoveryDiagnostics(op.discoveryRun);
        const status=one('SELECT status FROM provider_responses WHERE id=?',op.discoveryRun)?.status;
        if((diagnostics&&['invalid_credentials','insufficient_credits','spend_limit','usage_limit','provider_configuration','unsupported_model','rate_limit','provider_timeout'].includes(diagnostics.category))||status==='interrupted'){
          op.discoveryRuns=[...new Set([...(op.discoveryRuns??[]),op.discoveryRun])];op.retryOf=op.discoveryRun;op.discoveryRun=undefined;
          event(op,'Continue research explicitly authorized a replacement discovery request. Prior completion and billing may be uncertain; all previous reservations remain committed.');
        }
      }
      if(b.maxBudget<Math.max(op.maxBudget,committed(op)))throw new Error('Authorization cannot reduce the existing budget or committed expenditure.');
      for(const t of rows("SELECT * FROM research_tasks WHERE operation_id=? AND state='failed'",op.id)){
        if(!t.run_id&&/research budget/i.test(t.error??''))taskState(op,t.task_key,'planned');
        const discoveryFailure=t.task_key.startsWith('discovery-extra:')?readDiscoveryDiagnostics(t.run_id):null;
        if(discoveryFailure?.category==='provider_timeout'||t.task_key.startsWith('discovery-extra:')&&one('SELECT status FROM provider_responses WHERE id=?',t.run_id)?.status==='interrupted'){
          (op.replacements??={})[t.task_key]=t.run_id;op.discoveryStopped=false;
          event(op,'Continue research authorized a replacement for '+t.stage+'. Previous discovery batches and reservations are retained.');
        }
        const failure=normalizeProviderFailure(parse<Row>(one('SELECT value FROM settings WHERE key=?','provider.failure.'+t.run_id)?.value??'{}',{}),t.stage);
        if(failure.category==='policy_rejection'){
          taskState(op,t.task_key,'failed',failure.message);const item=op.items.find(i=>i.id===t.business_id);if(item)item.error=failure.message;
        }
        if(['invalid_credentials','insufficient_credits','spend_limit','usage_limit','provider_configuration','unsupported_model','rate_limit','provider_timeout'].includes(failure.category)){
          if(failure.category==='provider_timeout'&&t.task_key.startsWith('analysis:'))(op.replacements??={})[t.task_key]=t.run_id;
          taskState(op,t.task_key,'planned');const item=op.items.find(i=>i.id===t.business_id);if(item)item.error=undefined;
          if(t.stage==='AI visibility measurement'){
            const parts=t.task_key.split(':');(op.retries??={})[parts.slice(1).join(':')]=t.run_id;
          }
        }
      }
      op.maxBudget=b.maxBudget;op.coverage=b.coverage;op.authorization={at:new Date().toISOString(),scope:op.kind==='find'?op.industry+' in '+op.location:op.website,budget:b.maxBudget};
      op.phase='queued';op.error=undefined;save(op);
      write("INSERT INTO research_jobs(operation_id,state) VALUES(?,'queued') ON CONFLICT(operation_id) DO UPDATE SET state='queued',updated_at=CURRENT_TIMESTAMP WHERE research_jobs.state<>'running'",op.id);return op;
    }).immediate();wake();res.status(202).json(snapshot(op));
  });
  function screen(op:Operation){
    op.phase='screening';
    for(const item of op.items){
      if(item.auditId||item.error)continue;
      try{const p=one('SELECT * FROM prospects WHERE id=?',item.id)!;
        const previous=one('SELECT id,status,url FROM audits WHERE prospect_id=? ORDER BY id DESC LIMIT 1',item.id);
        item.auditId=previous&&previous.url===p.website&&['complete','running'].includes(previous.status)?previous.id:enqueueAudit({url:p.website,prospectId:p.id}).id;
      }catch(e){item.error=String((e as Error).message);}
      save(op);
    }
    save(op);advance(op);
  }
  function importDiscovered(op:Operation){
    const run=one('SELECT r.market_id,s.status,s.error FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.id=?',op.discoveryRun);
    if(!run||run.status!=='discovered')throw new Error(run?.error||'Discovery did not finish. Saved results and uncertain charges are retained. Start a new search to request another paid attempt.');
    op.marketId=run.market_id;
    // Reuse existing businesses; accept queue entries for screening, never for qualification.
    const recorded=one('SELECT value FROM settings WHERE key=?','discovery.candidates.'+op.discoveryRun);
    const hosts=recorded?parse<string[]>(recorded.value,[]):null;
    const candidates=rows('SELECT * FROM discovery_queue WHERE source=?','OpenAI web search').filter(c=>hosts===null?c.market_id===op.marketId:hosts.includes(c.website_key));
    for(const c of candidates){
      if(c.status==='Dismissed')continue;
      try{const existing=one('SELECT id FROM prospects WHERE website_key=? AND archived_at IS NULL',c.website_key);
        if(!existing&&one('SELECT id FROM prospects WHERE website_key=? AND archived_at IS NOT NULL',c.website_key))continue;
        if(qualifiedCount(op)>=(op.count??10))break;
        const id=existing?.id??saveProspect(JSON.parse(c.payload),'merge');
        if(!op.items.some(i=>i.id===id))op.items.push({id});
        write("UPDATE discovery_queue SET prospect_id=?,status='Accepted' WHERE id=?",id,c.id);
      }catch(e){op.error='One candidate could not be imported: '+(e as Error).message;}
      save(op);
    }
    // Discovery already deduplicates against prospects; include those matching this market too.
    const known=hosts===null?rows('SELECT id FROM prospects WHERE market_id=? AND archived_at IS NULL',op.marketId):hosts.flatMap(host=>rows('SELECT id FROM prospects WHERE website_key=? AND archived_at IS NULL',host));
    for(const p of known)if(qualifiedCount(op)<(op.count??10)&&!op.items.some(i=>i.id===p.id))op.items.push({id:p.id});
    if(!op.items.length){
      const d=readDiscoveryDiagnostics(op.discoveryRun!);
      op.error=run.error||d?.message||'No importable businesses. Review saved discovery candidates for dismissed, archived or duplicate businesses before retrying.';
      if(d?.accepted){op.error='Discovered businesses were already archived, dismissed, or failed import. Review these businesses in Advanced workspace before starting another search.';d.category='duplicate_businesses';d.message=op.error;saveDiscoveryDiagnostics(op.discoveryRun!,d);}
      op.phase='discovery_empty';save(op);return;
    }
    screen(op);
  }
  function prepareFinishedView(op:Operation){
    // Finalize the existing operator view once while the worker's evidence and
    // classification caches are warm, rather than charging the first open for it.
    if(['complete','partially_complete'].includes(op.phase))try{snapshot(op,{summary:true});}catch{/* Optional view preparation cannot invalidate completed research. */}
  }
  function launch(op:Operation,work:()=>Promise<void>){
    if(active.has(op.id))throw new Error('This operation is already running.');
    active.add(op.id);save(op);
    recordExecutionBuild(op.id);void withResearchDiagnostics(op.id,work).catch(e=>{op.error=(e as Error).message;op.phase='interrupted';save(op);}).finally(()=>{
      active.delete(op.id);
      prepareFinishedView(op);
    });
  }
  router.get('/research',(_req,res)=>res.json(rows("SELECT key,value FROM settings WHERE key LIKE 'research.operation.%' ORDER BY key DESC").map(r=>{
    const id=r.key.slice(prefix.length);
    try{const op=advance(readOperation(r.value,id));return {id:op.id,kind:op.kind,industry:op.industry,location:op.location,website:op.website,phase:op.phase,createdAt:op.createdAt};}
    catch{return {id,phase:'unavailable',createdAt:'',loadIssue:'Saved record needs recovery. Original data retained.'};}
  }).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))));
  router.post('/research',(req,res)=>{
    const b=z.discriminatedUnion('kind',[
      z.object({kind:z.literal('find'),holisticResearch:z.boolean().default(true),expandedEcosystem:z.boolean().optional(),industry:field,location:field,count:z.union([z.literal(10),z.literal(25),z.literal(50)]).default(10),approved:z.literal(true).optional(),maxBudget:z.number().finite().positive()}),
      z.object({kind:z.literal('analyze'),holisticResearch:z.boolean().default(true),expandedEcosystem:z.boolean().optional(),approved:z.literal(true).optional(),location:z.string().trim().max(150).default(''),website:z.string().trim().min(1).max(2000),maxBudget:z.number().finite().positive().default(2)})
    ]).parse(req.body);
    const op:Operation={holisticResearch:b.holisticResearch,expandedEcosystem:b.expandedEcosystem,measurementPlan:newMeasurementPlan(),id:randomUUID(),kind:b.kind,industry:b.kind==='find'?b.industry:'',location:b.location,
      count:b.kind==='find'?b.count:10,website:b.kind==='analyze'?normalizeWebsite(b.website):'',maxBudget:b.maxBudget,phase:b.kind==='find'?'discovery_approval':'screening',items:[],groups:[],createdAt:new Date().toISOString()};
    if(b.kind==='analyze'){
      const host=new URL(op.website).hostname.replace(/^www\./,'').replace(/\.$/,'');
      const existing=one('SELECT id FROM prospects WHERE website_key=?',host);
      if(existing&&one('SELECT archived_at FROM prospects WHERE id=?',existing.id)?.archived_at)throw new Error('This business is archived. Review it in Advanced workspace first.');
      op.items.push({id:existing?.id??saveProspect({website:op.website})});screen(op);
    }
    if(b.approved){op.coverage=10;op.authorization={at:new Date().toISOString(),scope:op.kind==='find'?op.industry+' in '+op.location:op.website,budget:op.maxBudget};op.phase='queued';}
    db.transaction(()=>{save(op);if(b.approved)write("INSERT INTO research_jobs(operation_id,state) VALUES(?,'queued')",op.id);})();
    if(b.approved)wake();res.status(201).json(snapshot(op));
  });
  router.post('/research/:id/businesses/:businessId/recover',(req,res)=>{
    const op=get(req.params.id),businessId=z.coerce.number().int().positive().parse(req.params.businessId);
    if(active.has(op.id))throw new Error('Wait for the running operation before recovering saved evidence.');
    if(!op.items.some(i=>i.id===businessId))throw new Error('Business does not belong to this research.');
    db.transaction(()=>recoverSavedOperation(op,businessId))();res.json(snapshot(op));
  });
  router.post('/research/:id/businesses/:businessId/retry-website',(req,res)=>{
    const op=get(req.params.id),businessId=z.coerce.number().int().positive().parse(req.params.businessId);
    if(active.has(op.id))throw new Error('Wait for current work to finish before retrying this website.');
    const item=op.items.find(i=>i.id===businessId);if(!item)throw new Error('Business does not belong to this research.');
    // Recover every existing result first. This endpoint permits only a free crawl.
    db.transaction(()=>recoverSavedOperation(op,businessId))();
    const original=item.auditId,raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',original??0)?.findings??'{}',{});
    const p=one('SELECT * FROM prospects WHERE id=?',businessId)!;
    const auditId=enqueueAudit({url:p.website,prospectId:businessId,verification:!!raw.pages?.length}).id;
    const key='crawl-recovery:'+businessId;task(op,key,'website validation and crawling',businessId);taskState(op,key,'running',undefined,auditId);op.phase='screening';
    launch(op,async()=>{
      let audit:Row|undefined;const deadline=Date.now()+120000;
      while((audit=one('SELECT * FROM audits WHERE id=?',auditId))?.status==='running'&&Date.now()<deadline)await delay(250);
      if(audit?.status==='complete'){
        if(raw.pages?.length&&original){const merged=mergeVerificationEvidence(raw,parse<Row>(audit.findings,{}));write('UPDATE audits SET findings=? WHERE id=?',JSON.stringify(merged.raw),original);}
        else item.auditId=auditId;
        item.error=undefined;taskState(op,key,'complete');db.transaction(()=>recoverSavedOperation(op,businessId))();
      }else{item.error='Website retry did not produce completed evidence. Review the crawl failure before trying again.';taskState(op,key,'failed',item.error);}
      op.phase='partially_complete';save(op);
    });res.status(202).json(snapshot(op));
  });
  router.get('/research/:id',async(req,res)=>{
    const op=get(req.params.id);
    const businessId=req.query.view==='summary'&&req.query.businessId!==undefined?z.coerce.number().int().positive().parse(req.query.businessId):undefined;
    if(businessId!==undefined&&!op.items.some(i=>i.id===businessId))throw Object.assign(new Error('Business does not belong to this research.'),{status:404});
    const started=performance.now();
    const data=snapshot(op,{summary:req.query.view==='summary',businessId});
    res.setHeader('Server-Timing',`research;dur=${(performance.now()-started).toFixed(1)}`);
    res.setHeader('Cache-Control','no-store');
    await sendResearchJson(req,res,req.query.view==='summary'?researchSummary(data,businessId):data);
  });
  const ecosystemSelection=z.object({businessIds:z.array(z.number().int().positive()).min(1).max(50),provider:z.enum(['openai','claude','gemini','perplexity','grok']).default('openai'),replaceRunIds:z.array(z.number().int().positive()).max(100).default([])});
  function externalEstimate(op:Operation,input:unknown){
    const b=ecosystemSelection.parse(input);
    const ids=[...new Set(b.businessIds)];
    const quotes=ids.map(id=>{
      const item=op.items.find(i=>i.id===id&&i.auditId&&i.confirmed);if(!item)throw new Error('Select confirmed assessed businesses from this research operation.');
      const raw=parse<Row>(one("SELECT findings FROM audits WHERE id=? AND status='complete'",item.auditId)?.findings??'{}',{});
      if(!raw.url||!raw.analysis)throw new Error('Completed original website analysis is required.');
      return {businessId:id,sourceHash:hash(raw),...ecosystemSearchQuote({...raw,industry:op.industry,researchLocation:op.location},id,b.provider,b.replaceRunIds)};
    });
    const estimate=quotes.reduce((s,q)=>s+q.estimate,0),allowed=quotes.every(q=>q.allowed)&&committed(op)+estimate+(op.measurementReserve??0)<=op.maxBudget+1e-10;
    return {provider:b.provider,quotes,estimate,allowed,remainingBudget:Math.max(0,op.maxBudget-committed(op)-(op.measurementReserve??0)),token:hash([op.id,op.maxBudget,quotes.map(q=>q.token)]),authorizationRequired:true,additionalPaidRequests:quotes.reduce((s,q)=>s+q.requests.filter(r=>!r.cached).length,0)};
  }
  router.post('/research/:id/ecosystem-estimate',(req,res)=>{
    const op=get(req.params.id);res.json(withResearchDiagnostics(op.id,()=>externalEstimate(op,req.body)));
  });
  router.post('/research/:id/ecosystem-authorize',(req,res)=>{
    const b=ecosystemSelection.extend({approved:z.literal(true),token:z.string().length(64)}).parse(req.body);
    const op=get(req.params.id);if(active.has(op.id))throw new Error('Wait for current research to finish.');
    db.transaction(()=>withResearchDiagnostics(op.id,()=>{
      const q=externalEstimate(op,b);if(q.token!==b.token||!q.allowed)throw new Error('Quote changed or research budget is insufficient. Review a fresh ecosystem estimate.');
      op.ecosystemAuthorization={at:new Date().toISOString(),provider:b.provider,businessIds:q.quotes.map(q=>q.businessId),replaceRunIds:b.replaceRunIds,sourceHashes:Object.fromEntries(q.quotes.map(q=>[q.businessId,q.sourceHash])),quoteTokens:Object.fromEntries(q.quotes.map(q=>[q.businessId,q.fingerprint]))};
      // Freeze prior derived assessments separately; historical measurement and website evidence remain intact.
      for(const entry of q.quotes)write('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)','ecosystem.baseline.'+op.id+'.'+entry.businessId,one('SELECT value FROM settings WHERE key=?','research.plan.'+op.id+'.'+entry.businessId)?.value??'{}');
      op.ecosystemPending=true;op.phase='queued';save(op);
      write("INSERT INTO research_jobs(operation_id,state) VALUES(?,'queued') ON CONFLICT(operation_id) DO UPDATE SET state='queued',updated_at=CURRENT_TIMESTAMP WHERE state<>'running'",op.id);
    })).immediate();wake();res.status(202).json({operationId:op.id,status:'Authorized bounded ecosystem research queued'});
  });
  router.post('/research/:id/ecosystem-review/:businessId',(req,res)=>{
    const op=get(req.params.id);if(active.has(op.id))throw new Error('Wait for current research to finish.');
    const item=op.items.find(i=>i.id===Number(req.params.businessId));if(!item?.auditId)throw new Error('Unknown assessed business.');
    const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',item.auditId)?.findings??'{}',{}),key='ecosystem.evidence.'+raw.url;
    const e=ecosystemEvidence(parse<unknown>(one('SELECT value FROM settings WHERE key=?','ecosystem.operationEvidence.'+op.id+'.'+item.id)?.value??one('SELECT value FROM settings WHERE key=?',key)?.value??'{}',{}),{...raw,industry:op.industry,researchLocation:op.location});
    if(!ecosystemEvidenceCurrent(e,hash(raw)))throw new Error('Evidence changed or expired; research and review again.');
    const review=validateExternalReview(e,req.body);
    write('INSERT INTO settings(key,value) VALUES(?,?)','ecosystem.review.history.'+randomUUID(),JSON.stringify({operationId:op.id,businessId:item.id,review}));
    e.reviews=[...(e.reviews??[]).filter((r:Row)=>r.comparisonId!==review.comparisonId),review];
    write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)',key,JSON.stringify(e));
    write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','ecosystem.operationEvidence.'+op.id+'.'+item.id,JSON.stringify(e));
    const group=op.groups.find(g=>g.prospectIds?.includes(item.id));
    const plan=optimizationPlan({...raw,industry:op.industry},group?visibilityFor(item.id,group.campaignId):undefined,raw);
    write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.plan.'+op.id+'.'+item.id,JSON.stringify(plan));
    for(const key of snapshotCache.keys())if(key.startsWith(op.id+':'))snapshotCache.delete(key);
    res.json({review,optimizationPlan:plan});
  });
  router.get('/research/:id/ecosystem-results',(req,res)=>{
    const op=get(req.params.id);
    const businessId=req.query.businessId===undefined?undefined:z.coerce.number().int().positive().parse(req.query.businessId);
    if(businessId!==undefined&&!op.items.some(i=>i.id===businessId))throw Object.assign(new Error('Business does not belong to this research.'),{status:404});
    res.json({operationId:op.id,liveResearchAuthorized:!!op.ecosystemAuthorization,businesses:op.items.filter(item=>businessId===undefined||item.id===businessId).map(item=>{
      const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',item.auditId??0)?.findings??'{}',{});
      const e=ecosystemEvidence(parse<unknown>(one('SELECT value FROM settings WHERE key=?','ecosystem.operationEvidence.'+op.id+'.'+item.id)?.value??'{}',{}),{...raw,industry:op.industry,researchLocation:op.location});
      const costs=rows("SELECT r.id,s.status,u.reserved,u.estimated,u.reported FROM market_runs r JOIN research_request_budgets b ON b.run_id=r.id JOIN provider_usage u ON u.run_id=r.id JOIN provider_responses s ON s.id=r.id WHERE b.operation_id=? AND r.channel='Ecosystem' AND json_extract(r.configuration,'$.businessId')=?",op.id,item.id);
      const current=parse<Row>(one('SELECT value FROM settings WHERE key=?','research.plan.'+op.id+'.'+item.id)?.value??'{}',{});
      const valid=ecosystemEvidenceCurrent(e,hash(raw));
      const reviewed=(e.reviews??[]).filter((r:Row)=>{try{return valid&&!!validateExternalReview(e,r);}catch{return false;}});
      return {businessId:item.id,evidence:e,evidenceHash:e.contractValid?ecosystemHash(e.sources):null,costs,committed:costs.reduce((s:number,c:Row)=>s+(c.reported??c.reserved),0),
        baseline:parse<Row>(one('SELECT value FROM settings WHERE key=?','ecosystem.baseline.'+op.id+'.'+item.id)?.value??'{}',{}),current,
        comparison:{evidenceCurrent:valid,newVerifiedFindings:reviewed.length,externalQualified:valid?(current.businessOpportunities??[]).filter((o:Row)=>o.externalIntervention&&externalOpportunitySupported(o,e)).length:0,coverage:e.dispatchCoverage??[],commercialOutcome:'Unmeasured; no causal outcome or lift established'}};
    })});
  });
  router.get('/research/:id/ecosystem-plan',(req,res)=>{
    const op=get(req.params.id);
    res.json({operationId:op.id,authorizationRequired:true,additionalPaidRequests:0,businesses:op.items.map(item=>{
      const prospect=one('SELECT business_name FROM prospects WHERE id=?',item.id);
      const audit=one('SELECT findings FROM audits WHERE id=?',item.auditId??0);
      const raw=parse<Row>(audit?.findings??'{}',{});
      return {businessId:item.id,name:prospect?.business_name,plan:ecosystemPlan({...raw,industry:op.industry,researchLocation:op.location}),
        savedEvidence:parse<Row>(one('SELECT value FROM settings WHERE key=?','ecosystem.evidence.'+raw.url)?.value??'{}',{})};
    })});
  });
  router.get('/research/:id/export',(req,res)=>{
    const bundle=fullResearchExport(snapshot(get(req.params.id)));
    const compact=req.query.format==='compact',compressed=req.query.compression==='gzip';
    const payload=compact?compactResearchExport(bundle):bundle;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Disposition',`attachment; filename="prism-${bundle.researchId}-${compact?'compact':'full'}-research.json${compressed?'.gz':''}"`);
    if(compressed){res.type('application/gzip').send(gzipSync(JSON.stringify(payload)));return;}
    res.json(payload);
  });
  function analysisEstimate(op:Operation){
    if(active.has(op.id)||!['confirmation','complete','visibility_approval','interrupted'].includes(advance(op).phase))throw new Error('Wait for current work to finish.');
    const quotes=op.items.filter(i=>i.auditId&&one('SELECT status FROM audits WHERE id=?',i.auditId)?.status==='complete').map(i=>({id:i.id,auditId:i.auditId!,...analysisQuote(i.id,i.auditId!)}));
    const unique=[...new Map(quotes.map(q=>[q.cache,q])).values()];
    const estimate=unique.reduce((s,q)=>s+q.estimate,0);
    const allowed=quotes.some(q=>q.allowed&&(q.cached||committed(op)+q.estimate<=op.maxBudget+1e-10));
    return {quotes,estimate,allowed,partial:estimate>Math.max(0,op.maxBudget-committed(op)),token:hash([op.id,op.maxBudget,quotes.map(q=>q.token)])};
  }
  router.post('/research/:id/analysis-estimate',(req,res)=>{
    const q=analysisEstimate(get(req.params.id));res.json({estimate:q.estimate,allowed:q.allowed,partial:q.partial,token:q.token,
      quotes:q.quotes.map(e=>({id:e.id,website:e.p.website,estimate:e.estimate,cached:!!e.cached,model:e.c.model,maxOutputTokens:e.c.tokens}))});
  });
  router.post('/research/:id/analyze',(req,res)=>{
    const op=get(req.params.id),b=z.object({approved:z.literal(true),token:z.string().length(64)}).parse(req.body),q=analysisEstimate(op);
    if(q.token!==b.token)throw new Error('The website analysis configuration changed. Review and approve a fresh estimate.');
    if(!q.quotes.length)throw new Error('No completed website evidence is available. Complete or recover a website crawl before requesting analysis.');
    if(!q.allowed)throw new Error(q.quotes.find(q=>q.blockedReason)?.blockedReason||researchBudgetError(op.maxBudget,committed(op),Math.min(...q.quotes.map(q=>q.estimate))).message);
    const previous=op.phase;op.phase='analyzing';op.error=undefined;
    launch(op,async()=>{
      for(const entry of q.quotes){
        try{
          const fresh=analysisQuote(entry.id,entry.auditId);
          if(fresh.cache!==entry.cache)throw new Error('Website evidence or model configuration changed. Review a fresh analysis estimate.');
          if(fresh.estimate>0&&committed(op)+fresh.estimate>op.maxBudget+1e-10)throw researchBudgetError(op.maxBudget,committed(op),fresh.estimate);
          await executeAnalysis(entry.id,entry.auditId,{approved:true,token:fresh.token},id=>{(op.analysisRuns??=[]).push(id);save(op);});
        }catch(e){op.error=(e as Error).message;}
      }
      op.phase=previous==='interrupted'?'confirmation':previous;save(op);
    });res.status(202).json(snapshot(op));
  });
  router.post('/research/:id/confirm-supported',(req,res,next)=>{
    const op=get(req.params.id);
    const businesses=op.items.filter(i=>!i.confirmed).flatMap(i=>{
      const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',i.auditId??0)?.findings??'{}',{});
      const p=one('SELECT * FROM prospects WHERE id=?',i.id)!;
      const v=currentVerification(raw,p,op.verificationIndustry||op.industry||p.industry||'',op.location||p.location||'');const a=raw.analysis;if(!v.commercialEligible)return [];
      return [{id:i.id,business_name:a.identity.value,industry:normalizeScope(op.industry||a.services.find((c:Row)=>c.confidence==='high').value),
        location:normalizeScope(a.areas.find((c:Row)=>c.confidence==='high').value),services:[...new Set(a.services.filter((c:Row)=>c.confidence==='high').map((c:Row)=>normalizeScope(c.value)))]}];
    });
    if(!businesses.length)throw new Error('No supported businesses ready for bulk confirmation. Analyze saved evidence or resolve uncertainty.');
    req.body={businesses};next();
  });
  router.post('/research/:id/retry',(req,res)=>{
    const op=get(req.params.id);if(active.has(op.id))throw new Error('Still running.');
    if(!op.discoveryRun||op.items.length||op.groups.length||!['interrupted','discovery_empty'].includes(op.phase))throw new Error('Only failed or empty discovery requests can be retried.');
    const diagnostics=readDiscoveryDiagnostics(op.discoveryRun);
    if(diagnostics?.category==='policy_rejection')throw new ProviderError('policy_rejection',diagnostics.message);
    // Retain every previous reservation in this operation budget, including uncertain charges.
    op.retryOf=op.discoveryRun;op.phase='discovery_approval';op.error=undefined;save(op);
    res.json(snapshot(op));
  });
  router.post('/research/:id/estimate',(req,res)=>{
    const op=get(req.params.id);
    if(op.phase==='discovery_approval'){
      const q=discoveryEstimate(discoveryInput(op));res.json({...q,allowed:q.allowed&&(q.estimate===0||q.estimate+committed(op)<=op.maxBudget+1e-10)});
    }else{
      const q=visibilityQuote(op);res.json({...q,quotes:q.quotes.map(q=>({marketId:q.marketId,versionId:q.versionId,provider:q.provider,blocker:q.blocker,query:q.query,campaignId:q.campaignId,estimate:q.cached?0:q.reserve,cached:!!q.cached}))});
    }
  });
  router.post('/research/:id/approve',(req,res)=>{
    const b=z.object({approved:z.literal(true),token:z.string().length(64)}).parse(req.body),op=get(req.params.id);
    if(active.has(op.id))throw new Error('This operation is already running.');
    if(op.phase==='discovery_approval'){
      const q=discoveryEstimate(discoveryInput(op));
      if(q.token!==b.token)throw new Error('The discovery configuration changed. Review and approve a fresh estimate.');
      if(q.estimate>0&&q.estimate+committed(op)>op.maxBudget+1e-10)throw researchBudgetError(op.maxBudget,committed(op),q.estimate);
      op.phase='discovering';launch(op,async()=>{
        await discover({...discoveryInput(op),...b},undefined,id=>{op.discoveryRuns=[...new Set([...(op.discoveryRuns??[]),...(op.discoveryRun?[op.discoveryRun]:[]),id])];op.discoveryRun=id;save(op);});
        importDiscovered(op);
      });
    }else{
      const q=visibilityQuote(op);
      if(q.token!==b.token)throw new Error('The visibility search configuration changed. Review and approve a fresh estimate.');
      if(!q.allowed)throw researchBudgetError(op.maxBudget,committed(op),Math.min(...q.quotes.filter(q=>!q.cached).map(q=>q.reserve)));
      op.phase='measuring';op.error=undefined;
      launch(op,async()=>{
        for(const entry of q.quotes){
          if(op.requestErrors)delete op.requestErrors[measurementKey(op,entry.campaignId,entry.versionId,entry.provider)];
          try{
            const fresh=quote(entry.marketId,entry.versionId,entry.provider,entry.campaignId,entry.retryOf);
            if(fresh.token!==entry.token)throw new Error('Visibility search configuration changed. Review and approve a fresh estimate for remaining searches.');
            if(!fresh.cached&&committed(op)+fresh.reserve>op.maxBudget+1e-10)throw researchBudgetError(op.maxBudget,committed(op),fresh.reserve);
            const r=await execute({id:entry.marketId},{provider:entry.provider,versionId:entry.versionId,campaignId:entry.campaignId,retryOf:entry.retryOf,approved:true,token:entry.token});
            if(r.status&&r.status!=='confirmed')op.error='Some searches were unsuccessful. Successful evidence is retained; failed searches are not retried automatically.';
          }catch(e){op.error=(e as Error).message;(op.requestErrors??={})[measurementKey(op,entry.campaignId,entry.versionId,entry.provider)]=op.error;}
          save(op);
        }
        op.phase='complete';save(op);
      });
    }
    res.status(202).json(snapshot(op));
  });
  router.post('/research/:id/resume',(req,res)=>{
    const op=get(req.params.id);if(active.has(op.id))throw new Error('Still running.');
    if(!['interrupted','complete','visibility_approval','confirmation'].includes(op.phase))throw new Error('Wait for running work to finish.');
    op.error=undefined;
    if(op.groups.length){op.phase='visibility_approval';save(op);}
    else if(op.discoveryRun)importDiscovered(op);
    else if(op.items.length)screen(op);
    else{op.phase='discovery_approval';save(op);}
    res.json(snapshot(op));
  });
  router.post('/research/:id/retry-measurement',(req,res)=>{
    const op=get(req.params.id);if(active.has(op.id)||!['complete','interrupted','visibility_approval'].includes(op.phase))throw new Error('Wait for measurement to finish.');
    op.retries={};op.requestErrors={};
    for(const g of op.groups)for(const r of requestStates(op,g))if(r.id&&['failed','interrupted','incomplete','unconfirmed'].includes(r.status)){
      const failure=normalizeProviderFailure(parse<Row>(one('SELECT value FROM settings WHERE key=?','provider.failure.'+r.id)?.value??'{}',{}));
      if(failure.category!=='policy_rejection')op.retries[g.campaignId+':'+r.versionId]=r.id;
    }
    op.phase='visibility_approval';op.error=undefined;save(op);res.json(snapshot(op));
  });
  function confirmBusinesses(op:Operation,businesses:Row[]){
    const parsed=z.object({businesses:z.array(z.object({id:z.number().int().positive(),business_name:z.string().trim().min(1).max(200),industry:field,location:field,services:z.array(field).min(1).max(100)})).min(1).max(100)}).parse({businesses});
    const b={businesses:parsed.businesses.map(p=>({...p,location:normalizeScope(p.location),services:[...new Set(p.services.map(normalizeScope))]}))};
    if(b.businesses.some(p=>op.items.find(i=>i.id===p.id)?.confirmed))throw new Error('These businesses are already confirmed. Resume their saved measurement instead.');
    if(new Set(b.businesses.map(p=>p.id)).size!==b.businesses.length||b.businesses.some(p=>!op.items.some(i=>i.id===p.id)))throw new Error('Choose businesses from this operation only.');
    db.transaction(()=>{
      for(const p of b.businesses){
        const item=op.items.find(i=>i.id===p.id)!,previous=one('SELECT * FROM prospects WHERE id=?',p.id)!;
        const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',item.auditId??0)?.findings??'{}',{});
        const identity=raw.identity??{};
        saveProspect({business_name:p.business_name,industry:p.industry,location:p.location,service_categories:p.services,
          contact_email:previous.contact_email||identity.contactEmails?.[0]||'',contact_phone:previous.contact_phone||identity.phones?.[0]||'',
          contact_source_url:previous.contact_source_url||identity.evidence?.[0]?.url||''},'edit',p.id);
        let mid=prepareMarket(normalizeScope(p.industry),p.location,p.services[0]).marketId;
        for(const service of p.services)prepareMarket(normalizeScope(p.industry),p.location,service);
        write('UPDATE prospects SET market_id=? WHERE id=?',mid,p.id);
        const savedScope=one('SELECT services FROM prospect_market_scopes WHERE prospect_id=? AND market_id=?',p.id,mid);
        write('INSERT INTO prospect_market_scopes VALUES(?,?,?,?) ON CONFLICT(prospect_id,market_id) DO UPDATE SET location=excluded.location,services=excluded.services',p.id,mid,p.location,JSON.stringify([...new Set([...strings(savedScope?.services),...p.services])]));
        op.items.find(i=>i.id===p.id)!.confirmed=true;
      }
      for(const mid of new Set(b.businesses.map(p=>one('SELECT market_id FROM prospects WHERE id=?',p.id)!.market_id))){
        const businesses=b.businesses.filter(p=>one('SELECT market_id FROM prospects WHERE id=?',p.id)!.market_id===mid);
        const services=new Set(businesses.flatMap(p=>p.services.map(s=>s.toLowerCase())));
        // Vary commercial intent while sharing each answer across every eligible business.
        for(const service of new Set(op.measurementPlan?[businesses[0].industry]:businesses.flatMap(p=>p.services)))for(const {intent,query} of customerQuestions(service,businesses[0].location,[],op.measurementPlan?10:2).filter(q=>!op.measurementPlan||recommendationIntent(q.query).recommendationEligible).slice(0,op.measurementPlan?6:2)){
          checkBrand(mid,query);
          if(!one('SELECT v.id FROM prompt_versions v JOIN market_prompts p ON p.id=v.prompt_id WHERE p.market_id=? AND v.query=?',mid,query)){
            const pid=write('INSERT INTO market_prompts(market_id) VALUES(?)',mid).lastInsertRowid;
            write('INSERT INTO prompt_versions(prompt_id,query,service,location,intent) VALUES(?,?,?,?,?)',pid,query,service,businesses[0].location,intent);
          }
        }
        if(op.authorization&&!op.measurementPlan)for(const service of services){
          const intents=customerQuestions(service,businesses[0].location,[],10).slice(2,8);
          for(const {intent,query} of intents.slice(0,Math.max(0,(op.coverage??10)-4))){
            if(!one('SELECT v.id FROM prompt_versions v JOIN market_prompts p ON p.id=v.prompt_id WHERE p.market_id=? AND v.query=?',mid,query)){
              const pid=write('INSERT INTO market_prompts(market_id) VALUES(?)',mid).lastInsertRowid;
              write('INSERT INTO prompt_versions(prompt_id,query,service,location,intent) VALUES(?,?,?,?,?)',pid,query,service,businesses[0].location,intent);
            }
          }
        }
        const candidates=rows('SELECT v.* FROM market_prompts p JOIN prompt_versions v ON v.id=(SELECT max(id) FROM prompt_versions WHERE prompt_id=p.id) WHERE p.market_id=?',mid).filter(v=>services.has(v.service.toLowerCase())||!!op.measurementPlan&&v.service.toLowerCase()===businesses[0].industry.toLowerCase());
        const uniqueVersions=[...new Map(candidates.map(v=>[JSON.stringify([v.query,v.service,v.location,v.intent]),v])).values()];
        const versions=op.measurementPlan?uniqueVersions.filter(v=>recommendationIntent(v.query).recommendationEligible).slice(0,6):uniqueVersions;
        for(const v of versions)checkBrand(mid,v.query);
        const existingGroup=op.groups.find(g=>g.marketId===mid);
        const cid=existingGroup?.campaignId??Number(write('INSERT INTO measurement_campaigns(market_id,name) VALUES(?,?)',mid,'Guided research '+op.createdAt).lastInsertRowid);
        write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.verificationCampaign.'+cid,op.id);
        for(const v of versions)write('INSERT OR IGNORE INTO campaign_prompts VALUES(?,?)',cid,v.id);
        if(existingGroup){
          existingGroup.versionIds=[...new Set([...existingGroup.versionIds,...versions.map(v=>v.id)])];
          existingGroup.prospectIds=[...new Set([...(existingGroup.prospectIds??op.items.filter(i=>i.confirmed&&one('SELECT market_id FROM prospects WHERE id=?',i.id)?.market_id===mid).map(i=>i.id)),...businesses.map(p=>p.id)])];
        }else op.groups.push({marketId:mid,campaignId:cid,versionIds:versions.map(v=>v.id),prospectIds:businesses.map(p=>p.id)});
      }
      for(const business of b.businesses){const group=op.groups.find(g=>g.prospectIds?.includes(business.id));recordDiagnostic(op.id,'cohort_membership',{businessId:business.id,marketId:group?.marketId,campaignId:group?.campaignId,count:group?.versionIds.length,eligible:true});}
      op.phase='visibility_approval';save(op);
    })();
  }
  router.post(['/research/:id/confirm','/research/:id/confirm-supported'],(req,res)=>{
    if(active.has(String(req.params.id)))throw new Error('The server is processing this research. Wait for it to finish or pause.');
    const op=advance(get(String(req.params.id)));if(!['confirmation','complete','visibility_approval','partially_complete','paused','interrupted'].includes(op.phase))throw new Error('Wait for website screening to finish.');
    confirmBusinesses(op,req.body.businesses);
    res.json(snapshot(op));
  });
  return router;
}
