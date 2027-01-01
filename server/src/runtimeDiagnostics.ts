import {crawlActions} from './crawlFailures.js';
import {verificationReasons} from './verificationCodes.js';
import {AsyncLocalStorage} from 'node:async_hooks';
import {execFileSync} from 'node:child_process';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {db} from './db.js';
import {projectRoot} from './environment.js';

type Data=Record<string,any>;
const context=new AsyncLocalStorage<string>();
const runContext=new AsyncLocalStorage<number>();
export const currentDiagnosticRun=()=>runContext.getStore();
export const withDiagnosticRun=<T>(id:number,fn:()=>T)=>runContext.run(id,fn);
export const currentResearchId=()=>context.getStore();
export const withResearchDiagnostics=<T>(id:string,fn:()=>T)=>context.run(id,fn);
let initialized=false;
export function initRuntimeDiagnostics(){
  if(initialized)return;
  db.exec(`CREATE TABLE IF NOT EXISTS research_diagnostics(id INTEGER PRIMARY KEY,operation_id TEXT NOT NULL,at TEXT NOT NULL,event TEXT NOT NULL,data TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS diagnostics_operation ON research_diagnostics(operation_id,id);
    CREATE TABLE IF NOT EXISTS research_runtime_build(operation_id TEXT PRIMARY KEY,version TEXT NOT NULL,commit_id TEXT,configuration TEXT NOT NULL,started_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS research_execution_build(id INTEGER PRIMARY KEY,operation_id TEXT NOT NULL,version TEXT NOT NULL,commit_id TEXT,started_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS research_calculation_totals(operation_id TEXT NOT NULL,stage TEXT NOT NULL,count INTEGER NOT NULL,duration_ms REAL NOT NULL,PRIMARY KEY(operation_id,stage));
    CREATE TABLE IF NOT EXISTS research_revision(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL);
    INSERT OR IGNORE INTO research_revision VALUES(1,0);`);
  for(const table of ['audits','provider_usage','research_tasks','competitive_opportunity_reviews','intelligence_providers'])if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table))
    for(const action of ['INSERT','UPDATE','DELETE'])db.exec(`CREATE TRIGGER IF NOT EXISTS research_revision_${table}_${action} AFTER ${action} ON ${table} BEGIN UPDATE research_revision SET revision=revision+1 WHERE id=1; END;`);
  // Reusing a snapshot must still observe changed evidence, reviews and cohort scope.
  const evidenceSettings=['ecosystem.evidence.%','ecosystem.operationEvidence.%','research.operation.%','measurement.plan.%','research.marketCampaign.%','research.verificationCampaign.%','phase2.parentCampaign.%','phase2.frozenCampaign.%'];
  for(const action of ['INSERT','UPDATE','DELETE']){
    const versions=action==='UPDATE'?['OLD','NEW']:[action==='DELETE'?'OLD':'NEW'];
    const changed=versions.flatMap(row=>evidenceSettings.map(prefix=>`${row}.key LIKE '${prefix}'`)).join(' OR ');
    db.exec(`CREATE TRIGGER IF NOT EXISTS research_settings_v2_${action} AFTER ${action} ON settings WHEN ${changed}
      BEGIN UPDATE research_revision SET revision=revision+1 WHERE id=1; END;`);
    db.exec(`DROP TRIGGER IF EXISTS research_settings_${action}`);
  }
  const fields=(db.prepare('PRAGMA table_info(prospects)').all() as Data[]).map(c=>c.name).filter(name=>!['ai_visibility_score','opportunity_score'].includes(name));
  db.exec(`CREATE TRIGGER IF NOT EXISTS research_prospect_revision AFTER UPDATE OF ${fields.join(',')} ON prospects BEGIN UPDATE research_revision SET revision=revision+1 WHERE id=1; END;`);
  for(const table of ['research_runtime_build','research_execution_build'])if(!(db.prepare('PRAGMA table_info('+table+')').all() as Data[]).some(c=>c.name==='identity_json'))db.exec('ALTER TABLE '+table+' ADD COLUMN identity_json TEXT');
  initialized=true;
}
export function researchRevision(){try{return (db.prepare('SELECT revision FROM research_revision WHERE id=1').get() as Data)?.revision??0;}catch{return 0;}}
const numeric=new Set('businessId marketId campaignId runId versionId durationMs elapsedMs timeoutMs attempts inputTokens outputTokens reservation estimated reported budget count requested completed failed recommendations mentions citations recommendationDenominator mentionDenominator citationDenominator uncertainRecommendations opportunities eligibleBusinesses cacheHits classifications aggregations cohorts coverage tokens inputRate outputRate searchRate httpStatus'.split(' '));
const flags=new Set(['exploratoryEligible','commercialEligible','cached','eligible','completionUncertain','enabled','apiSucceeded','inconsistentEligibility','previouslyConfirmed','measurementAvailable','scopeCorrected']);
const categories=new Set(['provider_timeout','provider_blocked','policy_rejection','invalid_credentials','access_denied','insufficient_credits','spend_limit','usage_limit','provider_configuration','unsupported_model','malformed_request','rate_limit','unknown_429','api_failure','invalid_format','request_failure','classification_failure','aggregation_failure','snapshot_failure','planning_failure','diagnostic_failure']);
const stages=new Set(['queued','discovering','screening','confirmation','analyzing','verifying','measuring','paused','failed','partially_complete','complete','interrupted','discovery_empty','discovery_approval','visibility_approval','provider_execution','database_processing','response_classification','visibility_aggregation','snapshot_generation','optimization_planning','local_processing','discovery','additional discovery','website validation and crawling','website validation','business extraction and evidence analysis','business information extraction','business eligibility assessment','AI visibility measurement','shared customer-intent search preparation','business-specific optimization planning','competitive analysis','targeted service, contact and about verification','targeted public-source verification','Business discovery','AI visibility measurement','Website evidence analysis']);
export const safeDiagnosticMessage=(category:string)=>({provider_timeout:'Provider request timed out; completion and billing are uncertain.',provider_blocked:'Provider blocked the request; the specific cause is unconfirmed. It will not be automatically repeated or rerouted.',policy_rejection:'Provider declined the prompt for policy reasons.',invalid_credentials:'Provider credentials were rejected.',insufficient_credits:'Provider billing or quota restriction.',rate_limit:'Provider rate limit reached.'}[category]??'The affected task requires review; sensitive technical details remain local.');
function safeIdentifier(value:unknown,kind:string){
  if(typeof value!=='string'||!/^[a-zA-Z0-9_.:-]{1,160}$/.test(value))return undefined;
  for(const key of ['OPENAI_API_KEY','GEMINI_API_KEY','PERPLEXITY_API_KEY','ANTHROPIC_API_KEY','XAI_API_KEY','PRISM_DIAGNOSTICS_GITHUB_TOKEN'])if(process.env[key]&&value.includes(process.env[key]!.trim()))return undefined;
  if(/sk-|github_pat|gh[pousr]_|bearer|password|secret/i.test(value))return undefined;
  if(kind==='model'&&!/^(gpt-|o[134]|gemini|claude|grok|sonar|fixture|test)/i.test(value))return 'custom';
  if(kind==='requestId'&&!/^(req_[a-zA-Z0-9_-]+|[a-fA-F0-9-]{16,})$/.test(value))return undefined;
  return value;
}
// No arbitrary strings, nested objects, response text, queries, business names,
// websites, headers or environment records can cross this allowlist.
export function sanitizeDiagnostic(input:unknown):Data{
  const result:Data={};if(!input||typeof input!=='object')return result;
  for(const [key,value] of Object.entries(input)){
    if((numeric.has(key)||/^(?:identity|services|areas)(?:Before|After|HighBefore|MediumBefore|HighAfter|MediumAfter)$/.test(key))&&typeof value==='number'&&Number.isFinite(value))result[key]=value;
    else if(flags.has(key)&&typeof value==='boolean')result[key]=value;
    else if(key==='action'&&typeof value==='string'&&Object.values(crawlActions).includes(value))result.action=value;
    else if(key==='reasons'&&Array.isArray(value))result.reasons=value.filter(v=>verificationReasons.includes(v));
    else if(key==='stage'&&typeof value==='string'&&stages.has(value))result.stage=value;
    else if(key==='state'&&['planned','running','complete','failed','review','pending','interrupted','confirmed','discovered','analyzed','incomplete','unconfirmed'].includes(String(value)))result.state=value;
    else if(key==='category'&&typeof value==='string'&&categories.has(value)){result.category=value;result.message=safeDiagnosticMessage(value);}
    else if(key==='provider'&&['openai','gemini','perplexity','claude','grok'].includes(String(value)))result.provider=value;
    else if(['model','requestId'].includes(key)){const safe=safeIdentifier(value,key);if(safe)result[key]=safe;}
    else if(key==='code'&&typeof value==='string'&&['model_not_found','rate_limit_exceeded','insufficient_quota','credit_balance_exhausted','content_policy_violation','invalid_prompt','invalid_response','invalid_api_key','unsupported_tool','invalid_request_error','organization_spend_limit_exceeded','project_spend_limit_exceeded','api_key_spend_limit_exceeded','crawl_dns','crawl_timeout','crawl_access','crawl_robots','crawl_content','crawl_address','crawl_network'].includes(value))result.code=value;
    else if(key==='taskKey'&&typeof value==='string'&&/^[a-z-]+(?::\d+){0,3}$/.test(value))result.taskKey=value;
    else if(['startedAt','finishedAt'].includes(key)&&typeof value==='string'&&!Number.isNaN(Date.parse(value)))result[key]=new Date(value).toISOString();
    else if(key==='reason'&&['supported_scope','identity_or_scope_uncertain','individual_task_failure','no_completed_observations','matching_saved_observations'].includes(String(value)))result.reason=value;
  }
  return result;
}
export const eventNames=new Set(['stage_transition','operation_event','task_state','task_dispatched','request_configuration','provider_started','provider_finished','calculation_started','calculation_finished','cache_hit','business_failure','verification','cohort_membership','visibility_inputs','optimization_counts','publication','ecosystem_bounded_recovery','ecosystem_alternative_provider','ecosystem_alternative_unavailable','ecosystem_planning_unavailable','ecosystem_semantic_followup_unavailable','ecosystem_source_reasoning_unavailable']);
export function recordDiagnostic(id:string|undefined,event:string,data:Data={}){
  if(!id||!eventNames.has(event))return;
  try{initRuntimeDiagnostics();
    if(event==='calculation_started')return;
    if(event==='calculation_finished'){
      const safe=sanitizeDiagnostic(data);if(safe.stage)db.prepare('INSERT INTO research_calculation_totals VALUES(?,?,1,?) ON CONFLICT(operation_id,stage) DO UPDATE SET count=count+1,duration_ms=duration_ms+excluded.duration_ms').run(id,safe.stage,safe.durationMs??0);
      return;
    }
    const identity=buildIdentity();
    db.prepare('INSERT OR IGNORE INTO research_runtime_build(operation_id,version,commit_id,configuration,started_at,identity_json) VALUES(?,?,?,?,?,?)').run(id,identity.version,identity.commit??null,JSON.stringify(sanitizeDiagnostic(data)),new Date().toISOString(),JSON.stringify(identity));
    db.prepare('INSERT INTO research_diagnostics(operation_id,at,event,data) VALUES(?,?,?,?)').run(id,new Date().toISOString(),event,JSON.stringify(sanitizeDiagnostic(data)));}catch{/* Diagnostics must never stop research. */}
}
export function recordExecutionBuild(id:string){
  try{initRuntimeDiagnostics();const identity=buildIdentity();db.prepare('INSERT INTO research_execution_build(operation_id,version,commit_id,started_at,identity_json) VALUES(?,?,?,?,?)').run(id,identity.version,identity.commit??null,new Date().toISOString(),JSON.stringify(identity));}catch{/* Research continues if diagnostics are unavailable. */}
}
const activities=new Map<string,{stage:string;startedAt:string}>();
export const diagnosticActivity=(id:string)=>activities.get(id);
export function timedDiagnostic<T>(id:string|undefined,stage:string,fn:()=>T,data:Data={}):T{
  const started=performance.now(),previous=id?activities.get(id):undefined;
  if(id)activities.set(id,{stage,startedAt:new Date().toISOString()});
  recordDiagnostic(id,'calculation_started',{stage,...data});
  try{return fn();}
  finally{
    recordDiagnostic(id,'calculation_finished',{stage,...data,durationMs:performance.now()-started});
    if(id){if(previous)activities.set(id,previous);else activities.delete(id);}
  }
}
let build:{version:string;commit?:string;modified:boolean;sourceFingerprint?:string}|undefined;
let sourceRepo:string|undefined;
export function sourceRepository(){
  if(sourceRepo)return sourceRepo;
  try{const remote=execFileSync('git',['config','--get','remote.origin.url'],{cwd:projectRoot,encoding:'utf8',timeout:1000,windowsHide:true,stdio:['ignore','pipe','ignore']}).trim();const match=remote.match(/github\.com[:/]([a-zA-Z0-9-]+\/[a-zA-Z0-9_.-]+?)(?:\.git)?$/);if(match)return sourceRepo=match[1].toLowerCase();}catch{}
  return 'lukejackson7/prism';
}
export function buildIdentity(){
  if(build)return build;
  let version='unknown',commit:string|undefined,modified=false;
  try{const value=JSON.parse(readFileSync(new URL('../../package.json',import.meta.url),'utf8')).version;if(/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(value))version=value;}catch{}
  try{const result=execFileSync('git',['rev-parse','HEAD'],{cwd:projectRoot,encoding:'utf8',timeout:1000,windowsHide:true,stdio:['ignore','pipe','ignore']}).trim();if(/^[a-f0-9]{40}$/.test(result))commit=result;}catch{}
  try{modified=!!execFileSync('git',['status','--porcelain','--untracked-files=normal'],{cwd:projectRoot,encoding:'utf8',timeout:1000,windowsHide:true,stdio:['ignore','pipe','ignore']}).trim();}catch{}
  let sourceFingerprint:string|undefined;
  try{const digest=createHash('sha256');for(const root of ['server/src','src','scripts'])for(const file of (readdirSync(path.join(projectRoot,root),{recursive:true}) as string[]).filter(f=>/\.(?:ts|tsx|mts|mjs|ps1)$/.test(f)).sort()){digest.update(root+'/'+file.replace(/\\/g,'/'));digest.update(readFileSync(path.join(projectRoot,root,file)));}for(const file of ['package.json','package-lock.json','tsconfig.json','vite.config.ts'])digest.update(readFileSync(path.join(projectRoot,file)));sourceFingerprint=digest.digest('hex');}catch{}
  return build={version,commit,modified,sourceFingerprint};
}

// Capture at module load: changing the checkout cannot relabel a running process.
buildIdentity();
