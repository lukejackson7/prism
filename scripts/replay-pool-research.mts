// Offline regression: source database is opened read-only; all writes use a backup.
import Database from 'better-sqlite3';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {savedPoolAnswerReview} from './saved-pool-answer-review.js';
const id='b962f50a-09a5-4d74-ad04-f3584c3af5df';
const directory=path.resolve('tmp','pool-autonomous-'+Date.now());await mkdir(directory,{recursive:true});
const source=new Database(process.env.REGRESSION_DATABASE_PATH||'data/aeo.db',{readonly:true});
const ledger=()=>JSON.stringify(source.prepare('SELECT * FROM provider_usage ORDER BY run_id').all());
const reports=()=>JSON.stringify(source.prepare('SELECT * FROM reports ORDER BY id').all());
const paidResponses=JSON.stringify(source.prepare('SELECT * FROM provider_responses ORDER BY id').all());
const saved=source.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.operation.'+id) as string;
assert.ok(saved,'Saved pool operation must exist');const beforeLedger=ledger(),beforeReports=reports();
await source.backup(path.join(directory,'research.db'));
await writeFile(path.join(directory,'original-operation.json'),saved);
process.env.NODE_ENV='test';process.env.DATABASE_PATH=path.join(directory,'research.db');process.env.PORT='3001';
for(const key of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(key))delete process.env[key];
process.env.OPENAI_API_KEY='offline-never-live';
const transport=globalThis.fetch;let externalCalls=0;
globalThis.fetch=async(input,init)=>{if(String(input).startsWith('http://127.0.0.1:'))return transport(input,init);externalCalls++;throw Error('Offline replay forbids external requests');};
const {db}=await import('../server/src/db.js');db.prepare("UPDATE research_jobs SET state='idle'").run();
const {createApp}=await import('../server/src/app.js');
const app=createApp(async()=>{externalCalls++;throw Error('Offline replay forbids crawling');},async()=>{externalCalls++;throw Error('Offline replay forbids discovery');});
const server=app.listen(0,'127.0.0.1');await once(server,'listening');
try{
 const base='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api/research/'+id;
 const response=await fetch(base+'/export');assert.equal(response.status,200);const full=await response.json();
 const snapshot=await (await fetch(base)).json();
 const review=full.businesses.map((b:any)=>({id:b.id,name:b.business_name,qualified:b.confirmed,reasons:b.verification.reasons,
   identity:b.analysis?.identity,services:b.verification.services,coverage:b.verification.explicitCoverage,
   visibility:b.visibility,classifications:b.classifications}));
 await writeFile(path.join(directory,'full-research.json'),JSON.stringify(full,null,2));
 await writeFile(path.join(directory,'business-review.json'),JSON.stringify(review,null,2));
 console.log(JSON.stringify({directory,counts:full.counts,businesses:review.map((b:any)=>({id:b.id,name:b.name,qualified:b.qualified,reasons:b.reasons,count:b.visibility.count,denominator:b.visibility.recommendationDenominator,recommendations:b.visibility.recommendations})),costs:full.costs,completion:full.completion.state},null,2));
 assert.equal(full.businesses.length,10);assert.equal(full.counts.verified,9);assert.equal(full.counts.measured,9);
 assert.equal(full.businesses.find((b:any)=>b.id===134).confirmed,false);
 assert.ok(full.businesses.find((b:any)=>b.id===134).verification.reasons.includes('geographic_evidence_missing'));
 assert.equal(full.businesses.find((b:any)=>b.id===86).verification.identity,'verified');
 assert.equal(full.businesses.find((b:any)=>b.id===2).business_name,'Reliable Pool Care');
 assert.equal(full.businesses.find((b:any)=>b.id===135).business_name,'Austin Pool Times');
 assert.equal(snapshot.searches.successful,10);assert.ok(Math.abs(snapshot.committed-.137114)<1e-10);
 const {classifyAnswer}=await import('../server/src/answerClassification.js');
 const passages=[];
 for(const [responseId,expected] of Object.entries(savedPoolAnswerReview)){
  const response=full.requests.find((r:any)=>r.id===Number(responseId));assert.ok(response);
  for(const b of full.businesses){
   const classification=classifyAnswer(response.answer,[b.business_name,b.analysis?.identity?.value].filter(Boolean),new URL(b.website).hostname.replace(/^www\./,''),full.businesses.filter((p:any)=>p.id!==b.id).map((p:any)=>p.business_name),response.question?.query??'');
   assert.equal(classification.classification,expected[b.id]??'absent',`Manual review: answer ${responseId}, business ${b.id}`);
   assert.equal(classification.reviewRequired,false);
   const measured=b.classifications.find((c:any)=>c.responseId===Number(responseId));
   if(measured)assert.equal(measured.classification,classification.classification);
   passages.push({responseId:Number(responseId),businessId:b.id,name:b.business_name,measured:!!measured,...classification});
  }
 }
 await writeFile(path.join(directory,'passage-review.json'),JSON.stringify(passages,null,2));
 const copiedLedger=JSON.stringify(db.prepare('SELECT * FROM provider_usage ORDER BY run_id').all());assert.equal(copiedLedger,beforeLedger);
 assert.equal(JSON.stringify(db.prepare('SELECT * FROM provider_responses ORDER BY id').all()),paidResponses);
 assert.equal(ledger(),beforeLedger);assert.equal(reports(),beforeReports);
 assert.equal(source.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.operation.'+id),saved);
 assert.equal(externalCalls,0);
 for(const b of full.businesses.filter((b:any)=>b.confirmed))assert.ok(b.classifications.length>=6,'Saved compatible questions are measured for every recovered member');
 await writeFile(path.join(directory,'validation.json'),JSON.stringify({counts:full.counts,costs:full.costs,completion:full.completion,externalCalls,sourceUnchanged:true,ledgerUnchanged:true,reportsUnchanged:true},null,2));
}finally{server.close();server.closeAllConnections();db.close();source.close();globalThis.fetch=transport;}
