// Read-only production backup; all profiling and cache writes stay on the copy.
import Database from 'better-sqlite3';
import {mkdirSync,writeFileSync} from 'node:fs';
import {once} from 'node:events';
import path from 'node:path';
import assert from 'node:assert/strict';
const label=process.argv[2]??'after';assert.match(label,/^[a-zA-Z0-9_-]+$/,'Use a simple profiling label inside tmp.');
const directory=path.resolve('tmp/saved-load-'+label);mkdirSync(directory,{recursive:true});
const restart=process.argv.includes('--restart');
if(!restart){const original=new Database('data/aeo.db',{readonly:true});await original.backup(path.join(directory,'isolated.db'));original.close();}
process.env.NODE_ENV='test';process.env.DATABASE_PATH=path.join(directory,'isolated.db');
for(const key of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(key))delete process.env[key];
const {db}=await import('../server/src/db.js');
db.prepare("UPDATE research_jobs SET state='idle'").run();
if(!restart||process.argv.includes('--cold'))for(const table of ['optimization_plan_cache','research_summary_cache'])if(db.prepare('SELECT 1 FROM sqlite_master WHERE name=?').get(table))db.exec('DELETE FROM '+table);
const transport=globalThis.fetch;let externalRequests=0;
globalThis.fetch=async(url,init)=>String(url).startsWith('http://127.0.0.1:')?transport(url,init):(externalRequests++,Promise.reject(Error('Profiling forbids external work')));
const {createApp}=await import('../server/src/app.js');
const {researchWork}=await import('../server/src/research.js');
const {planWork}=await import('../server/src/optimization.js');
const {visibilityWork}=await import('../server/src/intelligenceStore.js');
const deny=async()=>{externalRequests++;throw Error('Profiling forbids external work');};
const server=createApp(deny as any,deny as any).listen(0,'127.0.0.1');await once(server,'listening');
const base='http://127.0.0.1:'+(server.address() as any).port+'/api';
const id=process.env.PRISM_BENCHMARK_OPERATION??'4c634d03-3125-44b8-8c39-0b9eefcbe690';
const observations:any[]=[];
async function measure(name:string,url:string){
 const started=performance.now(),cpu=process.cpuUsage(),plans=planWork.computations,snapshots=researchWork.snapshots,aggregations=visibilityWork.aggregations,classifications=visibilityWork.classifications;
 let delay=0;const tick=performance.now();const timer=setTimeout(()=>{delay=performance.now()-tick;},25);
 const response=await fetch(base+url),body=await response.text(),data=JSON.parse(body);clearTimeout(timer);
 assert.ok(response.ok,body.slice(0,500));
 observations.push({name,path:url,durationMs:Math.round(performance.now()-started),responseBytes:Buffer.byteLength(body),wireBytes:Number(response.headers.get('content-length')),encoding:response.headers.get('content-encoding')??'identity',visibilityAggregations:visibilityWork.aggregations-aggregations,classifications:visibilityWork.classifications-classifications,planComputations:planWork.computations-plans,snapshots:researchWork.snapshots-snapshots,summaryDiskHits:researchWork.summaryDiskHits,cpuMs:Math.round((process.cpuUsage(cpu).user+process.cpuUsage(cpu).system)/1000),eventLoopTimerDelayMs:Math.round(delay),businesses:data.results?.length});
 console.log(JSON.stringify(observations.at(-1)));
 return data;
}
try{
 await measure('history','/research');
 const summary=await measure('cold summary','/research/'+id+'?view=summary');
 await measure('warm summary','/research/'+id+'?view=summary');
 // On the isolated copy only, simulate a local checkpoint while inputs stay fixed.
 db.prepare('UPDATE research_tasks SET attempts=attempts+1 WHERE operation_id=?').run(id);
 await measure('summary after task checkpoint','/research/'+id+'?view=summary');
 const business=summary.results.find((r:any)=>r.confirmed)?.id??summary.results[0]?.id;
 await measure('selected business','/research/'+id+'?view=summary&businessId='+business);
 await measure('return to results','/research/'+id+'?view=summary');
 assert.equal(externalRequests,0);
 writeFileSync(directory+(restart?'/measurements-restart.json':'/measurements.json'),JSON.stringify({operationId:id,label,externalRequests,originalDatabaseReadOnly:true,observations},null,2));
}finally{server.close();server.closeAllConnections();db.close();globalThis.fetch=transport;}
