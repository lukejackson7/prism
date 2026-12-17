import {db} from './db.js';
import {currentResearchId} from './runtimeDiagnostics.js';

type Row=Record<string,any>;
const operationKey='research.operation.';
export function initResearchBudgets(){
  db.transaction(()=>{
    db.exec(`CREATE TABLE IF NOT EXISTS research_request_budgets(run_id INTEGER PRIMARY KEY REFERENCES market_runs(id),operation_id TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS research_request_operation ON research_request_budgets(operation_id);`);
    // Import saved ownership once. Keep deprecated settings and the entire usage ledger
    // for old databases/diagnostics, but never consult their caps for authorization.
    const markers=['migration.research-budget.v1','migration.research-budget.v2'];
    if(markers.every(marker=>db.prepare('SELECT 1 FROM settings WHERE key=?').get(marker)))return;
    const operations=(db.prepare("SELECT value FROM settings WHERE key LIKE 'research.operation.%'").all() as Row[])
      .map(r=>JSON.parse(r.value)).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
    for(const op of operations){
      const ids=new Set<number>([...(op.discoveryRuns??[]),...(op.analysisRuns??[]),...(op.discoveryRun?[op.discoveryRun]:[])]);
      for(const group of op.groups??[])for(const r of db.prepare('SELECT id FROM market_runs WHERE campaign_id=?').all(group.campaignId) as Row[])ids.add(r.id);
      // Older workers could persist a paid task ID before updating operation arrays.
      // Audit IDs use the same integer range: only matching paid task/channel pairs
      // establish ownership, never crawl or targeted-verification audit references.
      if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='research_tasks'").get())
        for(const r of db.prepare(`SELECT r.id FROM research_tasks t JOIN market_runs r ON r.id=t.run_id WHERE t.operation_id=? AND
          ((r.channel='Analysis' AND t.task_key LIKE 'analysis:%') OR
           (r.channel='Discovery' AND (t.task_key='discovery' OR t.task_key LIKE 'discovery-extra:%')) OR
           (r.channel='API' AND t.task_key LIKE 'visibility:%'))`).all(op.id) as Row[])ids.add(r.id);
      for(const id of ids)db.prepare('INSERT OR IGNORE INTO research_request_budgets SELECT run_id,? FROM provider_usage WHERE run_id=?').run(op.id,id);
    }
    for(const marker of markers)db.prepare('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)').run(marker,'true');
  }).immediate();
}
export function researchCommitted(operationId:string):number{
  return (db.prepare(`SELECT coalesce(sum(coalesce(u.reported,u.reserved)),0) total FROM provider_usage u
    JOIN research_request_budgets b ON b.run_id=u.run_id WHERE b.operation_id=?`).get(operationId) as Row).total;
}
export function researchForCampaign(campaignId:number|null|undefined):string|undefined{
  if(!campaignId)return;
  const assigned=db.prepare('SELECT value FROM settings WHERE key IN (?,?) LIMIT 1').get('research.marketCampaign.'+campaignId,'research.verificationCampaign.'+campaignId) as Row|undefined;
  if(assigned)return assigned.value;
  const legacy=db.prepare("SELECT json_extract(s.value,'$.id') id FROM settings s,json_each(s.value,'$.groups') g WHERE s.key LIKE 'research.operation.%' AND json_extract(g.value,'$.campaignId')=? LIMIT 1").get(campaignId) as Row|undefined;
  return legacy?.id;
}
export function researchBudgetAvailability(reservation:number,campaignId?:number|null):{allowed:boolean;blockedReason?:string;remainingBudget?:number}{
  const id=currentResearchId()??researchForCampaign(campaignId);
  if(!id)return {allowed:true}; // Standalone requests retain explicit quoted-cost approval.
  const saved=db.prepare('SELECT value FROM settings WHERE key=?').get(operationKey+id) as Row|undefined;
  if(!saved)return {allowed:false,blockedReason:'Research authorization is missing. Reopen saved research and authorize its budget.'};
  const op=JSON.parse(saved.value),spent=researchCommitted(id);
  if(!Number.isFinite(op.maxBudget)||op.maxBudget<=0)return {allowed:false,blockedReason:'The saved research budget is invalid. Enter a positive authorized budget and Continue research.'};
  const holdback=op.phase==='measuring'?0:(op.measurementReserve??0);
  const remainingBudget=Math.max(0,op.maxBudget-spent-holdback),allowed=spent+reservation+holdback<=op.maxBudget+1e-10;
  return {allowed,remainingBudget,blockedReason:allowed?undefined:researchBudgetError(op.maxBudget,spent,reservation).message};
}
export function researchRequestFits(reservation:number,campaignId?:number|null){return researchBudgetAvailability(reservation,campaignId).allowed;}
export function researchBudgetError(budget:number,committed:number,next:number){
  return new Error(`Research budget exhausted: the next request needs $${next.toFixed(6)}, with $${Math.max(0,budget-committed).toFixed(6)} remaining of $${budget.toFixed(6)} authorized. Increase the authorized research budget and Continue research. Completed work and outstanding reservations are retained.`);
}
// Called inside each request's IMMEDIATE transaction, before dispatch. Reading the
// persisted budget and linking the usage row here makes parallel reservations atomic.
export function reserveResearchRequest(runId:number,reservation:number,taskKey?:string){
  const run=db.prepare('SELECT channel,campaign_id,version_id,provider FROM market_runs WHERE id=?').get(runId) as Row;
  const operationId=currentResearchId()??researchForCampaign(run.campaign_id);
  // Advanced standalone requests carry explicit approval of their quoted reservation.
  if(!operationId)return;
  if(!db.inTransaction)throw new Error('Research reservation requires a transaction.');
  const saved=db.prepare('SELECT value FROM settings WHERE key=?').get(operationKey+operationId) as Row|undefined;
  if(!saved)throw new Error('Research authorization is missing. Reopen saved research and authorize its budget.');
  const op=JSON.parse(saved.value),spent=researchCommitted(operationId);
  if(!Number.isFinite(op.maxBudget)||op.maxBudget<=0)throw new Error('The saved research budget is invalid. Enter a positive authorized budget and Continue research.');
  if(!Number.isFinite(reservation)||reservation<0)throw new Error('The request price is invalid. Review provider pricing in API setup.');
  const holdback=run.channel==='API'?0:(op.measurementReserve??0);
  if(spent+reservation+holdback>op.maxBudget+1e-10)throw researchBudgetError(op.maxBudget,spent,reservation+holdback);
  db.prepare('INSERT INTO research_request_budgets(run_id,operation_id) VALUES(?,?)').run(runId,operationId);
  if(run.channel==='Discovery'){
    op.discoveryRuns=[...new Set([...(op.discoveryRuns??[]),...(op.discoveryRun?[op.discoveryRun]:[]),runId])];op.discoveryRun=runId;
  }else if(run.channel==='Analysis')op.analysisRuns=[...new Set([...(op.analysisRuns??[]),runId])];
  if(run.channel==='API')taskKey='visibility:'+run.campaign_id+':'+run.version_id+(op.measurementPlan?':'+run.provider:'');
  // Persist recovery identifiers with the reservation, closing the crash window
  // before the caller's onReserved callback can save its in-memory operation.
  db.prepare('UPDATE settings SET value=? WHERE key=?').run(JSON.stringify(op),operationKey+operationId);
  if(taskKey&&db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='research_tasks'").get())
    db.prepare("UPDATE research_tasks SET run_id=?,state='running',updated_at=CURRENT_TIMESTAMP WHERE operation_id=? AND task_key=?").run(runId,operationId,taskKey);
}
