import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../../scripts/research-fixture.js';
import {one,rows,write,visibilityFor,visibilityWork,saveClassification} from './intelligenceStore.js';
import {db} from './db.js';
import {researchWork} from './research.js';
import {diagnosticBundle,diagnosticSummary,publishDiagnostics,diagnosticPublicationSettings} from './diagnosticExport.js';
import {recordDiagnostic,sanitizeDiagnostic} from './runtimeDiagnostics.js';
import {requestSearch} from './intelligenceProviders.js';
import {metricText,observationText} from '../../src/visibilityMetrics.js';
import {reportHtml,type Assessment} from './commercialReport.js';

test('visibility denominators remain explicit in business metrics and both report formats',()=>{
  const value={count:20,recommendations:3,recommendationDenominator:16,mentions:7,citations:5};
  assert.equal(metricText(value),'Recommended in 3 of 16 classifiable searches (19%)');
  assert.equal(observationText(value),'20 completed observations; 4 recommendation classifications uncertain.');
  assert.equal(metricText(value,'mention'),'Mentioned in 7 of 20 completed searches (35%)');
  assert.match(metricText({...value,recommendationDenominator:0,recommendations:0}),/unavailable/);
  const samples=Array.from({length:20},(_,i)=>({provider:'openai',model:'fixture',prompt:'Question '+i,configuration:'fixture',mentioned:i<7,recommended:i<3,cited:i<5,reviewRequired:i>=16,excerpt:'Public fixture',urls:[],source:'API',date:'2026-12-15'}));
  const report={business:'Fixture',website:'https://fixture.example/',date:'2026-12-15',title:'Fixture',summary:'Fixture',plan:'Fixture',pages:1,technical:70,auditDate:'2026-12-15',visibility:20,count:20,samples,findings:[],limitations:[],delivered:[],competitors:[]} as Assessment;
  for(const format of ['executive','comprehensive'] as const){const html=reportHtml({...report,format});if(format==='executive'){assert.match(html,/3 of 16|3\/16/);assert.match(html,/20 completed answers/);assert.match(html,/4 uncertain recommendation classifications/);}else{assert.match(html,/Recommended in 3 of 16 classifiable searches \(19%\)/);assert.match(html,/4 recommendation classifications uncertain/);}assert.doesNotMatch(html,/3\/20/);}
});

