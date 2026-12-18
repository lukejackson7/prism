import {gzipSync} from 'node:zlib';import Database from 'better-sqlite3';import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
process.env.NODE_ENV='test';process.env.DATABASE_PATH='tmp/competitor-replay/research.db';let requests=0;globalThis.fetch=async()=>{requests++;throw Error('Saved replay forbids network');};
fs.mkdirSync('tmp/competitor-replay',{recursive:true});const source=new Database('data/aeo.db',{readonly:true});await source.backup('tmp/competitor-replay/research.db');const original=source.prepare('SELECT * FROM reports WHERE id=22').get() as any;
const {initIntelligence,visibilityFor}=await import('../server/src/intelligenceStore.js');initIntelligence(false);
const {initCommercial,assessment}=await import('../server/src/commercial.js');initCommercial();
const {db}=await import('../server/src/db.js');const {reportHtml,renderPdf}=await import('../server/src/commercialReport.js');
const {verifiedComparisons}=await import('../server/src/clientEvidence.js');
const evidenceHash=(database:any,table:string)=>createHash('sha256').update(JSON.stringify(database.prepare('SELECT * FROM '+table+' ORDER BY rowid').all())).digest('hex');
const replayVisibility=visibilityFor(original.prospect_id,52);
fs.writeFileSync('server/src/fixtures/competitor-comparison.json.gz',gzipSync(JSON.stringify({target:replayVisibility.observations,peers:replayVisibility.competitors})));
const {doc,uncertainReviewRequired}=assessment(original.prospect_id,original.audit_id,52);doc.format='executive';doc.derivedFromReportId=22;doc.uncertainReviewRequired=uncertainReviewRequired;
fs.mkdirSync('output/competitor-replay',{recursive:true});
fs.writeFileSync('output/competitor-replay/assessment-22-draft.json',JSON.stringify(doc,null,2));
fs.writeFileSync('output/competitor-replay/assessment-22-draft.html',reportHtml(doc));
fs.mkdirSync('output/pdf',{recursive:true});
fs.writeFileSync('output/pdf/longhorn-competitor-comparison-draft.pdf',await renderPdf(doc,{draft:true}));
const before=JSON.parse(original.snapshot),result={sourceReportId:22,sourceSnapshotHash:createHash('sha256').update(original.snapshot).digest('hex'),before:{count:before.count,visibility:before.visibility,displayedCompetitors:before.competitorMetrics.length},after:{count:doc.count,visibility:doc.visibility,comparison:doc.comparisonSample,insights:verifiedComparisons(doc).map(c=>({name:c.name,key:c.key,problem:c.problem,work:c.work,lesson:c.lesson})),diagnostics:doc.competitorDiagnostics},networkRequests:requests,preservedEvidence:Object.fromEntries(['audits','provider_responses','provider_usage'].map(t=>[t,evidenceHash(source,t)===evidenceHash(db,t)]))};
assert.ok(Object.values(result.preservedEvidence).every(Boolean));assert.equal(requests,0);assert.equal((source.prepare('SELECT snapshot FROM reports WHERE id=22').get() as any).snapshot,original.snapshot);
if(process.argv.includes('--save-draft')){
  const live=new Database('data/aeo.db');
  const newReportId=live.transaction(()=>{
    assert.equal((live.prepare('SELECT snapshot FROM reports WHERE id=22').get() as any).snapshot,original.snapshot);
    return Number(live.prepare("INSERT INTO reports(prospect_id,audit_id,status,snapshot) VALUES(?,?,'Draft',?)").run(original.prospect_id,original.audit_id,JSON.stringify(doc)).lastInsertRowid);
  })();
  (result as any).newDraftReportId=newReportId;live.close();console.log('New draft report: '+newReportId);
}
fs.writeFileSync('output/competitor-replay/results.json',JSON.stringify(result,null,2));console.log(JSON.stringify({before:result.before,comparison:result.after.comparison,insights:result.after.insights,networkRequests:requests},null,2));db.close();source.close();
