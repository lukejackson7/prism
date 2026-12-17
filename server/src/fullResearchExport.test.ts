import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../../scripts/research-fixture.js';
import {one,rows,write} from './intelligenceStore.js';
import {redactResearch} from './fullResearchExport.js';
import {completionStatus} from './researchReporting.js';
import {reconstructResearchExport} from './compactResearchExport.js';
import {gunzipSync} from 'node:zlib';

test('completion reporting distinguishes finished exceptions, budget and provider interruptions',()=>{
  const counts={requested:10,discovered:7,verified:4,measured:4,unresolved:3};
  const op={phase:'partially_complete'};
  assert.equal(completionStatus(op,counts,[{key:'crawl:1',state:'failed',error:'Website unavailable'}],[],false).state,'finished_unresolved');
  assert.equal(completionStatus(op,counts,[],[],true).state,'running');
  assert.equal(completionStatus({...op,error:'Research budget exhausted'},counts,[],[],false).state,'finished_unresolved');
  assert.equal(completionStatus({...op,error:'Research budget exhausted'},counts,[],[],false).requiresIntervention,false);
  assert.equal(completionStatus(op,counts,[{key:'analysis:1',state:'failed',diagnostics:{category:'provider_timeout'}}],[],false).state,'provider_interrupted');
  assert.equal(completionStatus({phase:'complete'},{requested:10,discovered:10,verified:10,measured:10,unresolved:0},[],[],false).state,'succeeded');
});

