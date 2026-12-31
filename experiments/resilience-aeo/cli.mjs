import fs from 'node:fs/promises';
import path from 'node:path';
import {prepare,local,report,plan,save,hash} from './benchmark.mjs';
import {estimate,requestFor,responseFor} from './providers.mjs';
import {questions,scoreAnswer,paired} from './core.mjs';

const [command='local',...args]=process.argv.slice(2);
const option=(key,fallback)=>{const i=args.indexOf('--'+key);return i<0?fallback:args[i+1];};
const out=path.resolve(option('out','output/resilience-benchmark'));
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
if(command==='local'){
 const data=await prepare(path.resolve(option('fixtures','output/resilience-rehearsal'))),result=local(data),p=plan(data,option('conditions','control,treatment').split(','),Number(option('repetitions','2')));
 for(const c of result.comparisons.filter(c=>c.condition==='negative_identical'))if(c.recallAt3.mean!==0||c.mrr.mean!==0||c.ndcgAt3.mean!==0||c.passageHitAt3.mean!==0)throw Error('Negative control failed');
 await save(path.join(out,'inputs.json'),data);await save(path.join(out,'local.json'),result);await save(path.join(out,'REPORT.md'),report(data,result));await save(path.join(out,'generation-plan.json'),p);
 console.log(JSON.stringify({output:out,denominators:result.denominators,costUSD:0},null,2));
}else if(command==='estimate'){
 const p=await read(path.join(out,'generation-plan.json')),config=await read(path.resolve(option('config','experiments/resilience-aeo/providers.json'))),e=estimate(p,config);
 const quote={...e,planHash:hash(JSON.stringify(p)),configHash:hash(JSON.stringify(config)),createdAt:new Date().toISOString()};
 quote.quoteId=hash(JSON.stringify(quote));await save(path.join(out,'cost-preview.json'),quote);
 await save(path.join(out,'COST.md'),['# Provider cost preview','',`${quote.calls} requests; conservative planning estimate $${quote.upperPlanningEstimateUSD.toFixed(3)} USD. Configured reservation ceiling $${quote.maxUSD.toFixed(2)}. No paid requests have been authorized or made by estimate. Rates checked ${config.verifiedAt}.`,'','| Provider/model | Calls | Planning USD | Rate source |','|---|---:|---:|---|',...Object.entries(quote.byProvider).map(([key,v])=>`| ${key}: ${v.model} | ${v.calls} | $${v.usd.toFixed(3)} | [Official pricing](${v.rates.source}) |`),'',quote.warning,'',`Quote ID: ${quote.quoteId}`,'','The pilot compares matched control and full treatment; paid intervention ablations require their own prepared plan and quote.'].join('\n')+'\n');
 console.log(JSON.stringify(quote,null,2));
}else if(command==='paid'){
 const p=await read(path.join(out,'generation-plan.json')),config=await read(path.resolve(option('config','experiments/resilience-aeo/providers.json'))),quote=await read(path.join(out,'cost-preview.json'));
 if(option('authorize','')!==quote.quoteId||!option('approval-note',''))throw Error('Paid run requires explicit user authorization: --authorize QUOTE_ID --approval-note "user approval reference"');
 if(quote.planHash!==hash(JSON.stringify(p))||quote.configHash!==hash(JSON.stringify(config))||Date.now()-Date.parse(quote.createdAt)>86400000)throw Error('Quote changed or expired; regenerate cost preview');
 const e=estimate(p,config);if(e.upperPlanningEstimateUSD>config.maxUSD)throw Error('Planning estimate exceeds maxUSD');
 if(p.settings.repetitions<2||!Number.isInteger(p.settings.repetitions))throw Error('At least two repeated paired trials required');
 // Only this authorized branch loads credentials; local/estimate have no API access.
 const {config:dotenv}=await import('dotenv');dotenv({quiet:true});
 for(const provider of p.settings.providers){const r=requestFor(provider,config.providers[provider].model,'',900);if(!process.env[r.key])throw Error('Missing credential for '+provider);}
 const run=path.join(out,'paid-'+Date.now());await fs.mkdir(run,{recursive:false});
 await save(path.join(run,'authorization.json'),{quote,approvalNote:option('approval-note',''),plan:p,config});
 let reserved=0;
 for(const job of p.jobs)for(const provider of p.settings.providers){
  const c=config.providers[provider],r=requestFor(provider,c.model,job.prompt,p.settings.maxOutputTokens),reservation=((Buffer.byteLength(job.prompt)+2048)*c.inputPerMillion+p.settings.maxOutputTokens*c.outputPerMillion)/1e6;
  if(reserved+reservation>config.maxUSD)throw Error('Budget exhausted; no request sent');reserved+=reservation;
  const record={jobId:job.id,condition:job.condition,question:job.question,repeat:job.repeat,provider,request:{url:r.url,body:r.body,headers:r.headers},startedAt:new Date().toISOString(),reservationUSD:reservation};
  const file=path.join(run,job.id+'-'+provider+'.json');await save(file,record);
  try{
   const started=performance.now(),res=await fetch(r.url,{method:'POST',headers:{...r.headers,[r.keyHeader]:r.prefix+process.env[r.key]},body:JSON.stringify(r.body),redirect:'error',signal:AbortSignal.timeout(90000)});
   record.httpStatus=res.status;record.requestId=res.headers.get('x-request-id')??res.headers.get('request-id');record.raw=await res.text();record.durationMs=performance.now()-started;
   if(!res.ok)throw Error('Provider HTTP '+res.status+'; no automatic retry');
   const normalized=responseFor(provider,JSON.parse(record.raw));record.normalized=normalized;
   record.score=normalized.complete?scoreAnswer(normalized.text,questions.find(q=>q.id===job.question),job.sources):{valid:false,reason:'incomplete output'};
   if(!Number.isFinite(normalized.input)||!Number.isFinite(normalized.output))throw Error('Missing usage; retain reservation and stop');
   record.measuredCostUSD=(normalized.input*c.inputPerMillion+normalized.output*c.outputPerMillion)/1e6;
   // Retain conservative reservation; if actual exceeds it, debit the difference.
   reserved+=Math.max(0,record.measuredCostUSD-reservation);
   await save(file,record);
  }catch(error){record.error=String(error);record.billingUncertain=true;await save(file,record);throw error;}
 }
 console.log('Saved provider observations: '+run+'. Run summarize --run PATH.');
}else if(command==='summarize'){
 const run=path.resolve(option('run',out)),files=(await fs.readdir(run)).filter(f=>/-(openai|claude|gemini)\.json$/.test(f)),records=await Promise.all(files.map(f=>read(path.join(run,f)))),groups=[];
 for(const provider of ['openai','claude','gemini'])for(const condition of [...new Set(records.map(r=>r.condition))]){
  const all=records.filter(r=>r.provider===provider&&r.condition===condition),valid=all.filter(r=>r.score?.valid),selection=valid.filter(r=>questions.find(q=>q.id===r.question)?.type==='selection'),absent=valid.filter(r=>questions.find(q=>q.id===r.question)?.type==='absent');
  const count=fn=>valid.filter(fn).length;
  groups.push({provider,condition,attempted:all.length,valid:valid.length,invalid:all.length-valid.length,selectionDenominator:selection.length,recommended:selection.filter(r=>r.score.recommended).length,cited:count(r=>r.score.cited),citationDenominator:valid.length,recommendationPositions:selection.filter(r=>r.score.recommended).map(r=>r.score.recommendationPosition),entityRecognized:count(r=>r.score.entityRecognized),servicesExtracted:valid.reduce((n,r)=>n+r.score.servicesExtracted,0),claims:valid.reduce((n,r)=>n+r.score.claims,0),lexicallySupportedClaims:valid.reduce((n,r)=>n+r.score.supportedClaims,0),geographicClaims:valid.reduce((n,r)=>n+r.score.geographyClaims,0),geographicSupported:valid.reduce((n,r)=>n+r.score.geographySupported,0),absentDenominator:absent.length,appropriateUncertainty:absent.filter(r=>r.score.appropriateUncertainty).length,manualReviewRequired:true});
 }
 const effects=[];
 for(const provider of ['openai','claude','gemini'])for(const metric of ['recommended','cited','entityRecognized','appropriateUncertainty']){
  const ds=records.filter(r=>r.provider===provider&&r.condition==='treatment'&&r.score?.valid).flatMap(r=>{const b=records.find(b=>b.provider===provider&&b.condition==='control'&&b.question===r.question&&b.repeat===r.repeat&&b.score?.valid);return !b||r.score[metric]==null||b.score[metric]==null||(metric==='recommended'&&questions.find(q=>q.id===r.question)?.type!=='selection')?[]:[{q:r.question,d:Number(r.score[metric])-Number(b.score[metric])}];});
  const qs=[...new Set(ds.map(d=>d.q))];effects.push({provider,metric,pairedObservations:ds.length,questionClusterEffect:paired(qs.map(q=>{const x=ds.filter(d=>d.q===q);return x.reduce((s,d)=>s+d.d,0)/x.length;}))});
 }
 await save(path.join(run,'summary.json'),{groups,effects,costUSD:records.reduce((s,r)=>s+(r.measuredCostUSD??0),0),billingUnknown:records.filter(r=>r.billingUncertain).length,note:'Counts are automated screening, pending human claim/citation review. Invalid outputs excluded and counted. Intervals cluster repeats by question.'});console.log(JSON.stringify({groups,effects},null,2));
}else throw Error('Commands: local, estimate, paid, summarize');
