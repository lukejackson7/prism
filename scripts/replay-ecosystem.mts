import Database from 'better-sqlite3';
import {mkdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ecosystemPlan,inspectEcosystemSource} from '../server/src/ecosystemResearch.js';
const source=new Database('data/aeo.db',{readonly:true,fileMustExist:true});
const operation=JSON.parse((source.prepare("SELECT value FROM settings WHERE key LIKE 'research.operation.%' AND json_extract(value,'$.industry')='HVAC' ORDER BY json_extract(value,'$.createdAt') DESC LIMIT 1").get() as any).value);
const wanted=["Stan's",'Capitol Cooling','Air Runs','Air Comfort Systems'];
const rates=source.prepare("SELECT model,tokens,input_rate,output_rate,search_rate FROM intelligence_providers WHERE provider='openai'").get() as any;
const requestReserve=Math.ceil(1e6*((10000+512+3*16000)*rates.input_rate/1e6+rates.tokens*rates.output_rate/1e6+3*rates.search_rate))/1e6;
const results=[];
for(const item of operation.items){
 const p=source.prepare('SELECT * FROM prospects WHERE id=?').get(item.id) as any;
 if(!wanted.some(n=>p.business_name.includes(n)))continue;
 const audit=source.prepare('SELECT * FROM audits WHERE id=?').get(item.auditId) as any;
 const raw=JSON.parse(audit.findings);raw.industry=p.industry;
 const saved=source.prepare('SELECT value FROM settings WHERE key=?').get('research.plan.'+operation.id+'.'+item.id) as any;
 const before=saved?JSON.parse(saved.value):{};
 const visibility={observations:(before.sources??[]).map((s:any)=>({id:s.responseIds?.[0],citations:[s.url]}))};
 const plan=ecosystemPlan(raw,visibility);
 const inspected=plan.candidates.map(c=>{
  const cached=source.prepare("SELECT findings,finished_at FROM audits WHERE url=? AND status='complete' ORDER BY id DESC LIMIT 1").get(c.url) as any;
  return inspectEcosystemSource(raw,c,cached?JSON.parse(cached.findings):{},cached?.finished_at??'not inspected');
 });
 results.push({name:p.business_name,auditId:item.auditId,sourceSha256:createHash('sha256').update(audit.findings).digest('hex'),before:{project:before.initialProject,opportunities:(before.opportunities??[]).map((o:any)=>({problem:o.problem,work:o.work})),externalSourceReviews:before.externalSourceReviews},after:{plan,sources:inspected},comparison:'Existing proposals use saved site evidence. Newly planned external inspections cannot yet justify an external implementation or establish a missing listing. Unresolved identity, profile accuracy and independent capability support are specific research gaps.',livePlan:{maxPages:8,maxPaidRequests:2,maxSearchToolCalls:6,maxPromptBytesPerRequest:10000,maxOutputTokensPerRequest:rates.tokens,configuredModel:rates.model,initialReservationEstimateUSD:2*requestReserve,estimateCaveat:'Configured rates only; provider availability, rates and exact prompts require fresh quotes. No authorization implied.',proposedSearchQuestions:plan.questions,estimatedProviderEnvelopeUSD:[2,5],authorizationRequired:true,measurement:'Freeze eligible service/location/provider questions and baseline before any approved change; repeat the same panel after implementation. Record retrieval, citations and recommendations separately.'}});
 if((source.prepare('SELECT findings FROM audits WHERE id=?').get(item.auditId) as any).findings!==audit.findings)throw Error('Source changed');
}
if(results.length!==4)throw Error('Expected all four requested businesses in latest HVAC operation');
mkdirSync('output/ecosystem',{recursive:true});
writeFileSync('output/ecosystem/hvac-comparison.json',JSON.stringify({operationId:operation.id,createdAt:operation.createdAt,additionalRequests:0,additionalProviderCost:0,results},null,2));
console.log(JSON.stringify({operationId:operation.id,businesses:results.map(r=>({name:r.name,candidates:r.after.plan.candidates.length,matched:r.after.sources.filter(s=>s.identity==='matched').length})),additionalProviderCost:0}));
source.close();
