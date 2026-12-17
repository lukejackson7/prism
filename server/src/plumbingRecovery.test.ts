import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fixture} from '../../scripts/research-fixture.js';
import {currentVerification,groundedIndustryRelation} from './verification.js';
import {recoverStaleRequests} from './staleRequests.js';
import {one,write,rows} from './intelligenceStore.js';
import {optimizationPlan,planWork} from './optimization.js';
const bytes=gunzipSync(readFileSync(new URL('./fixtures/plumbing-full-research.json.gz',import.meta.url)));
const full=JSON.parse(bytes.toString());

test('saved plumbing export recovers four excluded providers; unknown industries use grounded relationships and exclude suppliers',()=>{
 const manifest=JSON.parse(readFileSync(new URL('./fixtures/plumbing-full-research.manifest.json',import.meta.url),'utf8'));
 assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);
 assert.equal(full.researchId,'f552fa91-c5b1-4163-aaf9-03e5f8af136c');
 for(const name of ['LALO','A&T','Westmoreland','We Plumb']){
  const b=full.businesses.find((b:any)=>b.business_name.includes(name));assert.ok(b,name);
  const s=full.sources.find((s:any)=>s.id===b.auditId);const raw={...s.findings,pages:s.pages};
  assert.equal(currentVerification(raw,b,full.parameters.industry,full.parameters.location).commercialEligible,true,name);
 }
 const url='https://acoustic.example/services';const service={value:'Vibration analysis',url,excerpt:'Our Acoustic engineering services include vibration analysis for laboratories.',confidence:'high'};
 const page={url,title:'Acoustic engineering',headings:[{text:'Acoustic engineering'}],text:service.excerpt};
 assert.equal(groundedIndustryRelation(service,'Acoustic engineering',{},[page]),'specialized');
 assert.equal(groundedIndustryRelation({...service,value:'Vibration analysis supplier'},'Acoustic engineering',{},[page]),'adjacent');
 assert.equal(groundedIndustryRelation(service,'Dentistry',{},[page]),'unresolved');
 assert.equal(groundedIndustryRelation({...service,value:'Payroll processing',excerpt:'We provide payroll processing for dentistry clients.'},'Dentistry',{},[{...page,title:'Dentistry',headings:[{text:'Dentistry'}]}]),'unresolved');
 assert.equal(groundedIndustryRelation({...service,value:'Commercial plumbing',excerpt:'We serve commercial offices.'},'Residential plumbing',{},[{...page,title:'Commercial plumbing',headings:[]}]),'unresolved');
});

test('ignored aborts and stalled bodies settle workers, preserve late-response reservations and complete later stages',async()=>{
 process.env.PRISM_VISIBILITY_TIMEOUT_MS='1000';const f=await fixture();
 try{
  for(const mode of ['request','body','stale'] as const){
   f.stallVisibility(mode==='stale'?'request':mode);
   const start=await f.call('/research',{kind:'analyze',website:`https://ignored-${mode}.example/`,maxBudget:20,approved:true});
   if(mode==='stale'){
    let pending:Record<string,any>|undefined;for(let n=0;n<100;n++){pending=one("SELECT r.id FROM market_runs r JOIN provider_responses s USING(id) WHERE s.status='pending' AND r.channel='API' ORDER BY id DESC LIMIT 1");if(pending)break;await new Promise(r=>setTimeout(r,5));}
    assert.ok(pending);write('UPDATE market_runs SET requested_at=? WHERE id=?',new Date(Date.now()-200000).toISOString(),pending.id);assert.ok(recoverStaleRequests().includes(pending.id));
   }
   const result=await f.wait(start.id);
   assert.equal(result.phase,'partially_complete');assert.equal(result.completion.state,'reduced_coverage');assert.equal(result.completion.finished,true);
   assert.equal(result.searches.successful,9);assert.equal(result.completion.measurementCoverage.planned,10);
   assert.ok(result.tasks.some((t:any)=>t.key.startsWith('optimization:')&&t.state==='complete'));
   assert.ok(result.tasks.some((t:any)=>t.key.startsWith('competition:')&&t.state==='complete'));
   const failed=result.searches.requests.find((r:any)=>['failed','interrupted'].includes(r.status));assert.ok(failed);
   const before=JSON.stringify({response:one('SELECT * FROM provider_responses WHERE id=?',failed.id),usage:one('SELECT * FROM provider_usage WHERE run_id=?',failed.id)});
   const paid=f.calls.visibility;f.lateVisibility();await new Promise(r=>setTimeout(r,30));await f.call('/research/'+start.id);
   assert.equal(JSON.stringify({response:one('SELECT * FROM provider_responses WHERE id=?',failed.id),usage:one('SELECT * FROM provider_usage WHERE run_id=?',failed.id)}),before);
   assert.equal(f.calls.visibility,paid);
   const raw=JSON.parse(one('SELECT findings FROM audits WHERE id=?',result.results[0].auditId)!.findings);
   optimizationPlan(raw);const computations=planWork.computations;optimizationPlan(raw);assert.equal(planWork.computations,computations);assert.ok(planWork.hits>0);
  }
  // Replay an orphaned pending request with a successful sibling. Sweep twice:
  // no terminal mutation, billing release or replacement dispatch is permitted.
  const run=rows("SELECT r.* FROM market_runs r JOIN provider_responses s USING(id) WHERE s.status='confirmed' ORDER BY id DESC LIMIT 1")[0];
  write("UPDATE provider_responses SET status='pending',answer='' WHERE id=?",run.id);write('UPDATE market_runs SET requested_at=? WHERE id=?',new Date(Date.now()-200000).toISOString(),run.id);
  const ledger=JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id'));
  assert.ok(recoverStaleRequests().includes(run.id));assert.equal(one('SELECT status FROM provider_responses WHERE id=?',run.id)?.status,'interrupted');assert.deepEqual(recoverStaleRequests(),[]);
  assert.equal(JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id')),ledger);
 }finally{f.close();delete process.env.PRISM_VISIBILITY_TIMEOUT_MS;}
});
