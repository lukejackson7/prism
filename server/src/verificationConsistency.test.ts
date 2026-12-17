import test from 'node:test';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';
const {fixture}=await import('../../scripts/research-fixture.js');
const {one,write,visibilityFor}=await import('./intelligenceStore.js');
const {db}=await import('./db.js');
const {diagnosticBundle,diagnosticSummary}=await import('./diagnosticExport.js');
const {evidenceFingerprint}=await import('./verification.js');
import {visibilitySummary,verificationLabel,businessSummary} from '../../src/businessSummary.js';

test('stale confirmed states reconcile across cohorts, metrics, optimization, reports and exports without repeating successful paid requests',async()=>{
  const localFetch=globalThis.fetch;const f=await fixture();try{
    const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:20,approved:true});
    const complete=await f.wait(start.id),campaign=complete.groups[0].campaignId;
    const stale=complete.results.slice(0,2),other=complete.results[2];
    const response=other.visibility.observations[0].id;
    const historical=await f.call('/reports',{prospectId:stale[0].id,auditId:stale[0].auditId,campaignId:campaign});
    const historicalSnapshot=one('SELECT snapshot FROM reports WHERE id=?',historical.id)!.snapshot;
    write('UPDATE provider_responses SET answer=? WHERE id=?',stale.map((r:any)=>'We recommend '+r.business_name+' for roof repair.').join('\n'),response);
    const paid=JSON.stringify(f.calls),responses=JSON.stringify(db.prepare('SELECT * FROM provider_responses ORDER BY id').all()),ledger=JSON.stringify(db.prepare('SELECT * FROM provider_usage ORDER BY run_id').all());
    for(const [index,r] of stale.entries()){
      const raw=JSON.parse(one('SELECT findings FROM audits WHERE id=?',r.auditId)!.findings);
      const replace=(value:string)=>value.replaceAll('Serving Austin, Texas homeowners.',index?'Serving Portland, Oregon homeowners.':'Office: Austin, Texas.');
      raw.pages=JSON.parse(replace(JSON.stringify(raw.pages)));
      raw.analysisSource=JSON.parse(replace(JSON.stringify(raw.analysisSource)));
      raw.analysisSource.areas=index?[{...raw.analysisSource.areas[0],value:'Portland, Oregon'}]:[];
      // Retain the old confirmed bit and positive saved verification to reproduce the defect.
      assert.equal(raw.verification.commercialEligible,true);
      write('UPDATE audits SET findings=? WHERE id=?',JSON.stringify(raw),r.auditId);
      const saved=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.'+start.id)!.value);
      saved.items.find((i:any)=>i.id===r.id).verificationEvidence=evidenceFingerprint(raw);
      write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(saved),'research.operation.'+start.id);
    }
    // Direct visibility/report consumers must gate stale membership even before a research GET.
    assert.equal(visibilityFor(stale[0].id,campaign).count,0);
    assert.ok(visibilityFor(other.id,campaign).competitors.every(p=>!stale.some((r:any)=>r.id===p.id)));
    const before=diagnosticBundle(start.id);
    assert.equal(before.businesses.filter(b=>b.inconsistentEligibility).length,2);
    assert.ok(before.businesses.find(b=>b.businessId===stale[0].id)!.reasons.includes('geographic_evidence_missing'));
    assert.ok(before.businesses.find(b=>b.businessId===stale[1].id)!.reasons.includes('geographic_match_failed'));
    const updated=await f.call('/research/'+start.id);
    assert.equal((await f.call('/reports/'+historical.id)).verificationReviewRequired,true);
    const preview=await localFetch(f.root+'/api/reports/'+historical.id+'/preview');assert.equal(preview.status,200);assert.match(await preview.text(),/AI Search Visibility Assessment/i);
    await assert.rejects(f.call('/reports/'+historical.id+'/pdf'),/verification changed/);
    assert.equal(one('SELECT snapshot FROM reports WHERE id=?',historical.id)!.snapshot,historicalSnapshot,'Historical report evidence is preserved');
    assert.equal(updated.results.filter((r:any)=>r.confirmed).length,8);
    for(const r of stale){
      const value=updated.results.find((v:any)=>v.id===r.id);
      assert.equal(value.verification.commercialEligible,false);assert.equal(value.confirmed,false);
      assert.equal(value.visibility.count,0);assert.equal(value.visibility.recommendationRate,null);
      assert.ok(value.exploratory.observations.length>0);assert.equal(value.exploratory.recommendationRate,null);
      assert.ok(value.optimizationPlan.opportunities.every((o:any)=>o.visibilityEvidence===null));
      assert.equal(verificationLabel(value),'Service coverage unclear');assert.equal(visibilitySummary(value).label,'Not measured');
      assert.match(businessSummary(value).discovered,/Service coverage unclear/);
      const report=await f.call('/reports',{prospectId:r.id,auditId:r.auditId,campaignId:campaign});
      const doc=(await f.call('/reports/'+report.id)).snapshot;
      assert.equal(doc.count,0);assert.equal(doc.verification.commercialEligible,false);assert.equal(doc.samples.length,0);
      assert.match(doc.limitations.join(' '),/exploratory/);
    }
    const persisted=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.'+start.id)!.value);
    assert.equal(persisted.items.filter((i:any)=>i.confirmed).length,8);assert.equal(persisted.groups[0].prospectIds.length,8);
    const bundle=diagnosticBundle(start.id),summary=diagnosticSummary(bundle);
    assert.equal(bundle.totals.searchesCompleted,10);assert.equal(bundle.totals.verified,8);assert.equal(bundle.totals.exploratory,2);
    assert.equal(bundle.application.executions.length,1);assert.ok(bundle.application.creation.version);
    assert.match(summary,/total duration:/);assert.match(summary,/recommended 0\/0/);assert.match(summary,/WARNING: inconsistent/);assert.match(summary,/Slowest recorded stages/);
    for(let n=0;n<3;n++)await f.call('/research/'+start.id);
    assert.equal(JSON.stringify(f.calls),paid);
    assert.equal(JSON.stringify(db.prepare('SELECT * FROM provider_responses ORDER BY id').all()),responses);
    assert.equal(JSON.stringify(db.prepare('SELECT * FROM provider_usage ORDER BY run_id').all()),ledger);
    // Isolate saved-evidence reconciliation after bounded discovery is exhausted.
    persisted.discoveryStopped=true;
    write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(persisted),'research.operation.'+start.id);
    await f.call('/research/'+start.id+'/authorize',{approved:true,maxBudget:20});await f.wait(start.id);
    assert.equal(JSON.stringify(f.calls),paid,'Recovery reuses all successful provider requests');
    assert.equal(diagnosticBundle(start.id).application.executions.length,2);
  }finally{f.close();}
});

test('commercial table labels keep uncertainty and missing measurement separate',()=>{
  assert.equal(visibilitySummary({visibility:{count:10,recommendations:1,recommendationDenominator:9,reviewCount:1}}).label,'Recommended 1 of 9');
  assert.equal(visibilitySummary({visibility:{count:10,recommendations:0,recommendationDenominator:10}}).label,'Not recommended in 10 searches');
  assert.match(visibilitySummary({visibility:{count:10,recommendationDenominator:0,reviewCount:10}}).detail,/need classification review/);
});
