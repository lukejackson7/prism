import {prepareGeneratedQuestions} from './customerQuestions.js';
import {parseAnalysis} from './aiResponse.js';
import {createHash} from 'node:crypto';
import {one,rows,eligibilityDecision} from './intelligenceStore.js';
import {parse} from './db.js';
import {diagnosticBundle} from './diagnosticExport.js';

type Row=Record<string,any>;
const pick=(value:Row,keys:string[])=>Object.fromEntries(keys.filter(k=>value[k]!==undefined).map(k=>[k,value[k]]));
const digest=(value:string)=>createHash('sha256').update(value).digest('hex').slice(0,24);
function traceFindings(value:any,source:string):any{
  if(Array.isArray(value))return value.map(v=>traceFindings(v,source));
  if(!value||typeof value!=='object')return value;
  const result=Object.fromEntries(Object.entries(value).map(([k,v])=>[k,traceFindings(v,source)]));
  if(value.key||value.excerpt||value.kind&&value.content)result.findingId=source+':finding:'+digest(JSON.stringify([value.key,value.url,value.urls,value.excerpt,value.problem,value.kind,value.content]));
  return result;
}
const secretKey=/^(?:auth|authentication|authorization|cookie|set-cookie|password|credentials?|secrets?|(?:x[-_])?api[_-]?key|token|access[_-]?token|refresh[_-]?token|client[_-]?secret|session[_-]?(?:id|token)|private[_-]?key|rawOutput|headers|rawHtml|html|notes|delivered)$/i;

