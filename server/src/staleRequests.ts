import {one,rows,write} from './intelligenceStore.js';
import {providerTimeoutMs,providerTimeoutError,expireProviderWait} from './providerTimeouts.js';
// Does not release or recreate billing reservations. Terminal rows are immutable.
export function recoverStaleRequests(now=Date.now()){
  const recovered:number[]=[];
  for(const r of rows("SELECT r.id,r.channel,r.requested_at FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE s.status='pending'")){
    const stage=['Discovery','Ecosystem'].includes(r.channel)?'discovery':r.channel==='Analysis'?'analysis':'visibility';
    const deadline=providerTimeoutMs(stage);
    if(now-Date.parse(r.requested_at)<deadline)continue;
    const error=providerTimeoutError('Stale '+stage,deadline);
    if(!write("UPDATE provider_responses SET status='interrupted',error=? WHERE id=? AND status='pending'",error.message,r.id).changes)continue;
    if(!one('SELECT 1 FROM settings WHERE key=?','provider.failure.'+r.id))write('INSERT INTO settings(key,value) VALUES(?,?)','provider.failure.'+r.id,JSON.stringify({category:error.category,message:error.message,...error.response}));
    write("UPDATE research_tasks SET state='failed',error=?,finished_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE run_id=? AND state='running' AND (task_key LIKE 'analysis:%' OR task_key LIKE 'visibility:%' OR task_key='discovery' OR task_key LIKE 'discovery-extra:%')",error.message,r.id);
    expireProviderWait(r.id);recovered.push(r.id);
  }
  return recovered;
}
