// Offline only: snapshot the authorized operation on a backup, never modify the live ledger.
import Database from 'better-sqlite3';
import {mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
const id='4b8b0877-68fb-41be-acf7-f4b256b6c931',directory='output/plumbing-precision';
mkdirSync(directory,{recursive:true});
const source=new Database('data/aeo.db',{readonly:true});
const tables=['provider_usage','provider_responses','reports','intelligence_providers','research_request_budgets'];
const fingerprint=(d:any)=>createHash('sha256').update(JSON.stringify(tables.map(t=>d.prepare('SELECT * FROM '+t+' ORDER BY rowid').all()))).digest('hex');
const original=fingerprint(source),backup=directory+'/replay-'+Date.now()+'.db';await source.backup(backup);
process.env.NODE_ENV='test';process.env.DATABASE_PATH=backup;
let externalCalls=0;const transport=globalThis.fetch;
globalThis.fetch=async(input,init)=>{if(String(input).startsWith('http://127.0.0.1:'))return transport(input,init);externalCalls++;throw Error('Offline replay forbids external research');};
const {db}=await import('../server/src/db.js');
db.prepare("UPDATE research_jobs SET state='idle'").run();
const {createApp}=await import('../server/src/app.js');
const server=createApp(async()=>{externalCalls++;throw Error('Offline crawl blocked');},async()=>{externalCalls++;throw Error('Offline discovery blocked');}).listen(0,'127.0.0.1');await once(server,'listening');
try{
 const base='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api';
 const full=await (await fetch(base+'/research/'+id+'/export')).json();
 assert.equal(full.counts.verified,10);
 const report=source.prepare('SELECT * FROM reports WHERE id=34').get() as any;
 const fixture={operationId:id,full,report,records:full.businesses.filter((b:any)=>b.confirmed).map((b:any)=>{
  const audit=source.prepare('SELECT * FROM audits WHERE id=?').get(b.auditId) as any;
  const raw=JSON.parse(audit.findings);
  const sidecar=source.prepare('SELECT value FROM settings WHERE key=?').pluck().get('ecosystem.operationEvidence.'+id+'.'+b.id)??source.prepare('SELECT value FROM settings WHERE key=?').pluck().get('ecosystem.evidence.'+raw.url);
  const plan=source.prepare('SELECT value FROM settings WHERE key=?').pluck().get('research.plan.'+id+'.'+b.id);
  return {id:b.id,name:b.business_name,auditId:b.auditId,raw,visibility:b.visibility,sidecar:sidecar?JSON.parse(sidecar as string):undefined,savedPlan:plan?JSON.parse(plan as string):undefined};
 })};
 const target=directory+(process.argv.includes('--baseline')?'/before.json':'/current.json');
 if(process.argv.includes('--baseline'))assert.equal(existsSync(target),false,'Never overwrite the baseline');
 writeFileSync(target,JSON.stringify(fixture,null,2));
 assert.equal(fingerprint(source),original);assert.equal(fingerprint(db),original);assert.equal(externalCalls,0);
 console.log(JSON.stringify({target,externalCalls,protectedDataUnchanged:true,businesses:fixture.records.map((r:any)=>({id:r.id,name:r.name,pages:r.raw.pages?.length,projects:full.businesses.find((b:any)=>b.id===r.id)?.optimizationPlan?.initialProject?.deliverables.length}))},null,2));
}finally{server.close();server.closeAllConnections();db.close();source.close();globalThis.fetch=transport;}
