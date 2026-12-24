import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {createApp} from './app.js';
import {db} from './db.js';
import {quote} from './intelligence.js';
import {optimizationPlan} from './optimization.js';
import {visibilityFor,eligibilityDecision} from './intelligenceStore.js';
import {researchVerification} from './verification.js';

test('opportunity review and matched-repeat APIs preserve snapshots, enforce frozen config and never spend during preparation',async t=>{
  const originalFetch=globalThis.fetch;
  t.mock.method(globalThis,'fetch',async()=>{throw Error('This offline test forbids provider requests');});
  const app=createApp(),server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const base=`http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const call=async(path:string,method='GET',body?:unknown,status=200)=>{
    const response=await originalFetch(base+path,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
    const result=await response.json();assert.equal(response.status,status,JSON.stringify(result));return result;
  };
  const url='https://target.example/services',excerpt='Target Pools is a pool care business. We offer pool equipment repair. Serving Austin, Texas. Pumps and heaters are supported. Request repairs through the existing service form.';
  const raw={url:'https://target.example/',industry:'pool care',pages:[{url,text:excerpt}],analysis:{identity:{value:'Target Pools',url,excerpt,confidence:'high'},eligible:true,services:[{value:'pool equipment repair',url,excerpt,confidence:'high'}],areas:[{value:'Austin, Texas',url,excerpt,confidence:'high'}],assessments:[]}};
  try{
    db.exec(`INSERT INTO markets(id,name,industry,location) VALUES(1,'Pool market','pool care','Austin, Texas');
      INSERT INTO prospects(id,business_name,website,website_key,market_id,industry,location,service_categories) VALUES(1,'Target Pools','https://target.example/','target.example',1,'pool care','Austin, Texas','["pool equipment repair"]');
      INSERT INTO market_prompts(id,market_id) VALUES(1,1);
      INSERT INTO prompt_versions(id,prompt_id,query,service,location,intent) VALUES(1,1,'Which pool equipment repair providers should I contact in Austin, Texas?','pool equipment repair','Austin, Texas','Repair selection');
      INSERT INTO measurement_campaigns(id,market_id,name) VALUES(1,1,'Frozen baseline');
      INSERT INTO campaign_prompts VALUES(1,1);`);
    db.prepare('INSERT INTO prospect_market_scopes VALUES(1,1,?,?)').run('Austin, Texas',JSON.stringify(['pool care']));
    const provider=db.prepare("SELECT * FROM intelligence_providers WHERE provider='openai'").get() as any;
    const configuration=JSON.stringify(['openai',provider.model,provider.tokens,provider.input_rate,provider.output_rate,provider.search_rate]);
    db.prepare("INSERT INTO audits(id,prospect_id,url,status,findings) VALUES(1,1,?,'complete',?)").run(raw.url,JSON.stringify(raw));
    db.prepare("INSERT INTO market_runs(id,market_id,version_id,provider,channel,requested_model,requested_at,campaign_id,configuration) VALUES(1,1,1,'openai','API',?,'2026-12-20T12:00:00Z',1,?)").run(provider.model,configuration);
    db.prepare("INSERT INTO provider_responses(id,model,status,answer) VALUES(1,?,'confirmed',?)").run(provider.model,'Providers to compare:\n- **Peer Pools** — Repairs pumps. [Repair](https://peer.example/services/pool-repair/)');
    const snapshot=JSON.stringify({campaignId:1,samples:[{responseId:1,classification:'absent',recommended:false,mentioned:false,cited:false,eligibility:{eligible:true,evidence:[{url,excerpt}]}}]});
    db.prepare('INSERT INTO reports(id,prospect_id,audit_id,snapshot) VALUES(1,1,1,?)').run(snapshot);
    const plan=optimizationPlan(raw,visibilityFor(1,1)),candidate=plan.competitiveIntelligence.opportunities[0];assert.ok(candidate,JSON.stringify(visibilityFor(1,1).observations));
    const review={opportunityId:candidate.id,revision:candidate.revision,reviewer:'Owner',independentReviewer:'Independent tester',
      customerImpact:{url,excerpt,detail:'The independent buyer task documented that the service navigation did not expose the existing repair form.'},
      ownerApprovalArtifact:'records/owner-approval.json',accessArtifact:'records/access-review.json',approvedFactsArtifact:'records/facts-approval.json',
      independentReviewArtifact:'records/independent-review.json',comparatorEligibilityArtifact:'records/peer-eligibility.json',scope:'existing_page'};
    await call('/audits/1/opportunity-reviews?campaignId=1','POST',{...review,revision:'0'.repeat(64)},409);
    await call('/audits/1/opportunity-reviews?campaignId=1','POST',review,201);
    const reviewed=optimizationPlan(raw,visibilityFor(1,1));
    assert.equal(reviewed.competitiveIntelligence.opportunities[0].state,'qualified');
    assert.ok(reviewed.initialProject.deliverables.some((d:any)=>d.phase2OpportunityId===candidate.id),JSON.stringify({message:'Qualified work must reach the executable one-day batch',project:reviewed.initialProject,opportunities:reviewed.opportunities,rejected:reviewed.rejectedRecommendations}));
    const frozen=await call('/reports/1/measurement-plans','POST',{outcomeWindow:'14–28 days after verified publication',stopRule:'One separately approved panel; retain null and adverse outcomes'},201);
    const design={outcomeWindow:'14-28 days after publication',stopRule:'One approved repeat'};
    const completionEvidence={implementationEvidence:'records/approved-diff.json',independentCompletionEvidence:'records/acceptance.json',liveAt:'2026-12-22T12:00:00Z'};
    await call('/reports/1/measurement-plans','POST',{...design,...completionEvidence},409);
    await call('/reports/1/measurement-plans','POST',{...design,...completionEvidence,implementer:'Alice',independentReviewer:' ALICE '},409);
    const direct=await call('/reports/1/measurement-plans','POST',{...design,...completionEvidence,implementer:'Alice',independentReviewer:'Bob'},201);
    assert.equal(direct.implementationStatus,'independently_recorded');
    await call('/measurement-plans/'+frozen.id+'/completion','POST',{...completionEvidence,implementer:'Alice',independentReviewer:' alice '},409);
    db.prepare("INSERT INTO matched_research_reviews(plan_id,kind,record) VALUES(?,'completion',?)").run(frozen.id,JSON.stringify(completionEvidence));
    assert.equal((await call('/measurement-plans/'+frozen.id)).comparison.implementationStatus,'not_independently_recorded');
    assert.equal(frozen.conditions.length,1);assert.equal(frozen.conditions[0].classification,'absent');
    db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('research.marketCampaign.1','authorized-operation');
    const operation=JSON.stringify({id:'authorized-operation',industry:'pool care',location:'Austin, Texas',maxBudget:1,groups:[{campaignId:1,marketId:1,prospectIds:[1]}],items:[{id:1,confirmed:true,auditId:1}]});
    db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('research.operation.authorized-operation',operation);
    const prepared=await call('/measurement-plans/'+frozen.id+'/prepare-repeat','POST',{prepare:true},201);
    assert.equal(prepared.paidRequestsStarted,0);
    assert.equal((await call('/measurement-plans/'+frozen.id+'/prepare-repeat','POST',{prepare:true},201)).campaignId,prepared.campaignId);
    assert.equal(db.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.marketCampaign.'+prepared.campaignId),'authorized-operation');
    assert.equal(db.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.operation.authorized-operation'),operation,'Repeat preparation must not add autonomous worker groups');
    const p=db.prepare('SELECT * FROM prospects WHERE id=1').get() as any;
    const question=db.prepare('SELECT * FROM prompt_versions WHERE id=1').get() as any;
    const decision=eligibilityDecision(p,{...question,version_id:1,market_id:1,campaign_id:prepared.campaignId},false);
    assert.equal(decision.eligible,true,JSON.stringify({decision,verification:researchVerification(1,prepared.campaignId)}));
    assert.equal(db.prepare('SELECT count(*) FROM provider_usage').pluck().get(),0);
    assert.equal(db.prepare('SELECT count(*) FROM market_runs').pluck().get(),1);
    assert.equal(db.prepare('SELECT snapshot FROM reports WHERE id=1').pluck().get(),snapshot);
    assert.equal(db.prepare('SELECT query FROM prompt_versions WHERE id=1').pluck().get(),'Which pool equipment repair providers should I contact in Austin, Texas?');
    db.prepare("UPDATE intelligence_providers SET tokens=tokens+1 WHERE provider='openai'").run();
    assert.throws(()=>quote(1,1,'openai',prepared.campaignId),/Frozen measurement conditions/);
    const loaded=await call('/measurement-plans/'+frozen.id);
    assert.equal(loaded.comparison.visibilityImprovement,'unestablished');
    assert.equal(loaded.comparison.comparisons[0].completed,0);
    await call('/measurement-plans/'+frozen.id+'/completion','POST',{implementer:'Implementation agent',independentReviewer:'Independent tester',implementationEvidence:'records/approved-diff.json',independentCompletionEvidence:'records/acceptance.json',liveAt:'2026-12-22T12:00:00Z'},201);
    await call('/measurement-plans/'+frozen.id+'/accuracy-reviews','POST',{responseId:1,state:'unreviewed',reviewer:'Evidence reviewer',answerPassage:'Repairs pumps.',evidenceArtifact:'records/accuracy-review.json',detail:'No claim about Target Pools occurs in this answer; accuracy remains unreviewed.'},201);
    const completion=await call('/measurement-plans/'+frozen.id);
    assert.equal(completion.comparison.implementationStatus,'independently_recorded');
    assert.equal(completion.comparison.visibilityImprovement,'unestablished');
    assert.equal(completion.snapshot.implementationStatus,'not_independently_recorded','Original design snapshot stays immutable');
  }finally{server.close();await once(server,'close');}
});
