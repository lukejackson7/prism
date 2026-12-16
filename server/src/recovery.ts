import {initResearchBudgets} from './researchBudget.js';
import {one,write,visibilityFor} from './intelligenceStore.js';
import {parse} from './db.js';
import {reevaluateSaved,currentVerification,mergeVerificationEvidence,reconcileVerification} from './verification.js';
import {optimizationPlan} from './optimization.js';
import {recordExecutionBuild} from './runtimeDiagnostics.js';
type Row=Record<string,any>;
// Offline recovery never imports or starts a worker, crawls, or dispatches providers.
export function recoverSavedOperation(op:Row,businessId?:number){
  initResearchBudgets();
  recordExecutionBuild(op.id);
  for(const item of op.items.filter((i:Row)=>businessId===undefined||i.id===businessId)){
    try{
    const audit=one('SELECT findings FROM audits WHERE id=?',item.auditId??0);if(!audit)continue;
    let raw=parse<Row>(audit.findings,{});
    const analysisTask=one('SELECT run_id FROM research_tasks WHERE operation_id=? AND task_key=?',op.id,'analysis:'+item.id);
    raw=reevaluateSaved(raw,analysisTask?.run_id);
    const targeted=one('SELECT run_id FROM research_tasks WHERE operation_id=? AND task_key=?',op.id,'targeted:'+item.id);
    const saved=targeted?.run_id?one("SELECT findings FROM audits WHERE id=? AND status='complete'",targeted.run_id):undefined;
    if(saved)raw=mergeVerificationEvidence(raw,parse<Row>(saved.findings,{})).raw;
    const p=one('SELECT * FROM prospects WHERE id=?',item.id)??{};
    const v=currentVerification(raw,p,op.verificationIndustry||op.industry||p.industry||'',op.location||p.location||'');
    write('UPDATE audits SET findings=? WHERE id=?',JSON.stringify(raw),item.auditId);
    if(v.commercialEligible)write("UPDATE research_tasks SET state='complete',error=NULL,finished_at=coalesce(finished_at,CURRENT_TIMESTAMP) WHERE operation_id=? AND task_key=?",op.id,'verification:'+item.id);
    if(v.commercialEligible&&/identityAfter/.test(item.error??''))item.error=undefined;
    }catch(error){item.error=(error as Error).message;}
  }
  reconcileVerification(op);
  // Cohort changes affect all comparisons, including already completed businesses.
  const cache=new Map<string,any>();
  for(const item of op.items){
    try{const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',item.auditId??0)?.findings??'{}',{});
    const group=op.groups.find((g:Row)=>g.prospectIds?.includes(item.id));
    const visibility=item.confirmed&&group?visibilityFor(item.id,group.campaignId,cache):undefined;
    write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.plan.'+op.id+'.'+item.id,JSON.stringify(optimizationPlan(raw,visibility)));
    }catch(error){item.error=(error as Error).message;}
  }
  if(/identityAfter/.test(op.error??'')){
    op.error=undefined;
    op.phase=op.items.every((i:Row)=>i.confirmed&&!i.error)&&!one("SELECT 1 FROM research_tasks WHERE operation_id=? AND state<>'complete' LIMIT 1",op.id)?'complete':'partially_complete';
  }
  write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.operation.'+op.id,JSON.stringify(op));
  return op;
}
