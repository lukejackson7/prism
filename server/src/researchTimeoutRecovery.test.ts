import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../../scripts/research-fixture.js';
import {one} from './intelligenceStore.js';

test('evidence and visibility timeouts require Continue authorization, keeping successful requests and uncertain reservations',async()=>{
  const f=await fixture();try{
    for(const stage of ['analysis','visibility']){
      stage==='analysis'?f.timeoutAnalysis():f.timeoutVisibility();
      const start=await f.call('/research',{kind:'analyze',website:`https://${stage}-timeout.example/`,maxBudget:20,approved:true});
      const partial=await f.wait(start.id);assert.equal(partial.phase,'partially_complete');
      const failed=partial.tasks.find((t:any)=>t.diagnostics?.category==='provider_timeout');assert.ok(failed);
      assert.equal(failed.attempts,1);assert.equal(partial.results[0].visibility.count,stage==='analysis'?0:9);
      const reservation=one('SELECT * FROM provider_usage WHERE run_id=?',failed.runId);
      const before={analysis:f.calls.analysis,visibility:f.calls.visibility,crawls:f.calls.crawls,targetAudits:one('SELECT count(*) n FROM audits WHERE url=?',`https://${stage}-timeout.example/`)?.n};
      await f.call('/research/'+start.id);assert.equal(f.calls.analysis,before.analysis);assert.equal(f.calls.visibility,before.visibility);
      await f.call('/research/'+start.id+'/authorize',{approved:true,maxBudget:20});
      const complete=await f.wait(start.id);assert.equal(complete.phase,'complete',complete.error);assert.equal(complete.results[0].visibility.count,10);
      assert.equal(f.calls.analysis-before.analysis,stage==='analysis'?1:0);assert.equal(f.calls.visibility-before.visibility,stage==='analysis'?10:1);
      assert.equal(one('SELECT count(*) n FROM audits WHERE url=?',`https://${stage}-timeout.example/`)?.n,before.targetAudits,'Continue never repeats the target crawl');
      const newSources=complete.tasks.filter((t:any)=>/^(ecosystem-source:|competitor-source:)/.test(t.key)&&!partial.tasks.some((p:any)=>p.runId===t.runId));
      assert.ok(f.calls.crawls-before.crawls<=new Set(newSources.map((t:any)=>t.runId)).size,'Only newly available external leads may add crawls');assert.deepEqual(one('SELECT * FROM provider_usage WHERE run_id=?',failed.runId),reservation);
      const paid=f.calls.analysis+f.calls.visibility;
      await f.call('/research/'+start.id+'/authorize',{approved:true,maxBudget:20});await f.wait(start.id);
      assert.equal(f.calls.analysis+f.calls.visibility,paid);
    }
  }finally{f.close();}
});