test('persisted diagnostics, cache invalidation, per-business isolation and scoped sanitized publication',async t=>{
  const f=await fixture();try{
    const op=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:20,approved:true});
    const complete=await f.wait(op.id);assert.equal(complete.phase,'complete');
    const primary=complete.results[0],other=complete.results[1],campaign=complete.groups[0].campaignId;
    assert.equal(primary.visibility.count,10);assert.equal(other.visibility.count,10);
    const before={...visibilityWork},snapshots=researchWork.snapshots;
    for(let n=0;n<4;n++)await f.call('/research/'+op.id);
    assert.equal(visibilityWork.classifications,before.classifications);assert.equal(visibilityWork.aggregations,before.aggregations);assert.equal(researchWork.snapshots,snapshots);
    const denominator=primary.visibility.recommendationDenominator;
    const run=primary.visibility.observations.find((o:any)=>o.recommendationEligible).id;
    saveClassification(run,primary.id,1,1,'Reviewed supporting excerpt',1);
    const corrected=visibilityFor(primary.id,campaign);assert.equal(corrected.recommendations,1);assert.equal(corrected.recommendationDenominator,denominator);
    const latest=visibilityFor(primary.id);assert.equal(one('SELECT ai_visibility_score FROM prospects WHERE id=?',primary.id)!.ai_visibility_score,latest.score,'Cache reuse still updates the legacy latest-campaign index');
    assert.equal(visibilityWork.classifications-before.classifications,1,'Only the corrected business/response pair is recalculated');
    const queryPlan=rows("EXPLAIN QUERY PLAN SELECT id FROM market_runs WHERE campaign_id=? AND version_id=? AND provider=? ORDER BY id DESC LIMIT 1",campaign,complete.groups[0].versionIds[0],'openai');
    assert.match(JSON.stringify(queryPlan),/runs_campaign_version_provider/);
    // Make one saved answer ambiguous for one business; it is not a successful negative recommendation.
    write('UPDATE provider_responses SET answer=? WHERE id=?',primary.business_name+' has a listing in Austin.',run);
    // Remove the analyst override only for this fixture.
    write('DELETE FROM recommendation_classifications WHERE response_id=? AND prospect_id=?',run,primary.id);
    const uncertain=visibilityFor(primary.id,campaign);assert.equal(uncertain.reviewCount,1);assert.equal(uncertain.recommendationDenominator,denominator-1);assert.equal(uncertain.count,10);
    write("UPDATE provider_responses SET status='failed' WHERE id=?",run);
    assert.equal(visibilityFor(primary.id,campaign).count,9,'A failed request is excluded, not counted as an absent recommendation');
    write("UPDATE provider_responses SET status='confirmed' WHERE id=?",run);

    const secrets=['private client name','contact-private@example.test','website-secret-credential','github_pat_fixture_secret','sk-test-credential'];
    process.env.PRISM_DIAGNOSTICS_GITHUB_TOKEN=secrets[3];
    write('UPDATE prospects SET notes=?,contact_name=?,contact_email=? WHERE id=?',secrets[2],secrets[0],secrets[1],primary.id);
    write('UPDATE provider_responses SET answer=? WHERE id=?',secrets.join(' '),run);
    recordDiagnostic(op.id,'provider_finished',{runId:run,category:'api_failure',message:secrets.join(' '),headers:{Authorization:secrets[3]},rawOutput:secrets.join(' '),websiteEvidence:secrets[2],durationMs:12,httpStatus:500});
    assert.deepEqual(sanitizeDiagnostic({Authorization:'secret',environment:{key:'secret'},privateClient:'secret',durationMs:5}),{durationMs:5});
    const bundle=diagnosticBundle(op.id),encoded=JSON.stringify(bundle)+'\n'+diagnosticSummary(bundle);
    for(const secret of [...secrets,'public@example.com',primary.business_name,primary.website])assert.equal(encoded.includes(secret),false,secret);
    assert.ok(bundle.events.some(e=>e.event==='task_state'&&e.finishedAt));assert.ok(bundle.events.some(e=>e.event==='cohort_membership'));
    assert.ok(bundle.events.some(e=>e.event==='provider_finished'&&e.durationMs>=0));assert.ok(bundle.tasks.some(t=>t.startedAt&&t.finishedAt));
    assert.ok(bundle.application.version);assert.ok(bundle.requests.every((r:any)=>r.durationMs>=0));assert.ok(bundle.requests.some((r:any)=>r.tokens>0&&r.reservation>0));assert.equal(bundle.requests.length,complete.discoveryRuns.length+complete.analysisRuns.length+10);
    assert.ok(one('SELECT count(*) n FROM research_diagnostics WHERE operation_id=?',op.id)!.n>0);

    let calls=0;
    await assert.rejects(publishDiagnostics(op.id,{approved:true,scopeToken:'a'.repeat(64)},async()=>{calls++;throw Error('Must not run');}),/Enable private diagnostics/);assert.equal(calls,0);
    await f.call('/diagnostics/settings',{enabled:true,repository:'fixture-owner/private-diagnostics',authorizeScope:true},'PUT');
    const setting=diagnosticPublicationSettings();
    const mock:typeof fetch=async(url,init)=>{
      calls++;assert.equal(new URL(String(url)).hostname,'api.github.com');
      if(init?.method!=='PUT')return Response.json({private:true,full_name:setting.repository});
      const body=JSON.parse(String(init.body)),published=Buffer.from(body.content,'base64').toString('utf8');
      for(const secret of secrets)assert.equal(published.includes(secret),false);
      assert.ok(String(url).includes('/contents/research/'+op.id+'/'));return Response.json({content:{html_url:'https://github.com/'+setting.repository+'/blob/main/research/fixture.json'}});
    };
    const publication=await publishDiagnostics(op.id,{approved:true,scopeToken:setting.scopeToken},mock);assert.match(publication.url,/github.com/);assert.equal(calls,2);
    await assert.rejects(publishDiagnostics(op.id,{approved:true,scopeToken:setting.scopeToken},async()=>Response.json({private:false,full_name:setting.repository})),/private/);
    await assert.rejects(publishDiagnostics(op.id,{approved:true,scopeToken:'b'.repeat(64)},mock),/authorize/);

    // A classification write failure must leave other business results available.
    db.exec(`CREATE TRIGGER fixture_classification_failure BEFORE INSERT ON business_mentions WHEN NEW.prospect_id=${primary.id} BEGIN SELECT RAISE(ABORT,'fixture classification failure'); END;`);
    write('UPDATE prospects SET aliases=? WHERE id=?','["Fixture extra alias"]',primary.id);
    const partial=await f.call('/research/'+op.id);assert.match(partial.results.find((r:any)=>r.id===primary.id).error,/aggregation needs review/);assert.equal(partial.results.find((r:any)=>r.id===other.id).visibility.count,10);
    const paid=f.calls.analysis+f.calls.visibility+f.calls.discovery.length;
    await f.call('/research/'+op.id+'/authorize',{approved:true,maxBudget:20});const failed=await f.wait(op.id);assert.equal(failed.phase,'partially_complete');assert.ok(failed.tasks.some((t:any)=>t.key==='optimization:'+primary.id&&t.state==='failed'));
    assert.equal(f.calls.analysis+f.calls.visibility+f.calls.discovery.length,paid);
    db.exec('DROP TRIGGER fixture_classification_failure');
    // Export failure stays on its own API route; saved research still loads.
    db.exec('ALTER TABLE research_diagnostics RENAME TO fixture_diagnostics_unavailable');
    await assert.rejects(f.call('/research/'+op.id+'/diagnostics'),/Diagnostic export is unavailable/);
    await f.call('/research/'+op.id);
    db.exec('ALTER TABLE fixture_diagnostics_unavailable RENAME TO research_diagnostics');
    const after=one('SELECT count(*) n FROM research_diagnostics WHERE operation_id=?',op.id)!.n;assert.ok(after>bundle.events.length);
  }finally{delete process.env.PRISM_DIAGNOSTICS_GITHUB_TOKEN;f.close();}
});

test('provider diagnostics persist request duration and successful request ID without live requests',async t=>{
  process.env.OPENAI_API_KEY='fixture-only';
  t.mock.method(globalThis,'fetch',async()=>Response.json({status:'completed',model:'fixture',usage:{input_tokens:2,output_tokens:3},output:[{type:'web_search_call',status:'completed'},{type:'message',content:[{type:'output_text',text:'Public business evidence'}]}]},{headers:{'x-request-id':'req_12345678'}}));
  try{const response=await requestSearch('openai','fixture','Public fixture business research',50);assert.equal(response.requestId,'req_12345678');assert.equal(response.httpStatus,200);}finally{delete process.env.OPENAI_API_KEY;}
});
