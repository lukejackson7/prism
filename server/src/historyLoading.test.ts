import test from 'node:test';
import assert from 'node:assert/strict';
import {loadResearchHistory,researchMatchesFilter,mergeResearchDetails} from '../../src/researchHistory.js';
import {fixture} from '../../scripts/research-fixture.js';
import {db} from './db.js';

test('a failed saved selection leaves the history available and permits another selection',async()=>{
 const events:string[]=[];
 await loadResearchHistory(async<T>(path:string):Promise<T>=>{if(path==='/research')return [{id:'good'}] as T;throw Error('Saved session unavailable');},'bad',{
  current:()=>true,list:rows=>events.push('list:'+rows[0].id),detail:()=>events.push('detail'),listError:()=>{},detailError:e=>events.push(e),settled:()=>events.push('settled')
 });
 assert.ok(events.includes('list:good'));assert.ok(events.includes('Saved session unavailable'));assert.ok(events.includes('settled'));assert.ok(!events.includes('detail'));
});
test('late responses from a previous research selection never replace the open session',async()=>{
 const events:string[]=[];
 await loadResearchHistory(async<T>():Promise<T>=>({id:'old'}) as T,'old',{current:()=>false,list:()=>events.push('list'),detail:()=>events.push('detail'),listError:()=>events.push('error'),detailError:()=>events.push('error'),settled:()=>events.push('settled')});
 assert.deepEqual(events,[]);
 assert.ok(researchMatchesFilter({confirmed:false},'All',()=> 'Service coverage unclear'));
 assert.ok(researchMatchesFilter({confirmed:false},'Service coverage unclear',()=> 'Service coverage unclear'));
 assert.ok(!researchMatchesFilter({confirmed:false},'Qualified businesses',()=> 'Service coverage unclear'));
});

test('slow history does not gate a selected assessment and navigation can skip redundant history requests',async()=>{
 let release!:()=>void;const blocked=new Promise<void>(resolve=>{release=resolve;});const events:string[]=[];
 const loading=loadResearchHistory(async<T>(path:string):Promise<T>=>{if(path==='/research'){await blocked;return [] as T;}return {id:'selected'} as T;},'selected',{
  current:()=>true,list:()=>events.push('history'),detail:async()=>{events.push('summary');await Promise.resolve();events.push('assessment');},listError:()=>{},detailError:()=>{},settled:()=>events.push('settled')
 });
 await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(events,['summary','assessment','settled']);release();await loading;
 const paths:string[]=[];
 await loadResearchHistory(async<T>(path:string):Promise<T>=>{paths.push(path);return {id:'selected'} as T;},'selected',{history:false,current:()=>true,list:()=>{},detail:()=>{},listError:()=>{},detailError:()=>{},settled:()=>{}});
 assert.deepEqual(paths,['/research/selected']);
});

test('recent business details survive return navigation but revisions and expiry withhold stale evidence',()=>{
 const rows=[1,2,3].map(id=>({id,detailLoaded:false,optimizationPlan:{}}));
 const summary={id:'session',revision:'same',results:rows};
 const opened=(id:number)=>({...summary,results:rows.map(r=>r.id===id?{...r,detailLoaded:true,findings:['original saved evidence']}:r)});
 let state=mergeResearchDetails(summary,opened(1));state=mergeResearchDetails(state,opened(2));
 const back=mergeResearchDetails(state,summary);assert.equal(back.results.find((r:any)=>r.id===1).detailLoaded,true);assert.equal(back.results.find((r:any)=>r.id===2).detailLoaded,true);
 const third=mergeResearchDetails(state,opened(3));assert.equal(third.results.filter((r:any)=>r.detailLoaded).length,2);
 assert.equal(mergeResearchDetails(third,{...summary,revision:'changed'}).results.some((r:any)=>r.detailLoaded),false);
 state.results[0].optimizationPlan={holisticStrategy:{ecosystemResearch:{expiresAt:'2000-01-01'}}};
 assert.equal(mergeResearchDetails(state,summary).results[0].detailLoaded,false);
 assert.equal(mergeResearchDetails(state,{...summary,id:'another-session'}).results.some((r:any)=>r.detailLoaded),false);
});
test('one unreadable historical record does not break the research list or discard saved data',async()=>{
 const localFetch=globalThis.fetch;const f=await fixture();try{
  db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('research.operation.bad-history','{unreadable');
  db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('research.operation.legacy-history',JSON.stringify({id:'legacy-history',kind:'find',phase:'discovery_approval',maxBudget:1,industry:'Roofing',location:'Austin'}));
  const list=await f.call('/research');
  assert.equal(list.length,2);assert.equal(list.find((r:any)=>r.id==='bad-history').phase,'unavailable');
  const legacy=await f.call('/research/legacy-history');assert.deepEqual(legacy.results,[]);
  const bad=await localFetch(f.root+'/api/research/bad-history');assert.equal(bad.status,422);
  const missing=await localFetch(f.root+'/api/research/missing-history');assert.equal(missing.status,404);
  assert.equal((db.prepare('SELECT value FROM settings WHERE key=?').get('research.operation.bad-history') as any).value,'{unreadable');
 }finally{f.close();}
});
