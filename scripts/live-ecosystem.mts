import Database from 'better-sqlite3';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {ecosystemPlan} from '../server/src/ecosystemResearch.js';
// This command prepares the requested cohort offline by default. It never dispatches paid research implicitly.
const mode=process.argv[2]??'prepare';
const api=process.env.PRISM_API_URL??'http://127.0.0.1:3001/api';
const artifact='output/ecosystem/hvac-live-workflow.json';
const operationId='4563aa9e-8e68-420c-b0ae-4525d36baac1';
const expected=["Stan's",'Air Comfort Systems','Air Runs','Capitol Cooling'];
const sha=(v:string)=>createHash('sha256').update(v).digest('hex');
const call=async(path:string,body?:unknown)=>{
 const r=await fetch(api+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 const result=await r.json();if(!r.ok)throw Error(JSON.stringify(result));return result;
};
mkdirSync('output/ecosystem',{recursive:true});
if(mode==='prepare'){
 const db=new Database('data/aeo.db',{readonly:true,fileMustExist:true});
 try{
  const op=JSON.parse((db.prepare('SELECT value FROM settings WHERE key=?').get('research.operation.'+operationId) as any).value);
  const businesses=op.items.flatMap((item:any)=>{
   const p=db.prepare('SELECT business_name,website FROM prospects WHERE id=?').get(item.id) as any;
   if(!expected.some(n=>p.business_name.includes(n)))return [];
   const audit=db.prepare('SELECT findings FROM audits WHERE id=?').get(item.auditId) as any;
   const raw=JSON.parse(audit.findings),baseline=db.prepare('SELECT value FROM settings WHERE key=?').get('research.plan.'+operationId+'.'+item.id) as any;
   const plan=baseline?JSON.parse(baseline.value):{};
   return [{businessId:item.id,auditId:item.auditId,name:p.business_name,website:p.website,originalAuditSha256:sha(audit.findings),questions:ecosystemPlan({...raw,industry:'HVAC',researchLocation:op.location}).questions,
    priorWebsiteAssessment:{initialProject:plan.initialProject,opportunities:(plan.businessOpportunities??plan.opportunities??[]).map((o:any)=>({id:o.id,problem:o.problem,work:o.work,evidence:o.evidence})),sha256:baseline?sha(baseline.value):null},
    liveCoverage:'Not dispatched',verifiedNewFindings:[],newMeaningfulImplementationOpportunities:[],actualAdditionalProviderCostUSD:0}];
  });
  if(businesses.length!==4||!expected.every(n=>businesses.some((b:any)=>b.name.includes(n))))throw Error('The exact four-business saved cohort is required.');
  const body={businessIds:businesses.map((b:any)=>b.businessId),provider:'openai'};
  writeFileSync(artifact,JSON.stringify({operationId,preparedAt:new Date().toISOString(),authorized:false,businesses,estimateRequest:{path:`/research/${operationId}/ecosystem-estimate`,body},
   nextSteps:['Run quote to retrieve exact current provider prompts, rates, reservations and an expiring approval token.','Review the quote and owning operation budget. Live research requires explicit approved:true and the exact token.','After authorization, inspect results; independently review each proposed fact/change and record owner permissions.','Compare the frozen website assessment with current evidence-supported changes, source coverage and ledger costs. No commercial outcome is established until separately measured.'],
   measurementPolicy:'Existing historical measurements are frozen. Ecosystem search runs use a separate channel and do not enter visibility denominators. Any before/after outcome measurement needs its own matched panel and spending authorization.'},null,2));
  console.log(JSON.stringify({artifact,operationId,businesses:businesses.map((b:any)=>({name:b.name,businessId:b.businessId})),additionalPaidRequests:0,additionalProviderCostUSD:0}));
 }finally{db.close();}
}else{
 const manifest=JSON.parse(readFileSync(artifact,'utf8'));
 if(manifest.operationId!==operationId||manifest.businesses.length!==4)throw Error('Prepare the exact saved cohort first.');
 const body=manifest.estimateRequest.body;
 if(mode==='quote'){
  const quote=await call(manifest.estimateRequest.path,body);
  writeFileSync('output/ecosystem/hvac-live-quote.json',JSON.stringify(quote,null,2));
  console.log(JSON.stringify({allowed:quote.allowed,estimateUSD:quote.estimate,additionalPaidRequests:quote.additionalPaidRequests,remainingBudget:quote.remainingBudget,token:quote.token,dispatched:false}));
 }else if(mode==='authorize'){
  if(process.argv[3]!=='--approved'||!process.argv[4])throw Error('Explicit live authorization requires: authorize --approved <reviewed-quote-token>');
  const result=await call(`/research/${operationId}/ecosystem-authorize`,{...body,approved:true,token:process.argv[4]});console.log(JSON.stringify(result));
 }else if(mode==='results'){
  const result=await call(`/research/${operationId}/ecosystem-results`);
  writeFileSync('output/ecosystem/hvac-live-results.json',JSON.stringify(result,null,2));
  console.log(JSON.stringify({artifact:'output/ecosystem/hvac-live-results.json',businesses:result.businesses.map((b:any)=>({businessId:b.businessId,coverage:b.comparison.coverage,verifiedFindings:b.comparison.newVerifiedFindings,externalQualified:b.comparison.externalQualified,committedUSD:b.committed,commercialOutcome:b.comparison.commercialOutcome}))}));
 }else throw Error('Use prepare, quote, authorize --approved <token>, or results.');
}
