import {initResearchBudgets} from './researchBudget.js';
import {one,write,visibilityFor} from './intelligenceStore.js';
import {parse} from './db.js';
import {reevaluateSaved,currentVerification,mergeVerificationEvidence,reconcileVerification} from './verification.js';
import {optimizationPlan} from './optimization.js';
import {recordExecutionBuild} from './runtimeDiagnostics.js';
type Row=Record<string,any>;
// Offline recovery never imports or starts a worker, crawls, or dispatches providers.
export function recoverSavedOperation(op:Row,businessId?:number){
  const baseline='research.recoveryBaseline.'+op.id;
  if(['complete','partially_complete','interrupted'].includes(op.phase)&&!one('SELECT value FROM settings WHERE key=?',baseline))write('INSERT INTO settings(key,value) VALUES(?,?)',baseline,JSON.stringify({capturedAt:new Date().toISOString(),operation:op,plans:op.items.map((i:Row)=>({businessId:i.id,savedPlan:parse(one('SELECT value FROM settings WHERE key=?','research.plan.'+op.id+'.'+i.id)?.value??'null',null)})),reason:'Pre-recovery checkpoint and plans; local reinterpretation preserves historical provider evidence and questions.'}));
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
  let observed=0,verified=0;
  for(const item of op.items){
    try{const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',item.auditId??0)?.findings??'{}',{});
    const group=op.groups.find((g:Row)=>g.prospectIds?.includes(item.id));
    const visibility=item.confirmed&&group?visibilityFor(item.id,group.campaignId,cache):undefined;
    if(item.confirmed){verified++;observed+=visibility?.count??0;}
    write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.plan.'+op.id+'.'+item.id,JSON.stringify(optimizationPlan({...raw,industry:op.industry},visibility,raw)));
    if(visibility?.count)write("UPDATE research_tasks SET state='complete',error=NULL,finished_at=coalesce(finished_at,CURRENT_TIMESTAMP) WHERE operation_id=? AND task_key IN (?,?)",op.id,'competition:'+item.id,'optimization:'+item.id);
    }catch(error){item.error=(error as Error).message;}
  }
  const successful=op.groups.reduce((n:number,g:Row)=>n+(one("SELECT count(*) count FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.campaign_id=? AND s.status='confirmed'",g.campaignId)?.count??0),0);
  op.eligibilityHealth={successfulSearches:successful,verifiedBusinesses:verified,observations:observed,abnormal:successful>0&&verified>0&&observed===0,recovery:'Saved evidence reinterpreted locally; historical questions and provider responses preserved.'};
  if(op.eligibilityHealth.abnormal)op.phase='partially_complete';
  else if(['complete','partially_complete'].includes(op.phase)&&verified>=(op.kind==='find'?(op.count??10):1)&&op.items.filter((i:Row)=>i.confirmed).every((i:Row)=>{
    const g=op.groups.find((g:Row)=>g.prospectIds?.includes(i.id));return g&&visibilityFor(i.id,g.campaignId,cache).count>0;
  })&&!one("SELECT 1 FROM research_tasks WHERE operation_id=? AND state<>'complete' AND (business_id IS NULL OR business_id IN (SELECT value FROM json_each(?))) AND task_key NOT LIKE 'targeted:%' AND task_key NOT LIKE 'extraction:%' AND task_key NOT LIKE 'competitor-source:%' LIMIT 1",op.id,JSON.stringify(op.items.filter((i:Row)=>i.confirmed).map((i:Row)=>i.id))))op.phase='complete';
  if(/identityAfter/.test(op.error??'')){
    op.error=undefined;
    op.phase=!op.eligibilityHealth.abnormal&&op.items.every((i:Row)=>i.confirmed&&!i.error)&&!one("SELECT 1 FROM research_tasks WHERE operation_id=? AND state<>'complete' LIMIT 1",op.id)?'complete':'partially_complete';
  }
  write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.operation.'+op.id,JSON.stringify(op));
  return op;
}
