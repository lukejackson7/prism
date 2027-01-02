// Read-only capture of the requested evidence. Never refreshes research or reports.
import Database from 'better-sqlite3';
import {writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const d=new Database('data/aeo.db',{readonly:true});
const setting=(key:string)=>JSON.parse(d.prepare('SELECT value FROM settings WHERE key=?').pluck().get(key) as string||'null');
const operation=setting('research.operation.4f4ebf2c-0adf-4fd0-83cb-a1bc4a4ace85');
const businesses=operation.items.map((i:any)=>{
 const p:any=d.prepare('SELECT id,business_name,website FROM prospects WHERE id=?').get(i.id);
 const a:any=d.prepare('SELECT findings,finished_at FROM audits WHERE id=?').get(i.auditId);
 return {...i,...p,raw:JSON.parse(a?.findings||'{}'),observedAt:a?.finished_at,
  ecosystem:setting('ecosystem.operationEvidence.'+operation.id+'.'+i.id),
  plan:setting('research.plan.'+operation.id+'.'+i.id)};
});
const reports=d.prepare('SELECT id,audit_id,revision,snapshot FROM reports WHERE id IN (44,45)').all().map((r:any)=>({...r,snapshot:JSON.parse(r.snapshot)}));
const costs=d.prepare('SELECT r.id,r.channel,r.configuration,s.status,s.error,s.answer,u.reserved,u.estimated,u.reported FROM market_runs r JOIN research_request_budgets b ON b.run_id=r.id JOIN provider_responses s ON s.id=r.id JOIN provider_usage u ON u.run_id=r.id WHERE b.operation_id=?').all(operation.id);
const result={operation,businesses,reports,costs,capturedAt:new Date().toISOString(),provenance:'Read-only local database capture; original reports, audits, responses and ledger unchanged'};
writeFileSync('server/src/fixtures/dallas-strategy-evidence.json.gz',gzipSync(JSON.stringify(result)));
console.log(JSON.stringify({businesses:businesses.map((b:any)=>({id:b.id,name:b.business_name,confirmed:b.confirmed,pages:b.raw.pages?.length,sources:b.ecosystem?.sources?.length,findings:b.ecosystem?.findings?.length,plan:!!b.plan})),reports:reports.map((r:any)=>({id:r.id,business:r.snapshot.business})),requests:costs.length,committed:costs.reduce((s:number,r:any)=>s+(r.reported??r.reserved??0),0)},null,2));
d.close();
