import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../../scripts/research-fixture.js';
import {one,rows,write} from './intelligenceStore.js';

test('Continue explicitly replaces timed-out discovery batches for 10, 25 and 50 targets, preserving paid successes and reservations',async()=>{
  const f=await fixture();try{
    for(const [count,round] of [[10,0],[25,1],[50,3]]){
      f.timeoutDiscovery(round);
      const discoveryBefore=f.calls.discovery.length;
      const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count,maxBudget:20,approved:true});
      const partial=await f.wait(start.id);
      assert.equal(partial.phase,round?'partially_complete':'paused');
      const failed=partial.tasks.find((t:any)=>t.diagnostics?.category==='provider_timeout');
      assert.ok(failed);assert.equal(failed.state,'failed');assert.equal(failed.diagnostics.completionUncertain,true);
      assert.equal(partial.results.length,round*10);assert.equal(f.calls.discovery.length-discoveryBefore,round+1);
      assert.match(failed.error,/Completion and billing are uncertain/);
      const prior=partial.results.map((r:any)=>({id:r.id,auditId:r.auditId,analysis:JSON.stringify(r.analysis)}));
      const usage=one('SELECT * FROM provider_usage WHERE run_id=?',failed.runId)!;
      assert.ok(usage.reserved>0);assert.equal(usage.reported,null);
      const calls=f.calls.discovery.length,analyses=f.calls.analysis;
      for(let n=0;n<3;n++)await f.call('/research/'+start.id);
      assert.equal(f.calls.discovery.length,calls,'Polling cannot grant a replacement request');
      if(count===10){
        // Older live timeout diagnostics must also recover through Continue.
        const key='discovery.diagnostics.'+failed.runId,d=JSON.parse(one('SELECT value FROM settings WHERE key=?',key)!.value);
        d.category='request_failure';d.message='Discovery request failed (The operation was aborted due to timeout).';delete d.completionUncertain;
        write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(d),key);
      }
      await Promise.all([f.call('/research/'+start.id+'/authorize',{approved:true,maxBudget:20}),f.call('/research/'+start.id+'/authorize',{approved:true,maxBudget:20})]);
      const complete=await f.wait(start.id);
      assert.equal(complete.phase,'complete',complete.error);assert.equal(complete.results.length,count);
      assert.equal(new Set(complete.results.map((r:any)=>r.id)).size,count);
      assert.equal(f.calls.analysis-analyses,count-prior.length,'Successful analyses are not repeated');
      for(const previous of prior){const current=complete.results.find((r:any)=>r.id===previous.id);assert.equal(current.auditId,previous.auditId);assert.equal(JSON.stringify(current.analysis),previous.analysis);}
      assert.ok(complete.discoveryRuns.includes(failed.runId));assert.deepEqual(one('SELECT * FROM provider_usage WHERE run_id=?',failed.runId),usage);
      assert.ok(complete.committed>=partial.committed);
      const attempts=f.calls.discovery.slice(discoveryBefore);
      assert.equal(attempts.filter((r:any)=>r.retryOf===failed.runId).length,1,'Concurrent Continue cannot dispatch duplicate replacements');
      assert.ok(attempts.every((r:any)=>r.batchSize<=10));
      assert.equal(complete.discoveryRuns.length,attempts.length);
      const successful=rows("SELECT r.id FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE s.status='discovered'").map(r=>r.id);
      assert.ok(successful.length>=Math.ceil(count/10));
      const paid=f.calls.discovery.length+f.calls.analysis+f.calls.visibility;
      await f.call('/research/'+start.id+'/authorize',{approved:true,maxBudget:20});await f.wait(start.id);
      assert.equal(f.calls.discovery.length+f.calls.analysis+f.calls.visibility,paid,'Continue preserves every successful paid request');
    }
    const release=f.holdDiscovery();
    const running=await f.call('/research',{kind:'find',industry:'Roofing services',location:'Austin',count:10,maxBudget:20,approved:true});
    try{
      let snapshot:any;
      for(let n=0;n<100;n++){snapshot=await f.call('/research/'+running.id);if(snapshot.activity)break;await new Promise(r=>setTimeout(r,5));}
      assert.equal(snapshot.activity.stage,'Business discovery');assert.equal(snapshot.activity.timeoutSeconds,300);
      write('UPDATE market_runs SET requested_at=? WHERE id=?',new Date(Date.now()-65000).toISOString(),snapshot.discoveryRun);
      const later=await f.call('/research/'+running.id);assert.ok(later.activity.elapsedSeconds>=65);assert.equal(later.phase,'discovering');
    }finally{release();}
    await f.wait(running.id);
  }finally{f.close();}
});
