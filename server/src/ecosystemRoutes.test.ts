import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,evidence} from '../../scripts/research-fixture.js';
import {one,rows} from './intelligenceStore.js';

test('authorized ecosystem queue dispatches only its quoted searches and preserves website evidence, prior plans and visibility observations',async()=>{
 const f=await fixture({evidenceFor:url=>{
   const e=evidence(url);
   if(url.includes('profiles.example')){e.page.text='Fixture batch10-0. Phone: 512-555-9999';e.page.links=['https://batch10-0.example/'];}
   else e.page.text+='\nPhone: 512-555-1212';
   return e;
 }});
 try{
  const created=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:4,approved:true,expandedEcosystem:true});
  const done=await f.wait(created.id);assert.equal(done.phase,'complete');assert.equal(done.expandedEcosystem,true);
  const selected=done.results.find((b:any)=>b.business_name==='Fixture batch10-0'),businessId=selected.id;
  const before={audits:JSON.stringify(rows('SELECT id,findings FROM audits WHERE prospect_id IS NOT NULL ORDER BY id')),visibility:JSON.stringify(rows("SELECT r.id,s.answer,s.status FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.channel='API' ORDER BY r.id")),paid:rows('SELECT id FROM market_runs').length,analysis:f.calls.analysis,searches:f.calls.visibility};
  await assert.rejects(f.call(`/research/${created.id}/authorize`,{approved:true,maxBudget:3,budgetOnly:true}),/cannot reduce/);
  const updated=await f.call(`/research/${created.id}/authorize`,{approved:true,maxBudget:5,budgetOnly:true});
  assert.equal(updated.maxBudget,5);assert.equal(updated.phase,'complete');
  assert.equal(rows('SELECT id FROM market_runs').length,before.paid,'Budget-only authorization does not dispatch provider work');
  let externalCalls=0;
  const savedFetch=globalThis.fetch;
  globalThis.fetch=async(input,init)=>{
    const body=JSON.parse(String(init?.body??'{}'));
    if(String(body.input??'').startsWith('Independent public ecosystem source discovery')){
      externalCalls++;assert.equal(body.max_tool_calls,3);assert.equal(body.text,undefined);
      return Response.json({status:'completed',model:'fixture',usage:{input_tokens:100,output_tokens:100},output:[{type:'web_search_call',status:'completed',action:{sources:[{url:'https://profiles.example/fixture-batch10-0'}]}},{type:'message',content:[{type:'output_text',text:'A source lead; facts require inspection.',annotations:[{url:'https://profiles.example/fixture-batch10-0'}]}]}]});
    }
    return savedFetch(input,init);
  };
  const body={businessIds:[businessId],provider:'openai'};
  const q=await f.call(`/research/${created.id}/ecosystem-estimate`,body);
  assert.equal(q.allowed,true);assert.equal(q.additionalPaidRequests,2);assert.equal(externalCalls,0);
  await assert.rejects(f.call(`/research/${created.id}/ecosystem-authorize`,{...body,approved:true,token:'0'.repeat(64)}),/Quote changed/);assert.equal(externalCalls,0);
  const authorized=await f.call(`/research/${created.id}/ecosystem-authorize`,{...body,approved:true,token:q.token});assert.match(authorized.status,/queued/);
  await f.wait(created.id);
  assert.equal(externalCalls,q.additionalPaidRequests);
  assert.equal(f.calls.analysis,before.analysis);assert.equal(f.calls.visibility,before.searches);
  assert.equal(JSON.stringify(rows('SELECT id,findings FROM audits WHERE prospect_id IS NOT NULL ORDER BY id')),before.audits);
  assert.equal(JSON.stringify(rows("SELECT r.id,s.answer,s.status FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.channel='API' ORDER BY r.id")),before.visibility);
  assert.ok(one('SELECT value FROM settings WHERE key=?','ecosystem.baseline.'+created.id+'.'+businessId));
  const result=await f.call(`/research/${created.id}/ecosystem-results`),target=result.businesses.find((b:any)=>b.businessId===businessId);
  assert.equal(target.comparison.coverage.length,q.additionalPaidRequests);assert.ok(target.committed>0);assert.equal(target.costs.length,externalCalls);assert.equal(target.comparison.newVerifiedFindings,0);assert.equal(target.comparison.commercialOutcome,'Unmeasured; no causal outcome or lift established');
  const c=target.evidence.claims.comparisons.find((c:any)=>c.field==='phone');assert.ok(c);
  const review={comparisonId:c.id,evidenceHash:target.evidenceHash,sourceHash:target.evidence.sourceHash,beforeClaimId:c.external.id,afterClaimId:c.official[0].id,proposer:'Researcher',reviewer:'Separate checker',sameEntityAndRole:true,currentFactsVerified:true,ownerApproved:true,separateScopeApproved:true,customerBenefit:'The corrected inquiry phone connects buyers to the current business line.',permissionReference:'Fixture owner account permission and separately agreed correction scope',validationPlan:'Separate checker compares the published phone with the current approved business line and original passages.',accessMode:'authorized account edit',estimatedHours:1};
  const reviewed=await f.call(`/research/${created.id}/ecosystem-review/${businessId}`,review);
  assert.ok(reviewed.optimizationPlan.businessOpportunities.some((o:any)=>o.externalIntervention));
  const snapshot=await f.call(`/research/${created.id}`);
  assert.ok(snapshot.results.find((b:any)=>b.id===businessId).optimizationPlan.businessOpportunities.some((o:any)=>o.externalIntervention),'reviewed work survives normal snapshot projection');
  const repeat=await f.call(`/research/${created.id}/ecosystem-estimate`,body);assert.equal(repeat.estimate,0);
  assert.match((await f.call(`/research/${created.id}/ecosystem-authorize`,{...body,approved:true,token:repeat.token})).status,/queued/);
  await f.wait(created.id);assert.equal(externalCalls,q.additionalPaidRequests);
 }finally{f.close();}
});
