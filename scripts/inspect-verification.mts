// Offline only: no environment keys, HTTP calls, research jobs, or provider accounting writes.
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';
const {reevaluateSaved,supplementMarketEvidence,assessVerification,mergeVerificationEvidence}=await import('../server/src/verification.js');
const id=process.argv.find(v=>/^[a-f0-9-]{36}$/.test(v))??'901e2100-5274-404c-94e5-1e3264a9dd6c';
const apply=process.argv.includes('--apply');
const file=path.resolve('data/aeo.db');const db=new Database(file,{readonly:!apply});
const get=(sql:string,...args:any[])=>db.prepare(sql).get(...args) as any;
const op=JSON.parse(get('SELECT value FROM settings WHERE key=?','research.operation.'+id).value);
if(get("SELECT 1 FROM research_jobs WHERE operation_id=? AND state IN ('running','queued')",id))throw Error('Wait for the research worker to finish before offline inspection.');
const ledgerBefore=JSON.stringify(db.prepare('SELECT * FROM provider_usage ORDER BY run_id').all());const operationBefore=get('SELECT value FROM settings WHERE key=?','research.operation.'+id).value;const plansBefore=JSON.stringify(db.prepare("SELECT key,value FROM settings WHERE key LIKE ? ORDER BY key").all('research.plan.'+id+'.%'));
const before:any[]=[],details:any[]=[],changes:any[]=[];
for(const item of op.items){
 const prospect=get('SELECT * FROM prospects WHERE id=?',item.id),audit=get('SELECT * FROM audits WHERE id=?',item.auditId);let raw=JSON.parse(audit?.findings??'{}');
 const original=raw.analysis;before.push({id:item.id,auditId:item.auditId,findings:audit?.findings});
 const task=get('SELECT run_id FROM research_tasks WHERE operation_id=? AND task_key=?',id,'analysis:'+item.id);
 const run=task?.run_id??op.analysisRuns?.find((run:number)=>get('SELECT configuration FROM market_runs WHERE id=?',run)?.configuration===raw.analysisFingerprint);
 if(run&&!raw.analysisSource){try{const {parseAnalysis}=await import('../server/src/aiResponse.js');raw.analysisSource=parseAnalysis(get('SELECT answer FROM provider_responses WHERE id=?',run).answer);}catch{}}
 const targeted=get('SELECT run_id FROM research_tasks WHERE operation_id=? AND task_key=?',id,'targeted:'+item.id);const target=targeted?.run_id?get("SELECT findings FROM audits WHERE id=? AND status='complete'",targeted.run_id):undefined;if(target)raw=mergeVerificationEvidence(raw,JSON.parse(target.findings)).raw;
 const updated=supplementMarketEvidence(reevaluateSaved(raw),op.industry,op.location),verification=assessVerification(updated,prospect,op.industry,op.location);updated.verification=verification;
 details.push({id:item.id,name:prospect.business_name,auditId:item.auditId,previous:{eligible:original?.eligible??false,identity:!!original?.identity,services:original?.services?.length??0,areas:original?.areas?.length??0,conflicts:original?.conflicts?.length??0,warnings:original?.warnings??[]},corrected:verification});
 if(updated.analysis)changes.push({auditId:item.auditId,raw:updated});
}
fs.mkdirSync('tmp/verification',{recursive:true});const target='tmp/verification/'+id;
fs.writeFileSync(target+'.json',JSON.stringify({id,industry:op.industry,location:op.location,details},null,2));
if(apply){const backup=target+'.before.json';if(fs.existsSync(backup))throw Error('Recovery backup already exists. Inspect it before applying again.');fs.writeFileSync(backup,JSON.stringify(before));db.transaction(()=>{for(const c of changes)db.prepare('UPDATE audits SET findings=? WHERE id=?').run(JSON.stringify(c.raw),c.auditId);})();}
if(ledgerBefore!==JSON.stringify(db.prepare('SELECT * FROM provider_usage ORDER BY run_id').all())||operationBefore!==get('SELECT value FROM settings WHERE key=?','research.operation.'+id).value||plansBefore!==JSON.stringify(db.prepare('SELECT key,value FROM settings WHERE key LIKE ? ORDER BY key').all('research.plan.'+id+'.%')))throw Error('Recovery changed protected accounting or research history.');
console.log(JSON.stringify({applied:apply,report:target+'.json',businesses:details.map(d=>({id:d.id,name:d.name,before:d.previous,commercial:d.corrected.commercialEligible,exploratory:d.corrected.exploratoryEligible,reasons:d.corrected.reasons}))},null,2));db.close();
