process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';
import {readFileSync,writeFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';
const {createApp}=await import('../server/src/app.js');createApp(async()=>{throw Error('No network');},async()=>{throw Error('No network');});
const {db}=await import('../server/src/db.js');const {optimizationPlan,planWork}=await import('../server/src/optimization.js');
const full=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/plumbing-full-research.json.gz')).toString());
for(const s of full.sources)db.prepare('INSERT INTO audits(id,url,status,findings,finished_at) VALUES(?,?,?,?,?)').run(s.id,s.url,s.status,JSON.stringify({...s.findings,pages:s.pages}),s.finished_at);
const timings=[];for(const b of full.businesses){const s=full.sources.find((s:any)=>s.id===b.auditId);const raw={...s.findings,pages:s.pages};const start=performance.now();optimizationPlan(raw,b.visibility);const coldMs=performance.now()-start;const warmStart=performance.now();optimizationPlan(raw,b.visibility);const warmMs=performance.now()-warmStart;timings.push({name:b.business_name,coldMs,warmMs});console.log(b.business_name,coldMs,warmMs);}
writeFileSync('tmp/plumbing/assessment-profile.json',JSON.stringify({planWork,timings},null,2));db.close();
