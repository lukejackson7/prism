import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,evidence} from '../../scripts/research-fixture.js';
import {supplementMarketEvidence,currentVerification} from './verification.js';
import {recoverSavedOperation} from './recovery.js';
import {one,write,rows} from './intelligenceStore.js';
import {db} from './db.js';
import {analysisQuote} from './optimization.js';

test('missing grounding and malformed partial analysis are independently grounded without invented claims',()=>{
 const url='https://legacy.example/',e=evidence(url);
 const raw:any={pages:[null,{...e.page,headings:[null],phones:{},contactEmails:{}}],analysis:{...e.analysis,warnings:{},services:[...e.analysis.services,null,{value:'Invented service',url,excerpt:'Not on the website',confidence:'high'}]}};
 supplementMarketEvidence(raw,'roof repair','Austin, Texas');
 assert.equal(raw.analysis.grounding.identityAfter,1);
 assert.equal(raw.analysis.grounding.servicesBefore,3);
 assert.equal(raw.analysis.grounding.servicesAfter,1);
 assert.equal(raw.analysis.services[0].value,'Roof repair');
 assert.equal(currentVerification(raw,{website:url},'roof repair','Austin, Texas').commercialEligible,true);
 for(const analysis of [{identity:{},services:{},areas:null},[], 'legacy']){
  const partial:any={pages:{},analysis};
  supplementMarketEvidence(partial,'roof repair','Austin, Texas');
  assert.equal(partial.analysis.grounding.identityAfter,0);
  assert.equal(partial.analysis.grounding.servicesAfter,0);
  assert.equal(currentVerification(partial,{website:url},'roof repair','Austin, Texas').commercialEligible,false);
 }
});

test('interrupted cached legacy research recovers offline and resumes without repeating successful paid requests',async()=>{
 const f=await fixture();try{
  const start=await f.call('/research',{kind:'analyze',website:'https://recover-legacy.example/',maxBudget:20,approved:true});
  const done=await f.wait(start.id);assert.equal(done.phase,'complete',done.error);
  const op=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.'+start.id)!.value);
  const item=op.items[0],raw=JSON.parse(one('SELECT findings FROM audits WHERE id=?',item.auditId)!.findings);
  delete raw.analysisSource;delete raw.analysis.grounding;delete raw.analysis.assessments;
  write('UPDATE audits SET findings=? WHERE id=?',JSON.stringify(raw),item.auditId);
  op.phase='paused';op.error="Cannot set properties of undefined (setting 'identityAfter')";
  write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(op),'research.operation.'+op.id);
  const protectedData=()=>JSON.stringify({responses:rows('SELECT * FROM provider_responses ORDER BY id'),usage:rows('SELECT * FROM provider_usage ORDER BY run_id')});
  const before=protectedData(),authorization=structuredClone(op.authorization),calls=structuredClone(f.calls),pages=structuredClone(raw.pages);
  const original=globalThis.fetch;globalThis.fetch=async()=>{throw Error('Recovery must be offline');};
  try{recoverSavedOperation(op);}finally{globalThis.fetch=original;}
  assert.equal(protectedData(),before);assert.deepEqual(op.authorization,authorization);assert.equal(op.maxBudget,20);
  const recovered=JSON.parse(one('SELECT findings FROM audits WHERE id=?',item.auditId)!.findings);
  assert.deepEqual(recovered.pages,pages);assert.equal(recovered.analysis.grounding.identityAfter,1);
  assert.ok(recovered.analysisSource);assert.equal(op.error,undefined);assert.equal(op.phase,'complete');
  await f.call('/research/'+op.id+'/authorize',{approved:true,maxBudget:20});
  const resumed=await f.wait(op.id);assert.equal(resumed.phase,'complete',resumed.error);
  assert.deepEqual(f.calls,calls);assert.equal(protectedData(),before);
  const cohortStart=await f.call('/research',{kind:'find',industry:'roof repair',location:'Austin, Texas',count:10,maxBudget:20,approved:true});
  const cohortDone=await f.wait(cohortStart.id);assert.equal(cohortDone.phase,'complete',cohortDone.error);
  const cohort=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.'+cohortStart.id)!.value);
  // This case isolates offline recovery; replacement orchestration has its own
  // regression. Model an already exhausted discovery pass here.
  cohort.discoveryStopped=true;
  write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(cohort),'research.operation.'+cohort.id);
  const broken=cohort.items[0],paidOnly=cohort.items[1],cacheOnly=cohort.items[2];
  const cachedQuote=analysisQuote(cacheOnly.id,cacheOnly.auditId);assert.ok(cachedQuote.cached);
  const legacyCache:any=structuredClone(cachedQuote.cached);delete legacyCache.grounding;delete legacyCache.assessments;
  write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(legacyCache),'analysis.cache.'+cachedQuote.cache);
  for(const i of [broken,paidOnly,cacheOnly]){
   const saved=JSON.parse(one('SELECT findings FROM audits WHERE id=?',i.auditId)!.findings);
   delete saved.analysisSource;delete saved.analysis.grounding;
   if(i===paidOnly||i===cacheOnly)delete saved.analysis;
   if(i===cacheOnly){delete saved.analysisFingerprint;write('UPDATE research_tasks SET run_id=NULL WHERE operation_id=? AND task_key=?',cohort.id,'analysis:'+i.id);}
   write('UPDATE audits SET findings=? WHERE id=?',JSON.stringify(saved),i.auditId);
  }
  // A real per-business persistence failure must not cancel the worker cohort.
  db.exec(`CREATE TRIGGER fail_one_business BEFORE UPDATE ON audits WHEN OLD.id=${Number(broken.auditId)} BEGIN SELECT RAISE(ABORT,'Fixture business write failure'); END`);
  const paidBefore=structuredClone(f.calls);
  try{
   await f.call('/research/'+cohort.id+'/authorize',{approved:true,maxBudget:20});
   const partial=await f.wait(cohort.id);assert.equal(partial.phase,'partially_complete',partial.error);
   assert.match(partial.results.find((r:any)=>r.id===broken.id).error,/Fixture business write failure/);
   assert.equal(partial.tasks.find((t:any)=>t.key==='verification:'+paidOnly.id)?.state,'complete');
   assert.ok(JSON.parse(one('SELECT findings FROM audits WHERE id=?',paidOnly.auditId)!.findings).analysis?.grounding);
   const cachedResult=JSON.parse(one('SELECT findings FROM audits WHERE id=?',cacheOnly.auditId)!.findings);
   assert.equal(cachedResult.analysis.grounding.identityAfter,1);assert.equal(cachedResult.analysis.assessments.length,11);
   assert.deepEqual(f.calls,paidBefore);
  }finally{db.exec('DROP TRIGGER fail_one_business');}
 }finally{f.close();}
});
