// Replay the saved plumbing checkpoint on a SQLite backup; --apply refreshes
// the already recovered saved operation without dispatching any external work.
import Database from 'better-sqlite3';
import {mkdirSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import path from 'node:path';
import type {AddressInfo} from 'node:net';
const id='f552fa91-c5b1-4163-aaf9-03e5f8af136c',apply=process.argv.includes('--apply');
const directory=path.resolve('tmp/plumbing');mkdirSync(directory,{recursive:true});
const source=new Database('data/aeo.db',{readonly:true});
assert.ok(!source.prepare("SELECT 1 FROM research_jobs WHERE operation_id=? AND state IN ('queued','running')").get(id),'Wait for saved operation to be idle');
const backup=path.join(directory,'before-'+Date.now()+'.db');await source.backup(backup);
process.env.DATABASE_PATH=apply?path.resolve('data/aeo.db'):backup;process.env.NODE_ENV='test';
for(const k of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(k))delete process.env[k];
const transport=globalThis.fetch;let externalCalls=0;
globalThis.fetch=async(url,init)=>{if(String(url).startsWith('http://127.0.0.1:'))return transport(url,init);externalCalls++;throw Error('Offline replay forbids external requests');};
const {db}=await import('../server/src/db.js');
const protectedData=()=>JSON.stringify({usage:db.prepare('SELECT * FROM provider_usage ORDER BY run_id').all(),responses:db.prepare("SELECT * FROM provider_responses WHERE id<>262 ORDER BY id").all(),runIds:db.prepare('SELECT id FROM market_runs ORDER BY id').all()});
const before=protectedData();const op=JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.operation.'+id) as string);
const authorization=JSON.stringify(op.authorization);const uncertain=JSON.stringify(db.prepare('SELECT * FROM provider_usage WHERE run_id=262').get());
if(!apply){
 // Restore the observed stall, without modifying any saved successful request.
 op.phase='measuring';for(const item of op.items)if([20,68,154,21].includes(item.id))item.confirmed=false;
 db.prepare('UPDATE settings SET value=? WHERE key=?').run(JSON.stringify(op),'research.operation.'+id);
 db.prepare("UPDATE provider_responses SET status='pending',error=NULL WHERE id=262").run();
 db.prepare("UPDATE research_jobs SET state='running',owner='stalled-checkpoint' WHERE operation_id=?").run(id);
}
const {createApp}=await import('../server/src/app.js');
const {recoverSavedOperation}=await import('../server/src/recovery.js');
const {planWork}=await import('../server/src/optimization.js');
const {researchWork}=await import('../server/src/research.js');
const noNetwork=async()=>{externalCalls++;throw Error('Offline replay forbids crawling or discovery');};
const server=createApp(noNetwork as any,noNetwork as any).listen(0,'127.0.0.1');await once(server,'listening');
try{
 if(apply)db.transaction(()=>recoverSavedOperation(op))();
 const base='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api/research/'+id;
 for(let n=0;n<300;n++){const job=db.prepare('SELECT state FROM research_jobs WHERE operation_id=?').pluck().get(id);if(job==='idle')break;await new Promise(r=>setTimeout(r,100));}
 assert.equal(db.prepare('SELECT state FROM research_jobs WHERE operation_id=?').pluck().get(id),'idle');
 const started=performance.now();const first=await (await fetch(base)).json();const coldMs=performance.now()-started;
 const computations=planWork.computations,snapshots=researchWork.snapshots;const warmStart=performance.now();
 for(let n=0;n<5;n++)assert.equal((await (await fetch(base)).json()).counts.verified,13);
 const warmMs=(performance.now()-warmStart)/5;
 assert.equal(planWork.computations,computations);assert.equal(researchWork.snapshots,snapshots);
 const full=await (await fetch(base+'/export')).json();
 assert.equal(full.counts.verified,13);assert.equal(full.counts.measured,13);assert.equal(full.completion.state,'reduced_coverage');
 assert.equal(full.completion.measurementCoverage.successful,9);assert.equal(full.completion.measurementCoverage.planned,10);
 for(const name of ['LALO','A&T','Westmoreland','We Plumb'])assert.equal(full.businesses.find((b:any)=>b.business_name.includes(name))?.confirmed,true,name);
 for(const b of full.businesses.filter((b:any)=>b.confirmed))assert.ok(full.tasks.some((t:any)=>t.key==='optimization:'+b.id&&t.state==='complete'));
 assert.equal(protectedData(),before,'No successful response, reservation, charge or request count may change');
 assert.equal(JSON.stringify(db.prepare('SELECT * FROM provider_usage WHERE run_id=262').get()),uncertain);
 const saved=JSON.parse(db.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.operation.'+id) as string);assert.equal(JSON.stringify(saved.authorization),authorization);
 assert.equal(externalCalls,0);
 const result={id,apply,backup,checkpoint:apply?'saved operation':'restored measuring/pending #262 checkpoint on isolated backup',counts:full.counts,completion:full.completion.state,coverage:full.completion.measurementCoverage,coldMs,warmMeanMs:warmMs,planWork,snapshotWork:researchWork,successfulPaidRequestsUnchanged:true,ledgerUnchanged:true,authorizationUnchanged:true,externalCalls,request262:full.requests.find((r:any)=>r.id===262)};
 writeFileSync(path.join(directory,apply?'applied.json':'replay.json'),JSON.stringify(result,null,2));writeFileSync(path.join(directory,apply?'recovered-full-research.json':'replayed-full-research.json'),JSON.stringify(full,null,2));console.log(JSON.stringify(result,null,2));
}finally{server.close();server.closeAllConnections();db.close();source.close();globalThis.fetch=transport;}