// Defense in depth after projecting only operation-related research records.
// Keep evidence text intact except recognizable credentials and sensitive URL fields.
export function redactResearch(value:any,secrets=Object.entries(process.env).filter(([key,secret])=>/(?:API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL)/i.test(key)&&secret&&secret.length>=8).map(([,secret])=>secret!)):any{
  if(Array.isArray(value))return value.map(v=>redactResearch(v,secrets));
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([key])=>!secretKey.test(key)).map(([key,v])=>[key,redactResearch(v,secrets)]));
  if(typeof value!=='string')return value;
  let result=value.replace(/\b(?:sk-[a-zA-Z0-9_-]{8,}|github_pat_[a-zA-Z0-9_]+|gh[pousr]_[a-zA-Z0-9]+|AKIA[A-Z0-9]{16})\b/g,'[REDACTED]')
    .replace(/\b(Bearer|Basic)\s+[a-zA-Z0-9._~+\/=\-]+/gi,'$1 [REDACTED]')
    .replace(/-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----[\s\S]*?-----END (?:[A-Z]+ )?PRIVATE KEY-----/g,'[REDACTED PRIVATE KEY]')
    .replace(/((?:api[_ -]?key|password|secret|access[_ -]?token|refresh[_ -]?token)["']?\s*[=:]\s*["']?)[^\s,;"'<>]+/gi,'$1[REDACTED]')
    .replace(/https?:\/\/[^\s<>"']+/g,url=>{try{const u=new URL(url);let changed=!!u.username||!!u.password;u.username='';u.password='';for(const key of [...u.searchParams.keys()])if(/token|key|secret|password|auth|signature|credential/i.test(key)){u.searchParams.set(key,'REDACTED');changed=true;}return changed?u.href:url;}catch{return url;}});
  for(const secret of secrets)result=result.split(secret).join('[REDACTED]');
  return result;
}

export function fullResearchExport(op:Row){
  const diagnostics=diagnosticBundle(op.id);
  const runIds=new Set<number>(diagnostics.requests.map((r:any)=>r.runId));
  const requests:Row[]=[...runIds].sort((a,b)=>a-b).map(id=>{
    const run=one(`SELECT r.*,s.model,s.status,s.answer,s.error,s.searches,s.request_id,s.native_response,u.reserved,u.input_tokens,u.output_tokens,u.estimated,u.reported FROM market_runs r JOIN provider_responses s ON s.id=r.id LEFT JOIN provider_usage u ON u.run_id=r.id WHERE r.id=?`,id)!;
    const {native_response,...summary}=run;
    return {...summary,nativeResponse:parse(native_response??'null',null),id,sourceId:'response:'+id,configuration:parse(run.configuration,run.configuration),question:one('SELECT * FROM prompt_versions WHERE id=?',run.version_id),
      citations:rows('SELECT url FROM response_citations WHERE response_id=?',id).map(c=>({...c,sourceId:'citation:'+id+':'+digest(c.url),responseId:id})),
      observedCompetitors:rows('SELECT * FROM observed_competitors WHERE response_id=?',id),
      failure:parse(one('SELECT value FROM settings WHERE key=?','provider.failure.'+id)?.value??'null',null),
      discovery:parse(one('SELECT value FROM settings WHERE key=?','discovery.diagnostics.'+id)?.value??'null',null)};
  });
  const auditIds=new Set<number>(op.items.filter((i:Row)=>i.auditId).map((i:Row)=>i.auditId));
  // Include only cited competitor evidence and task-owned source crawls, never a
  // workspace-wide dump of prospects, reports, settings or commercial records.
  for(const task of rows('SELECT task_key,run_id FROM research_tasks WHERE operation_id=?',op.id))if(task.task_key.startsWith('competitor-source:')&&task.run_id)auditIds.add(task.run_id);
  for(const result of op.results)for(const peer of result.optimizationPlan?.competitors??[])for(const url of peer.citedUrls??[]){
    const audit=one("SELECT id FROM audits WHERE url=? AND status='complete' ORDER BY id DESC LIMIT 1",url);if(audit)auditIds.add(audit.id);
  }
  const sources=[...auditIds].sort((a,b)=>a-b).map(id=>{
    const audit=one('SELECT id,prospect_id,url,status,started_at,finished_at,score,findings,limitations FROM audits WHERE id=?',id);
    if(!audit)return {id,sourceId:'audit:'+id,unavailable:true};
    const raw=parse<Row>(audit.findings,{});
    return {...audit,sourceId:'audit:'+id,findings:pick(raw,['url','identity','analysis','verification','findings','limitations','failure','error','analysisFingerprint','analysisSource','analysisVersion','robotsAvailable','sitemapAvailable','scoring','providerAccessibility']),
      pages:(raw.pages??[]).map((p:Row)=>({...pick(p,['url','title','text','companyName','links','signals','status','observedAt','description','headings','structuredData','rendered','httpAvailable','sourceCharacters','renderingValidation','scriptShell','robots','googlebot','bingbot','xRobotsTag','h1','canonical','invalidJsonLd','contactEmails','phones','evidenceVersions']),sourceId:`audit:${id}:page:${digest(p.url??'')}`,auditId:id})),limitations:parse(audit.limitations,[])};
  });
  const campaigns=op.groups.map((g:Row)=>({...g,questions:g.versionIds.map((id:number)=>({...one('SELECT * FROM prompt_versions WHERE id=?',id),sourceId:'question:'+id}))}));
  const businesses=op.results.map((r:Row)=>{
    const stored=one('SELECT value FROM settings WHERE key=?','research.plan.'+op.id+'.'+r.id);
    return {...pick(r,['id','auditId','confirmed','verification','exploratory','verificationIssue','analysis','optimizationPlan','business_name','website','industry','location','services','auditStatus','readiness','error','identity','findings','limitations','visibility','measurement','proposedServices','assessment','deficiencies','calculationFailed']),sourceId:'business:'+r.id,auditSourceId:r.auditId?'audit:'+r.auditId:null,
      aliases:parse(one('SELECT aliases FROM prospects WHERE id=?',r.id)?.aliases??'[]',[]),
      publicContact:{websiteEvidence:r.identity,verifiedClaims:r.analysis?.contacts??[],limitation:'Only saved website evidence and grounded contact claims are exported; private CRM contact fields are excluded.'},
      savedOptimizationPlan:stored?parse(stored.value,null):null,
      classifications:r.visibility.observations.map((o:Row)=>({...o,sourceId:`classification:${r.id}:${o.id}`,responseId:o.id,businessId:r.id})),
      eligibility:op.groups.flatMap((g:Row)=>g.versionIds.map((id:number)=>{
        const question=one('SELECT * FROM prompt_versions WHERE id=?',id)!;
        const response=requests.filter(q=>q.campaign_id===g.campaignId&&q.version_id===id).at(-1);
        return {...eligibilityDecision(one('SELECT * FROM prospects WHERE id=?',r.id)!,{...question,...response,version_id:id,market_id:g.marketId,campaign_id:g.campaignId,status:response?.status??'planned'}),sourceId:`eligibility:${r.id}:${g.campaignId}:${id}`};
      })),
      savedClassifications:requests.flatMap(q=>rows('SELECT c.*,m.mentioned,m.excerpt FROM recommendation_classifications c LEFT JOIN business_mentions m USING(response_id,prospect_id) WHERE c.response_id=? AND c.prospect_id=?',q.id,r.id)),
      reports:rows('SELECT id,audit_id,status,created_at,approved_at,revision,snapshot FROM reports WHERE prospect_id=?',r.id).filter(report=>{const saved=parse<Row>(report.snapshot,{});return saved.campaignId?op.groups.some((g:Row)=>g.campaignId===saved.campaignId):auditIds.has(report.audit_id);}).map(report=>({...report,sourceId:'report:'+report.id,snapshot:parse(report.snapshot,{})}))};
  });
  const bundle={schemaVersion:1,exportType:'full_research_local',researchId:op.id,exportedAt:new Date().toISOString(),
    privacy:'Local download containing public business contacts, saved AI answers and research evidence. Review before sharing. No automatic GitHub publication. Credentials and unrelated private client records are excluded.',
    provenance:{ids:'Database IDs are stable within this workspace. sourceId identifies records; responseId, auditId, campaignId, versionId and source URLs trace findings to saved evidence.',derived:'Current verification, classifications and plans are computed locally from saved evidence; savedOptimizationPlan preserves the execution-time plan where available.',missing:'Unavailable or never-saved evidence cannot be reconstructed by this export. No network or provider requests are made.'},
    parameters:{...pick(op,['id','kind','industry','verificationIndustry','location','website','count','maxBudget','coverage','measurementPlan','createdAt','phase','discoveryRound','discoveryStopped']),spendingAuthorization:op.authorization},
    generatedQuestionValidation:requests.filter(r=>r.channel==='Discovery').map(r=>{
      try{const data=parseAnalysis(r.answer??'') as Row;return {runId:r.id,...prepareGeneratedQuestions(op.location,data.customerQuestions??[],op.industry),application:'Diagnostic local preparation only; historical campaign questions retained.'};}
      catch(error){return {runId:r.id,parseFailure:(error as Error).message};}
    }),
    identityRelationships:op.identityRelationships??[],
    questionPreparation:op.questionPreparation??{source:'saved_campaign',reason:'Historical measurement questions retained; local replay does not generate new paid questions.'},
    completion:op.completion,counts:op.counts,discoveryRecovery:op.discoveryRecovery,shortfall:op.shortfall,events:op.events,tasks:op.tasks,
    recoveryBaseline:parse(one('SELECT value FROM settings WHERE key=?','research.recoveryBaseline.'+op.id)?.value??'null',null),
    costs:pick(op,['committed','estimatedExpenditure','reportedCharges','outstandingReservations','remainingBudget','maxBudget']),diagnostics,campaigns,requests,sources,businesses,
    failures:{operation:op.technicalError,exceptions:op.exceptions,searches:op.searches.failures,unresolvedTasks:op.tasks.filter((t:Row)=>t.state!=='complete')},
    historicalBaselines:{reports:businesses.flatMap((b:Row)=>b.reports.map((r:Row)=>({businessId:b.id,reportId:r.id,createdAt:r.created_at}))),limitation:'Only reports tied to this operation’s saved audits are included. No earlier measurement is inferred. Current visibility describes saved samples, not trends, market share, causation or guaranteed future performance.'}};
  return redactResearch({...bundle,sources:sources.map(s=>traceFindings(s,s.sourceId)),businesses:businesses.map((b:Row)=>traceFindings(b,b.sourceId))});
}
