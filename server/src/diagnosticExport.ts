import {initResearchBudgets} from './researchBudget.js';
import {crawlFailure} from './crawlFailures.js';
import {currentVerification} from './verification.js';
import {verificationReasonText} from '../../src/businessSummary.js';
import {visibilityFor} from './intelligenceStore.js';
import {optimizationPlan} from './optimization.js';
import {Router} from 'express';
import {createHash,randomUUID} from 'node:crypto';
import {z} from 'zod';
import {db,parse} from './db.js';
import {buildIdentity,eventNames,recordDiagnostic,sanitizeDiagnostic,sourceRepository} from './runtimeDiagnostics.js';
import {providerTimeoutMs} from './providerTimeouts.js';

type Data=Record<string,any>;
const query=(sql:string,...args:unknown[])=>db.prepare(sql).all(...args) as Data[];
const key='diagnostics.github';
const configSchema=z.object({enabled:z.boolean(),repository:z.string().regex(/^(?:[a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+)?$/),authorizeScope:z.boolean().default(false)}).strict();
function config(){const result=configSchema.safeParse(parse((db.prepare('SELECT value FROM settings WHERE key=?').get(key) as Data)?.value??'{}',{}));return result.success?result.data:{enabled:false,repository:'',authorizeScope:false};}
function scopeToken(c:ReturnType<typeof config>){return createHash('sha256').update(JSON.stringify([c,'sanitized_runtime_only'])).digest('hex');}
export function diagnosticPublicationSettings(){const c=config();return {...c,credentialConfigured:!!process.env.PRISM_DIAGNOSTICS_GITHUB_TOKEN,scopeToken:scopeToken(c)};}
function operation(id:string){const row=db.prepare('SELECT value FROM settings WHERE key=?').get('research.operation.'+id) as Data|undefined;if(!row)throw new Error('Research operation not found.');return parse<Data>(row.value,{});}
const safeId=(value:unknown)=>typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value)?value:'unavailable';
const date=(value:unknown)=>typeof value==='string'&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():undefined;
export function diagnosticBundle(id:string){
  initResearchBudgets();
  const op=operation(id),ids=new Set<number>([...(op.discoveryRuns??[]),...(op.analysisRuns??[]),...(op.discoveryRun?[op.discoveryRun]:[])]);
  for(const row of query('SELECT run_id FROM research_request_budgets WHERE operation_id=?',id))ids.add(row.run_id);
  const timings=new Map<number,Data>(),configurations=new Map<number,Data>();
  for(const e of query("SELECT at,event,data FROM research_diagnostics WHERE operation_id=? AND event IN ('provider_finished','request_configuration') ORDER BY id",id)){
    const data=sanitizeDiagnostic(parse(e.data,{}));if(typeof data.runId==='number')(e.event==='provider_finished'?timings:configurations).set(data.runId,{...data,finishedAt:e.event==='provider_finished'?date(e.at):undefined});
  }
  for(const g of op.groups??[])for(const r of query('SELECT id FROM market_runs WHERE campaign_id=?',g.campaignId))ids.add(r.id);
  const requests=[...ids].map(runId=>{
    const r=db.prepare('SELECT r.provider,r.requested_model,r.requested_at,s.status,u.input_tokens,u.output_tokens,u.reserved,u.estimated,u.reported FROM market_runs r JOIN provider_responses s ON s.id=r.id LEFT JOIN provider_usage u ON u.run_id=r.id WHERE r.id=?').get(runId) as Data|undefined;
    if(!r)return null;
    const saved=db.prepare("SELECT value FROM settings WHERE key IN (?,?) ORDER BY key DESC LIMIT 1").get('provider.failure.'+runId,'discovery.diagnostics.'+runId) as Data|undefined;
    const failure=parse<Data>(saved?.value??'{}',{}),detail=failure.providerError??failure.response?.providerError??{};
    return sanitizeDiagnostic({...configurations.get(runId),...timings.get(runId),runId,provider:r.provider,model:r.requested_model,startedAt:r.requested_at,state:r.status,inputTokens:r.input_tokens,outputTokens:r.output_tokens,reservation:r.reserved,estimated:r.estimated,reported:r.reported,...(failure.category?{category:failure.category}:{}),...(detail.httpStatus?{httpStatus:detail.httpStatus}:{}),...(detail.requestId?{requestId:detail.requestId}:{}),...(detail.code?{code:detail.code}:{}),completionUncertain:failure.completionUncertain??failure.response?.completionUncertain??timings.get(runId)?.completionUncertain});
  }).filter(Boolean);
  const tasks=query('SELECT * FROM research_tasks WHERE operation_id=? ORDER BY task_key',id).map(t=>sanitizeDiagnostic({taskKey:t.task_key,stage:t.stage,businessId:t.business_id,state:t.state,attempts:t.attempts,runId:t.run_id,startedAt:t.started_at,finishedAt:t.finished_at}));
  const raw=query("SELECT at,event,data FROM research_diagnostics WHERE operation_id=? AND event NOT IN ('calculation_started','calculation_finished') ORDER BY id DESC LIMIT 1200",id).reverse();
  const events:Data[]=raw.filter(e=>eventNames.has(e.event)).map(e=>({at:date(e.at),event:e.event,...sanitizeDiagnostic(parse(e.data,{}))}));
  const businesses:Data[]=(op.items??[]).map((item:Data)=>{
    const audit=db.prepare('SELECT findings FROM audits WHERE id=?').get(item.auditId??0) as Data|undefined;
    const raw=parse<Data>(audit?.findings??'{}',{});const previous=raw.verification;
    const prospect=db.prepare('SELECT * FROM prospects WHERE id=?').get(item.id) as Data??{};
    const verification=currentVerification(raw,prospect,op.verificationIndustry||op.industry||prospect.industry||'',op.location||prospect.location||'');
    const group=(op.groups??[]).find((g:Data)=>g.prospectIds?.includes(item.id));
    const visibility=verification.commercialEligible&&item.confirmed&&group?visibilityFor(item.id,group.campaignId):undefined;
    const plan=optimizationPlan(raw,visibility);
    return sanitizeDiagnostic({businessId:item.id,eligible:!!item.confirmed&&verification.commercialEligible,exploratoryEligible:verification.exploratoryEligible,commercialEligible:verification.commercialEligible,reasons:verification.reasons,...verification.counts,
      previouslyConfirmed:!!item.confirmed||!!item.verificationReconciled,
      inconsistentEligibility:!!item.verificationReconciled||!!item.confirmed&&!verification.commercialEligible||!!group&&!verification.commercialEligible||previous?.commercialEligible!==undefined&&previous.commercialEligible!==verification.commercialEligible,
      ...(raw.failure??(raw.error?crawlFailure(raw.error):{})),reason:item.error?'individual_task_failure':verification.commercialEligible?'supported_scope':'identity_or_scope_uncertain',
      measurementAvailable:!!visibility?.count,count:visibility?.count??0,recommendations:visibility?.recommendations??0,recommendationDenominator:visibility?.recommendationDenominator??0,mentions:visibility?.mentions??0,mentionDenominator:visibility?.mentionDenominator??0,citations:visibility?.citations??0,citationDenominator:visibility?.citationDenominator??0,uncertainRecommendations:visibility?.reviewCount??0,
      implementationPlans:plan.opportunities.map(o=>({key:o.key,problem:o.problem,plan:o.implementationPlan})),rejectedRecommendations:plan.rejectedRecommendations,supportingEvidence:raw.pages,opportunities:plan.opportunities.length});
  });
  const cohorts=(op.groups??[]).map((g:Data)=>({marketId:Number(g.marketId),campaignId:Number(g.campaignId),businessIds:(g.prospectIds??[]).filter((n:unknown)=>Number.isInteger(n)&&businesses.some(b=>b.businessId===n&&b.eligible)),versionIds:(g.versionIds??[]).filter((n:unknown)=>Number.isInteger(n))}));
  const providers=query('SELECT provider,model,tokens,input_rate,output_rate,search_rate FROM intelligence_providers').map(p=>sanitizeDiagnostic({provider:p.provider,model:p.model,tokens:p.tokens,inputRate:p.input_rate,outputRate:p.output_rate,searchRate:p.search_rate}));
  const runtime=db.prepare('SELECT version,commit_id,identity_json FROM research_runtime_build WHERE operation_id=?').get(id) as Data|undefined;
  const identity:{version:string;commit?:string;modified?:boolean;sourceFingerprint?:string}=runtime?{version:/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(runtime.version)?runtime.version:'unknown',commit:/^[a-f0-9]{40}$/.test(runtime.commit_id)?runtime.commit_id:undefined}:{version:'unknown'};
  const capture=(raw:unknown)=>{const v=parse<Data>(String(raw||'{}'),{});return {modified:typeof v.modified==='boolean'?v.modified:undefined,sourceFingerprint:/^[a-f0-9]{64}$/.test(v.sourceFingerprint)?v.sourceFingerprint:undefined};};
  Object.assign(identity,capture(runtime?.identity_json));
  const executions=query('SELECT version,commit_id,started_at,identity_json FROM research_execution_build WHERE operation_id=? ORDER BY id',id).map(e=>({version:/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(e.version)?e.version:'unknown',commit:/^[a-f0-9]{40}$/.test(e.commit_id)?e.commit_id:undefined,startedAt:date(e.started_at),...capture(e.identity_json)}));
  const startedAt=date(op.createdAt);
  const finished=[...tasks.map(t=>date(t.finishedAt)),...requests.map(r=>date(r?.finishedAt)),...(op.events??[]).filter((e:Data)=>/^Research (?:complete|partially complete)\./.test(e.message)).map((e:Data)=>date(e.at))].filter(Boolean).sort().at(-1);
  const financial=db.prepare(`SELECT coalesce(sum(coalesce(u.reported,u.estimated,0)),0) estimated,coalesce(sum(u.reserved),0) reservations,coalesce(sum(coalesce(u.reported,u.reserved)),0) committed FROM provider_usage u JOIN research_request_budgets b ON b.run_id=u.run_id WHERE b.operation_id=?`).get(id) as Data;
  const totals={startedAt,finishedAt:finished,durationMs:startedAt&&finished?Math.max(0,Date.parse(finished)-Date.parse(startedAt)):null,
    requested:op.kind==='analyze'?1:op.count??10,discovered:businesses.length,analyzed:(op.items??[]).filter((i:Data)=>db.prepare("SELECT 1 FROM audits WHERE id=? AND json_extract(findings,'$.analysis') IS NOT NULL").get(i.auditId??0)).length,
    verified:businesses.filter(b=>b.eligible).length,exploratory:businesses.filter(b=>!b.eligible&&b.exploratoryEligible).length,unresolved:businesses.filter(b=>!b.eligible&&!b.exploratoryEligible).length,
    searchesPlanned:(op.groups??[]).reduce((n:number,g:Data)=>n+g.versionIds.length*(op.measurementPlan?.providers.length??1),0),searchesCompleted:query("SELECT DISTINCT r.campaign_id,r.version_id,r.provider FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE s.status='confirmed' AND r.campaign_id IN (SELECT value FROM json_each(?))",JSON.stringify((op.groups??[]).map((g:Data)=>g.campaignId))).length,
    businessesMeasured:businesses.filter(b=>b.count>0).length,
    opportunities:businesses.reduce((n,b)=>n+(b.opportunities??0),0),estimatedExpenditure:financial.estimated,reservations:financial.reservations,committed:financial.committed};
  const stageTotals=new Map<string,number>();for(const row of query("SELECT data FROM research_diagnostics WHERE operation_id=? AND event IN ('provider_finished','calculation_finished')",id)){const e=sanitizeDiagnostic(parse(row.data,{}));if(e.durationMs!==undefined&&e.stage)stageTotals.set(e.stage,(stageTotals.get(e.stage)??0)+e.durationMs);}
  const calculationTotals=query('SELECT stage,count,duration_ms durationMs FROM research_calculation_totals WHERE operation_id=?',id);
  for(const row of calculationTotals)stageTotals.set(row.stage,(stageTotals.get(row.stage)??0)+row.durationMs);
  const slowestStages=[...stageTotals].sort((a,b)=>b[1]-a[1]).slice(0,5).map(([stage,durationMs])=>({stage,durationMs}));
  return {schemaVersion:1,researchId:safeId(id),exportedAt:new Date().toISOString(),application:{...buildIdentity(),creation:identity,executions,export:buildIdentity()},totals,slowestStages,
    configuration:{...sanitizeDiagnostic({stage:op.phase,requested:op.count??10,budget:op.maxBudget,coverage:op.coverage}),kind:op.kind==='analyze'?'analyze':'find',scopeCorrected:!!op.verificationIndustry&&op.verificationIndustry!==op.industry,providers,timeouts:{discoveryMs:providerTimeoutMs('discovery'),visibilityMs:providerTimeoutMs('visibility'),analysisMs:providerTimeoutMs('analysis')}} as Data,
    calculationTotals,tasks,requests,businesses,cohorts,events,eventsTruncated:raw.length===1200,
    privacy:'Allowlisted operational metrics only. Raw responses, website evidence, queries, business names, contacts, credentials and private client data are excluded.'};
}
export function diagnosticSummary(bundle:ReturnType<typeof diagnosticBundle>){
  const t=bundle.totals;
  const duration=t.durationMs===null?'Unavailable: completion time not recorded':`${Math.floor(t.durationMs/60000)}m ${Math.round(t.durationMs%60000/1000)}s`;
  return ['PRISM research diagnostics',`Research: ${bundle.researchId}`,`Exported: ${bundle.exportedAt}`,
    `Application exporting: ${bundle.application.export.version} / ${bundle.application.export.commit??'commit unavailable'}${bundle.application.export.modified?' (workspace changes at startup)':''}`,
    `Application at creation: ${bundle.application.creation.version} / ${bundle.application.creation.commit??'commit unavailable'}`,
    ...bundle.application.executions.map(e=>`Execution/recovery: ${e.startedAt} / ${e.version} / ${e.commit??'commit unavailable'}`),
    `Stage: ${bundle.configuration.stage??'unknown'}; total duration: ${duration}`,
    `Businesses requested/discovered/analyzed: ${t.requested}/${t.discovered}/${t.analyzed}`,
    `Verified: ${t.verified}; exploratory: ${t.exploratory}; unresolved: ${t.unresolved}`,
    `Shared searches completed: ${t.searchesCompleted} of ${t.searchesPlanned}; businesses measured: ${t.businessesMeasured}`,
    ...(bundle.configuration.scopeCorrected?['Verification scope was corrected by the operator; saved searches retain the original wording and must be interpreted with that limitation.']:[]),
    `Supported opportunities: ${t.opportunities}`,
    `Estimated expenditure: $${t.estimatedExpenditure.toFixed(6)}; total reservations: $${t.reservations.toFixed(6)}; committed including reservations: $${t.committed.toFixed(6)}`,
    'Per-business results (IDs only):',
    ...bundle.businesses.map(b=>`Business ${b.businessId}: ${b.eligible?'verified':b.exploratoryEligible?'exploratory':'unresolved'}; ${b.measurementAvailable?'measured':'not measured; visibility unavailable'}; recommended ${b.recommendations}/${b.recommendationDenominator}; mentioned ${b.mentions}/${b.mentionDenominator}; website cited ${b.citations}/${b.citationDenominator}; uncertain ${b.uncertainRecommendations}; supported opportunities ${b.opportunities}${!b.commercialEligible?'; verification: '+b.reasons.map((reason:string)=>verificationReasonText(reason)+' ('+reason+')').join('; '):''}${b.code?'; '+b.code+': '+(b.action||'Review the affected website.'):''}${b.inconsistentEligibility?'; WARNING: inconsistent saved eligibility or prior confirmation reconciled':''}`),
    'Slowest recorded stages (cumulative; nested timings may overlap):',...bundle.slowestStages.map(s=>`${s.stage}: ${(s.durationMs/1000).toFixed(2)}s`),
    'Technical event traces are available separately in the sanitized JSON export.',bundle.privacy].join('\n');
}

