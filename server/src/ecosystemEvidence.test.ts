import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fixture} from '../../scripts/research-fixture.js';
import {one,write} from './intelligenceStore.js';
import {ecosystemEvidence,ecosystemEvidenceCurrent} from './ecosystemEvidence.js';
import {ecosystemHash} from './ecosystemDispatch.js';
import {validateExternalReview} from './ecosystemClaims.js';

const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
test('historical evidence is safe and cannot acquire current evidence or review authority through normalization',async()=>{
 const f=await fixture({legacySingleProvider:false});
 try{
  const op=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:4,approved:true});
  const done=await f.wait(op.id),item=done.results[0];
  const raw=JSON.parse(one('SELECT findings FROM audits WHERE id=?',item.auditId)!.findings);
  const key='ecosystem.operationEvidence.'+op.id+'.'+item.id;
  const paidBefore=JSON.stringify(f.calls);
  write('DELETE FROM settings WHERE key=?',key);
  const missing=await f.call(`/research/${op.id}/ecosystem-results`);
  assert.equal(missing.businesses.find((b:any)=>b.businessId===item.id).evidenceHash,null);
  for(const legacy of [null,{},[],{sources:null},{sources:{}},{sources:[null]},{sources:[],claims:{comparisons:[{}]}},{sources:[],reviews:{}},
   {sourceHash:hash(raw),sources:[],expiresAt:'invalid',claims:{comparisons:[]}},
   {sourceHash:hash(raw),sources:[],expiresAt:'2000-01-01',claims:{comparisons:[]}}]){
   write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)',key,JSON.stringify(legacy));
   const result=await f.call(`/research/${op.id}/ecosystem-results`),b=result.businesses.find((b:any)=>b.businessId===item.id);
   assert.ok(Array.isArray(b.evidence.sources));assert.equal(b.comparison.evidenceCurrent,false);assert.equal(b.comparison.newVerifiedFindings,0);
   assert.throws(()=>validateExternalReview(b.evidence,{}));
   assert.ok((await f.call(`/research/${op.id}`)).results.length);
  }
  const sources=[{url:'https://record.example/',passages:[{url:'https://record.example/',excerpt:'Original unmodified passage'}],identity:'matched'}];
  const valid={sourceHash:hash(raw),sources,expiresAt:new Date(Date.now()+86400000).toISOString(),claims:{comparisons:[]}};
  write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(valid),key);
  const b=(await f.call(`/research/${op.id}/ecosystem-results`)).businesses.find((b:any)=>b.businessId===item.id);
  assert.equal(b.evidenceHash,ecosystemHash(sources));assert.deepEqual(b.evidence.sources,sources);assert.equal(b.comparison.evidenceCurrent,true);
  assert.equal(ecosystemEvidenceCurrent(ecosystemEvidence(valid),'changed'),false);
  assert.equal(JSON.stringify(f.calls),paidBefore,'Opening historical evidence performs no provider work');
  await holisticRegression(f);
 }finally{f.close();}
});

async function holisticRegression(f:Awaited<ReturnType<typeof fixture>>){
  const original=globalThis.fetch;let searches=0;
  globalThis.fetch=async(input,init)=>{
   const body=JSON.parse(String(init?.body??'{}'));
   if(String(body.input??'').startsWith('Independent public ecosystem source discovery')){
    searches++;return Response.json({status:'completed',model:'fixture',usage:{input_tokens:100,output_tokens:100},output:[{type:'web_search_call',status:'completed',action:{sources:[]}},{type:'message',content:[{type:'output_text',text:'No verified original record found; absence is not established.',annotations:[]}]}]});
   }
   return original(input,init);
  };
  const start=await f.call('/research',{kind:'analyze',website:'https://holistic.example/',location:'Austin',approved:true,maxBudget:4,holisticResearch:true});
  let done=await f.wait(start.id);assert.equal(done.holisticResearch,true);assert.equal(searches,3,'Two source-discovery questions plus bounded official-evidence synthesis when external routes find no record');assert.ok(done.committed<=done.maxBudget);
  const synthesized=(await f.call(`/research/${start.id}/ecosystem-results`)).businesses[0].evidence;
  assert.equal(synthesized.findings.length,0,'Unsuccessful research never forces an opportunity');
  const before=searches,analysis=f.calls.analysis,visibility=f.calls.visibility;
  await f.call(`/research/${start.id}/businesses/${done.results[0].id}/recover`,{});
  const quote=await f.call(`/research/${start.id}/ecosystem-estimate`,{businessIds:[done.results[0].id]});
  assert.equal(quote.estimate,0);assert.equal(quote.additionalPaidRequests,0);assert.equal(searches,before);assert.equal(f.calls.analysis,analysis);assert.equal(f.calls.visibility,visibility);
  // Make configured search reservations exceed the authorized cap.
  write("UPDATE intelligence_providers SET search_rate=100 WHERE provider IN ('openai','claude')");
  const capped=await f.call('/research',{kind:'analyze',website:'https://capped.example/',location:'Austin',approved:true,maxBudget:4,holisticResearch:true});
  done=await f.wait(capped.id);assert.equal(searches,before);assert.ok(done.committed<=4);assert.equal(done.maxBudget,4);
  const evidence=(await f.call(`/research/${capped.id}/ecosystem-results`)).businesses[0];
  assert.ok(evidence.comparison.coverage.every((c:any)=>c.status!=='ecosystem_complete'));
  const paid=searches;await f.call(`/research/${capped.id}/authorize`,{approved:true,maxBudget:5,budgetOnly:true});assert.equal(searches,paid,'Budget-only authorization never dispatches work');
}