test('full download retains saved evidence and provenance without paid calls, secrets or unrelated private records',async()=>{
  const transport=globalThis.fetch;
  const f=await fixture();try{
    const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin, Texas',count:10,maxBudget:2,approved:true});
    const op=await f.wait(start.id);
    const id=op.results[0].id,auditId=op.results[0].auditId;
    write('UPDATE prospects SET notes=?,contact_email=? WHERE id=?','UNRELATED_PRIVATE_CLIENT_NOTE','private-crm@example.invalid',id);
    write("INSERT INTO reports(prospect_id,audit_id,snapshot) VALUES(?,?,?)",id,auditId,JSON.stringify({business:'Fixture report',summary:'Generated saved report',delivered:['PRIVATE_DELIVERABLE'],notes:'PRIVATE_REPORT_NOTE',samples:[]}));
    const paid=JSON.stringify(f.calls),ledger=JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id')),saved=one('SELECT value FROM settings WHERE key=?','research.operation.'+op.id)!.value;
    const first=await f.call('/research/'+op.id+'/export'),second=await f.call('/research/'+op.id+'/export');
    assert.equal(first.exportType,'full_research_local');assert.equal(first.counts.verified,10);
    assert.equal(first.parameters.spendingAuthorization.budget,2);assert.ok(first.parameters.spendingAuthorization.at);
    assert.equal(first.requests.filter((r:any)=>r.channel==='Discovery').length,1);
    assert.equal(first.campaigns[0].questions.length,10);assert.equal(first.businesses.length,10);
    const business=first.businesses.find((b:any)=>b.id===id);
    assert.equal(business.classifications.length,10);assert.ok(business.analysis.assessments.length);assert.ok(business.optimizationPlan.initialProject);assert.ok(business.optimizationPlan.monthlyStrategy);
    assert.ok(Array.isArray(business.analysis.evidenceValidation));
    assert.ok(business.classifications.every((c:any)=>c.reasoning?.question===c.query&&c.reasoning?.conclusion===c.classification));
    assert.ok(['Ready to pitch','Research further','Monitoring candidate','Low priority'].includes(business.optimizationPlan.prospectAssessment.decision));
    assert.ok(business.optimizationPlan.prospectAssessment.evidenceCompleteness);
    assert.ok(business.optimizationPlan.prospectAssessment.competitiveDisadvantages);
    assert.ok(business.optimizationPlan.prospectAssessment.commercialRelevance);
    assert.ok(business.optimizationPlan.prospectAssessment.explanation);
    assert.ok(business.optimizationPlan.opportunities.every((o:any)=>o.measurement&&o.strategyType&&o.experimentalAeoStrategy));
    assert.equal(business.reports[0].snapshot.summary,'Generated saved report');
    assert.ok(first.sources.find((s:any)=>s.id===auditId).pages[0].text.includes('public@example.com'));
    assert.ok(first.requests.every((r:any)=>r.sourceId==='response:'+r.id));
    assert.ok(business.optimizationPlan.opportunities.every((o:any)=>o.findingId));
    assert.deepEqual(first.sources.map((s:any)=>s.sourceId),second.sources.map((s:any)=>s.sourceId));
    const compact=await f.call('/research/'+op.id+'/export?format=compact');
    const reconstructed=reconstructResearchExport(compact);delete reconstructed.exportedAt;delete reconstructed.diagnostics;
    // Each download records fresh cache diagnostics. The saved research payload
    // remains identical; exact reconstruction including diagnostics is tested
    // against a single captured full export in pestReplay.test.ts.
    const comparable=structuredClone(first);delete comparable.exportedAt;delete comparable.diagnostics;assert.deepEqual(reconstructed,comparable);
    const archive=await transport(f.root+'/api/research/'+op.id+'/export?compression=gzip');
    assert.equal(archive.headers.get('content-type'),'application/gzip');
    const uncompressed=JSON.parse(gunzipSync(Buffer.from(await archive.arrayBuffer())).toString());delete uncompressed.exportedAt;delete uncompressed.diagnostics;assert.deepEqual(uncompressed,comparable);
    assert.doesNotMatch(JSON.stringify(first),/UNRELATED_PRIVATE|private-crm|PRIVATE_DELIVERABLE|PRIVATE_REPORT_NOTE|fixture-never-live/);
    assert.equal(JSON.stringify(f.calls),paid);assert.equal(JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id')),ledger);assert.equal(one('SELECT value FROM settings WHERE key=?','research.operation.'+op.id)!.value,saved);
    const diagnostic=await f.call('/research/'+op.id+'/diagnostics');assert.doesNotMatch(JSON.stringify(diagnostic),/public@example.com|Roof repair|Fixture batch/);
    // Empty supplemental searches recover automatically within the original
    // bounded authorization; no routine confirmation or budget increase.
    f.setPartial();f.emptyDiscoveryRound(1);
    const partial=await f.call('/research',{kind:'find',industry:'Roofing contractor',location:'Austin, Texas',count:10,maxBudget:2,approved:true});
    const recovered=await f.wait(partial.id);assert.equal(recovered.discoveryRound,3);assert.equal(recovered.results.length,3);assert.equal(new Set(recovered.results.map((r:any)=>r.id)).size,3);assert.equal(recovered.discoveryRecovery.roundsRemaining,0);assert.equal(recovered.discoveryRecovery.canRecover,false);assert.ok(recovered.committed<=2);
  }finally{f.close();}
});

test('credential redaction preserves public evidence and removes credentials in nested records and URLs',()=>{
  process.env.FIXTURE_SECRET='arbitrary-secret-value';
  try{const value=redactResearch({evidence:'Public business contact office@example.com; arbitrary-secret-value sk-123456789abcdef Bearer abc.def Basic dXNlcjpwYXNz "api_key": "quoted-secret"',password:'secret',nested:{api_key:'secret',token:'hidden-token',url:'https://user:password@example.com/page?token=abc&service=roof'},publicUrl:'https://example.com'});
    const encoded=JSON.stringify(value);assert.doesNotMatch(encoded,/arbitrary-secret-value|sk-123|abc.def|user:|password|hidden-token|quoted-secret|dXNlcjpwYXNz/);assert.match(encoded,/office@example.com/);assert.match(encoded,/service=roof/);assert.equal(value.publicUrl,'https://example.com');
  }finally{delete process.env.FIXTURE_SECRET;}
});