export async function publishDiagnostics(id:string,approval:{approved:true;scopeToken:string},transport:typeof fetch=fetch){
  const c=config();
  if(!c.enabled||!c.authorizeScope||!c.repository||approval.approved!==true||approval.scopeToken!==scopeToken(c))throw new Error('Enable private diagnostics publication in Settings and authorize this repository scope before publishing.');
  if([sourceRepository(),'lukejackson7/prism'].includes(c.repository.toLowerCase()))throw new Error('Use a dedicated private diagnostics repository, not the Prism source repository.');
  const credential=process.env.PRISM_DIAGNOSTICS_GITHUB_TOKEN;
  if(!credential?.startsWith('github_pat_'))throw new Error('Configure a fine-grained, server-side diagnostics token restricted to the dedicated repository with Contents write permission.');
  const headers={Accept:'application/vnd.github+json',Authorization:'Bearer '+credential,'X-GitHub-Api-Version':'2022-11-28','Content-Type':'application/json'};
  const base='https://api.github.com/repos/'+c.repository;
  try{
    const repository=await transport(base,{headers,redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!repository.ok)throw Error();
    const metadata=await repository.json();
    if(metadata.private!==true||metadata.archived===true||metadata.full_name?.toLowerCase()!==c.repository.toLowerCase())throw new Error('Publication requires the configured repository to be private, active and dedicated to diagnostics.');
    const bundle=diagnosticBundle(id),path='research/'+bundle.researchId+'/'+bundle.exportedAt.replace(/[:.]/g,'-')+'-'+randomUUID()+'.json';
    const response=await transport(base+'/contents/'+path,{method:'PUT',headers,redirect:'error',signal:AbortSignal.timeout(20000),body:JSON.stringify({message:'Add sanitized research diagnostics '+bundle.researchId,content:Buffer.from(JSON.stringify(bundle,null,2)).toString('base64')})});
    if(!response.ok)throw Error();
    const result=await response.json(),url=new URL(result.content?.html_url);
    if(url.origin!=='https://github.com'||url.username||url.password||!url.pathname.toLowerCase().startsWith('/'+c.repository.toLowerCase()+'/blob/'))throw Error();
    recordDiagnostic(id,'publication',{enabled:true});return {url:url.origin+url.pathname};
  }catch(e){if(e instanceof Error&&e.message.startsWith('Publication requires'))throw e;throw new Error('GitHub diagnostics publication failed. Research is unaffected. Check the dedicated repository and scoped credential; raw service errors remain excluded.');}
}
export function diagnosticRouter(){
  const router=Router();
  router.get('/diagnostics/settings',(_req,res)=>res.json(diagnosticPublicationSettings()));
  router.put('/diagnostics/settings',(req,res)=>{
    const c=configSchema.parse(req.body);if(c.enabled&&(!c.repository||!c.authorizeScope))throw new Error('Explicitly authorize sanitized diagnostics publication to the selected private repository.');
    if([sourceRepository(),'lukejackson7/prism'].includes(c.repository.toLowerCase()))throw new Error('Choose a dedicated diagnostics repository.');
    db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)').run(key,JSON.stringify(c));res.json(diagnosticPublicationSettings());
  });
  router.get('/diagnostics/runtime',(_req,res)=>res.json(buildIdentity()));
  router.get('/research/:id/diagnostics',(req,res)=>{
    try{
    const bundle=diagnosticBundle(String(req.params.id)),summary=req.query.format==='text';
    res.setHeader('Cache-Control','no-store');res.setHeader('Content-Disposition',`attachment; filename="prism-${bundle.researchId}-${bundle.exportedAt.replace(/[:.]/g,'-')}.${summary?'txt':'json'}"`);
    if(summary)res.type('text/plain').send(diagnosticSummary(bundle));else res.json(bundle);
    }catch{res.status(503).json({error:'Diagnostic export is unavailable. Research is unaffected; sensitive technical details remain local.'});}
  });
  router.post('/research/:id/diagnostics/publish',async(req,res)=>res.json(await publishDiagnostics(String(req.params.id),z.object({approved:z.literal(true),scopeToken:z.string().length(64)}).strict().parse(req.body))));
  return router;
}
