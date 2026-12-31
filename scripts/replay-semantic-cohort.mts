// Captures immutable original evidence, then replays only the authorized ecosystem
// pass. No discovery, measurement, owner attestation, account edit or publication.
import Database from 'better-sqlite3';
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const id='4c634d03-3125-44b8-8c39-0b9eefcbe690';
const dir='output/semantic-cohort';mkdirSync(dir,{recursive:true});
const database=new Database('data/aeo.db',{readonly:true});
const read=(key:string)=>{const row=database.prepare('SELECT value FROM settings WHERE key=?').get(key) as any;return row?JSON.parse(row.value):null;};
const op=read('research.operation.'+id);
const cohort=op.items.filter((i:any)=>i.confirmed);
assert.equal(cohort.length,10);
const baseline=cohort.map((i:any)=>({item:i,prospect:database.prepare('SELECT id,business_name,website FROM prospects WHERE id=?').get(i.id),
 audit:database.prepare('SELECT id,findings,finished_at FROM audits WHERE id=?').get(i.auditId),
 evidence:read('ecosystem.operationEvidence.'+id+'.'+i.id),plan:read('research.plan.'+id+'.'+i.id)}));
const report=database.prepare('SELECT * FROM reports WHERE id=38').get();
const capture=JSON.stringify({operation:op,cohort:baseline,report});
if(!existsSync(dir+'/baseline.json.gz')){writeFileSync(dir+'/baseline.json.gz',gzipSync(capture));writeFileSync(dir+'/baseline.sha256',createHash('sha256').update(capture).digest('hex'));}
const api=process.env.PRISM_API_URL??'http://127.0.0.1:3001/api';
async function request(path:string,body?:any){const res=await fetch(api+path,{...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});const value=await res.json();assert.ok(res.ok,JSON.stringify(value));return value;}
if(process.argv.includes('--live')){
 assert.ok(!database.prepare("SELECT 1 FROM research_jobs WHERE state IN ('queued','running')").get(),'Wait for current research to finish.');
 const selection={businessIds:cohort.map((i:any)=>i.id),provider:'openai'};
 const quote=await request('/research/'+id+'/ecosystem-estimate',selection);
 assert.ok(quote.allowed,JSON.stringify({estimate:quote.estimate,remaining:quote.remainingBudget}));
 assert.ok(quote.quotes.every((q:any)=>q.requests.every((r:any)=>r.prompt.includes('Reason about this individual business'))),'Server must run current semantic code');
 writeFileSync(dir+'/quote.json',JSON.stringify(quote,null,2));
 console.log(JSON.stringify({action:'authorized ecosystem replay',requests:quote.additionalPaidRequests,estimate:quote.estimate,remainingBudget:quote.remainingBudget}));
 await request('/research/'+id+'/ecosystem-authorize',{...selection,approved:true,token:quote.token});
 console.log('Queued existing research operation; use --results after the worker finishes.');
}
if(process.argv.includes('--results')){
 const results=await request('/research/'+id+'/ecosystem-results');
 writeFileSync(dir+'/results.json',JSON.stringify(results,null,2));
 const before=JSON.parse((await import('node:zlib')).gunzipSync(readFileSync(dir+'/baseline.json.gz')).toString());
 const summary=results.businesses.filter((b:any)=>cohort.some((i:any)=>i.id===b.businessId)).map((b:any)=>{
  const old=before.cohort.find((c:any)=>c.item.id===b.businessId),e=b.evidence,p=b.current;
  const selected=p.initialProject?.oneDayScope?.recommended??[];
  return {id:b.businessId,name:old.prospect.business_name,
   before:{leads:old.plan.holisticStrategy?.researchAgenda?.researchLeads??[],selected:old.plan.initialProject?.oneDayScope?.recommended??[],inspected:(old.evidence?.sources??[]).filter((s:any)=>s.status==='inspected').length},
   after:{leads:e.researchLeads??[],coverage:e.dispatchCoverage,
    executedQueries:(database.prepare("SELECT r.id,s.native_response FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN research_request_budgets b ON b.run_id=r.id WHERE b.operation_id=? AND r.channel='Ecosystem' AND json_extract(r.configuration,'$.businessId')=? AND r.id>1061").all(id,b.businessId) as any[]).flatMap(r=>{try{return JSON.parse(r.native_response).output?.filter((o:any)=>o.type==='web_search_call'&&o.action?.type==='search').flatMap((o:any)=>(o.action.queries??[o.action.query]).filter(Boolean).map((query:string)=>({runId:r.id,query})))??[];}catch{return [];}}),inspected:e.sources.filter((s:any)=>s.status==='inspected').length,matched:e.sources.filter((s:any)=>s.identity==='matched').length,
    externalSourceReviews:p.externalSourceReviews?.filter((s:any)=>s.inspectionStatus==='inspected').length??0,selected,offsitePreparation:(p.businessOpportunities??[]).filter((o:any)=>o.offsitePreparation),findings:e.findings??[]}};
 });
 for(const b of before.cohort){assert.equal((database.prepare('SELECT findings FROM audits WHERE id=?').get((b.audit as any).id) as any).findings,(b.audit as any).findings,'Original website evidence is immutable');}
 assert.equal((database.prepare('SELECT snapshot FROM reports WHERE id=38').get() as any).snapshot,before.report.snapshot,'Historical assessment is preserved');
 const committed=database.prepare('SELECT sum(coalesce(u.reported,u.reserved)) total FROM provider_usage u JOIN research_request_budgets b ON b.run_id=u.run_id WHERE b.operation_id=?').get(id) as any;
 assert.ok(committed.total<=op.maxBudget);
 writeFileSync(dir+'/summary.json',JSON.stringify({id,committed:committed.total,budget:op.maxBudget,originalAuditsAndReportPreserved:true,outcomes:'Unmeasured',businesses:summary},null,2));
 console.log(JSON.stringify({committed:committed.total,businesses:summary.map(b=>({name:b.name,leads:b.after.leads.length,inspected:b.after.inspected,reportedReviews:b.after.externalSourceReviews,selected:b.after.selected.length,offsite:b.after.offsitePreparation.length}))},null,2));
}
database.close();
