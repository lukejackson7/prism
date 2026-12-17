import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../../scripts/research-fixture.js';
import {one,write} from './intelligenceStore.js';
test('one creation request completes 10, 25 and 50 full assessments using shared searches; bounded top-ups and legacy correction preserve records',async()=>{
 const f=await fixture();try{
  for(const count of [10,25,50]){
   const before={...f.calls};const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count,maxBudget:20,approved:true});
   assert.ok(one('SELECT operation_id FROM research_jobs WHERE operation_id=?',start.id));assert.ok(start.authorization);
   const op=await f.wait(start.id);assert.equal(op.phase,'complete',op.error);assert.equal(op.count,count);
   assert.deepEqual(op.counts,{requested:count,discovered:count,analyzed:count,verified:count,unresolved:0,measured:count,planned:count,incomplete:0});
   assert.equal(f.calls.analysis-before.analysis,count);assert.equal(f.calls.visibility-before.visibility,10,'All businesses share ten matching questions');
   assert.equal(f.calls.discovery.at(-1).count,count);
   for(const r of op.results){assert.ok(r.analysis);assert.equal(r.confirmed,true);assert.equal(r.visibility.count,10);assert.equal(r.visibility.recommendationRate,0);assert.ok(r.visibility.observations.every((o:any)=>o.answer));assert.ok(r.optimizationPlan.opportunities[0].materials.length);assert.ok(r.contactEmail);}
   const paid=f.calls.analysis+f.calls.visibility+f.calls.discovery.length;
   await f.call('/research/'+op.id+'/authorize',{approved:true,maxBudget:20});await f.wait(op.id);
   assert.equal(f.calls.analysis+f.calls.visibility+f.calls.discovery.length,paid,'Continue does not repeat successful paid requests');
  }
  f.setPartial();const start=await f.call('/research',{kind:'find',industry:'Roofing contractor',location:'Austin',count:10,maxBudget:20,approved:true});const op=await f.wait(start.id);
  assert.equal(op.results.length,3);assert.equal(op.counts.measured,3);assert.match(op.shortfall,/3 of 10/);assert.equal(op.discoveryRound,3);
  const extra=f.calls.discovery.slice(-3);assert.equal(extra[0].round,1);assert.equal(extra[1].round,2);assert.equal(extra[2].round,3);assert.ok(extra[0].excludeWebsites.length);assert.ok(extra[0].excludeSources.includes('https://directory.example/list'));
  // A paused or partial legacy operation accepts explicit advanced correction, then Continue finishes without crawling again.
  for(const phase of ['paused','partially_complete']){
   const legacy=await f.call('/research',{kind:'analyze',website:`https://${phase}.example/`,maxBudget:20});
   await new Promise(r=>setTimeout(r,30));const saved=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.'+legacy.id)!.value);saved.phase=phase;
   write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(saved),'research.operation.'+legacy.id);
   await f.call('/research/'+legacy.id+'/confirm',{businesses:[{id:legacy.items[0].id,business_name:'Fixture '+phase,industry:'Roofing',location:'Austin, Texas',services:['Roof repair']}]});
   const crawls=f.calls.crawls;await f.call('/research/'+legacy.id+'/authorize',{approved:true,maxBudget:20});const result=await f.wait(legacy.id);
   assert.equal(result.phase,'complete');assert.equal(result.results[0].visibility.count,10);assert.equal(f.calls.crawls,crawls);
  }
 }finally{f.close();}
});
