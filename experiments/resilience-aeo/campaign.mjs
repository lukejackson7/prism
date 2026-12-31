import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {prepare,plan,save,hash} from './benchmark.mjs';
import {questions,scoreAnswer,paired,clean} from './core.mjs';
import {estimate,requestFor,responseFor} from './providers.mjs';

export const directory=path.resolve('output/resilience-authorized-192');
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const average=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
const target=s=>/resilience/i.test(s??'');
const metrics=['recommendation','citation','factualExtraction','entityRecognition','unsupportedClaims','geographicAccuracy','appropriateUncertainty'];

// These rules are frozen before the first response. They are screening measures,
// not a replacement for semantic review of all claims and the free-text answer.
export function measures(record){
 if(!record.score?.valid)return Object.fromEntries(metrics.map(m=>[m,null]));
 const a=record.score.parsed,q=questions.find(q=>q.id===record.question);
 const text=clean(a.answer+' '+a.claims.filter(c=>target(c.entity)).map(c=>c.value).join(' '));
 const rules={phone:/512\D*994\D*9692/i,entity:/Resilience Heating and Cooling,?\s*LLC/i,experience:/2003/,team:/Yusuan Llauger/i,form:/(best|preferred|convenient) time.*call|call.*(best|preferred|convenient) time/i,warranty:/(?:2|two)[ -]?year.*labor|labor.*(?:2|two)[ -]?year/i};
 const extraction=rules[q.id]?Number(rules[q.id].test(text)):null;
 const geo=q.id==='coverage'?Number(/Austin/i.test(text)&&!/does not serve Austin|not serve Austin/i.test(text)&&record.score.geographySupported>0):q.id==='absent-geo'?Number(record.score.appropriateUncertainty):null;
 const sources=record.sources;
 const cited=[...a.recommendations.filter(r=>target(r.name)),...a.claims.filter(c=>target(c.entity))].some(c=>c.sourceIds.some(id=>sources.some(s=>s.id===id&&target(s.entity))));
 return {recommendation:q.type==='selection'?Number(record.score.recommended):null,citation:Number(cited),factualExtraction:extraction,entityRecognition:Number(/Resilience Heating and Cooling,?\s*LLC/i.test(text+' '+a.recommendations.map(r=>r.name).join(' '))),unsupportedClaims:record.score.claims?1-record.score.supportedClaims/record.score.claims:null,geographicAccuracy:geo,appropriateUncertainty:q.type==='absent'?Number(record.score.appropriateUncertainty):null};
}

export function summarizeRecords(records,p){
 for(const r of records)r.metrics=measures(r);
 const groups=[],effects=[];
 for(const provider of p.settings.providers)for(const condition of p.settings.conditions){
  const rs=records.filter(r=>r.provider===provider&&r.condition===condition);
  groups.push({provider,condition,planned:p.jobs.filter(j=>j.condition===condition).length,attempted:rs.length,valid:rs.filter(r=>r.score?.valid).length,invalid:rs.filter(r=>!r.score?.valid).length,costUSD:rs.reduce((s,r)=>s+(r.measuredCostUSD??0),0),metrics:Object.fromEntries(metrics.map(m=>{const xs=rs.map(r=>r.metrics[m]).filter(x=>x!==null);return [m,{n:xs.length,mean:average(xs)}];}))});
 }
 const pairedRows=[];
 for(const provider of p.settings.providers)for(const j of p.jobs.filter(j=>j.condition==='raw_original')){
  const a=records.find(r=>r.provider===provider&&r.condition==='raw_original'&&r.question===j.question&&r.repeat===j.repeat);
  const b=records.find(r=>r.provider===provider&&r.condition==='raw_optimized'&&r.question===j.question&&r.repeat===j.repeat);
  for(const metric of metrics){const x=a?.metrics?.[metric],y=b?.metrics?.[metric];if(x!=null&&y!=null)pairedRows.push({provider,question:j.question,repeat:j.repeat,metric,original:x,optimized:y,delta:y-x});}
 }
 // Pooled effects only use question/repetition pairs observed in EVERY provider.
 for(const provider of [...p.settings.providers,'pooledComparable'])for(const metric of metrics){
  let rows=pairedRows.filter(r=>r.metric===metric&&(provider==='pooledComparable'||r.provider===provider));
  if(provider==='pooledComparable')rows=rows.filter(r=>p.settings.providers.every(p=>rows.some(x=>x.provider===p&&x.question===r.question&&x.repeat===r.repeat)));
  const qs=[...new Set(rows.map(r=>r.question))],cluster=qs.map(q=>average(rows.filter(r=>r.question===q).map(r=>r.delta))),effect=paired(cluster);
  // Exact two-sided question-cluster sign randomization, primary endpoint only.
  let primaryP=null;
  if(metric==='recommendation'&&cluster.length){let extreme=0;const observed=Math.abs(average(cluster));for(let mask=0;mask<2**cluster.length;mask++){const value=Math.abs(average(cluster.map((d,i)=>d*((mask>>i)&1?1:-1))));if(value>=observed-1e-12)extreme++;}primaryP=extreme/2**cluster.length;}
  effects.push({provider,metric,pairedObservations:rows.length,questionClusters:qs.length,originalMean:average(rows.map(r=>r.original)),optimizedMean:average(rows.map(r=>r.optimized)),deltaPercentagePoints:effect.mean===null?null:100*effect.mean,bootstrap95PercentagePoints:effect.bootstrap95?.map(x=>100*x)??null,primaryExactP:primaryP});
 }
 return {groups,effects,pairedRows,plannedRequests:p.jobs.length*p.settings.providers.length,attempted:records.length,usagePricedCostUSD:records.reduce((s,r)=>s+(r.measuredCostUSD??0),0),billingUnknown:records.filter(r=>r.billingUncertain).length,allOutcomesExploratory:true,manualSemanticReviewComplete:false};
}

export async function freeze(){
 await fs.mkdir(directory,{recursive:true});
 try{await fs.access(path.join(directory,'authorization-budget.json'));throw Error('Authorization already used; cannot replace protocol or spend again');}catch(e){if(e.code!=='ENOENT')throw e;}
 const data=await prepare(),p=plan(data,['raw_original','raw_optimized'],2);
 p.settings.maxOutputTokens=1400;
 const config=await read('experiments/resilience-aeo/providers.json'),quote=estimate(p,config);
 if(config.maxUSD!==2||quote.calls!==192||quote.upperPlanningEstimateUSD*2>2)throw Error('Authorization limits violated');
 // Check identical peers and randomized, identical source ordering in every pair.
 for(const a of p.jobs.filter(j=>j.condition==='raw_original')){
  const b=p.jobs.find(j=>j.condition==='raw_optimized'&&j.question===a.question&&j.repeat===a.repeat);
  if(JSON.stringify(a.sources.map(s=>s.url))!==JSON.stringify(b.sources.map(s=>s.url)))throw Error('Pair ordering mismatch');
  if(JSON.stringify(a.sources.filter(s=>!target(s.entity)))!==JSON.stringify(b.sources.filter(s=>!target(s.entity))))throw Error('Competitor mismatch');
 }
 const codeFiles=['core.mjs','benchmark.mjs','providers.mjs','campaign.mjs','providers.json'];
 const code={};for(const f of codeFiles)code[f]=await fs.readFile(path.join('experiments/resilience-aeo',f),'utf8');
 const protocol={frozenAt:new Date().toISOString(),authorization:'User authorized 192 controlled OpenAI, Claude and Gemini requests, strict $2 aggregate ceiling, on 2026-12-22. No additional requests or retries.',maxRequests:192,maxUSD:2,plan:p,config,quote,codeHashes:Object.fromEntries(Object.entries(code).map(([f,v])=>[f,hash(v)])),design:{conditions:'Captured original versus fully optimized HTML, enriched text channel; full package is confounded by source-fact/schema changes. No component causal attribution.',allocation:'16 identical questions x 2 conditions x 2 repetitions x 3 providers = 192. Each provider has 32 paired observations; recommendation endpoint 10 pairs across 5 questions.',sessions:'Each HTTP call is a fresh independent single-turn request, no shared conversation identifiers; tool-free. Same deterministic randomized source ordering within a pair, new seed by question and repetition; job order randomized.',negativeControls:'Four absent-information questions in each condition and repetition: fee, Dallas, legal founding, one-hour emergency guarantee. Deterministic identical-fixture control across all local retrieval metrics; no separate paid identical-fixture arm, so stochastic null drift is unmeasured.',scoring:'measures() and scoreAnswer() source code frozen. Factual extraction: six question-specific answer-anchor checks. Entity: full legal name in answer, target values or recommendations. Citation: valid target source ID in target recommendation/claim. Unsupported claims: per-response fraction of claims failing conservative quote/value/entity screen; empty claim lists excluded, counts reported. Geography: Austin supported claim and Dallas uncertainty; narrow two-question scope. All measures require semantic review before reliability claims.',primary:'Recommendation frequency among five selection questions. Two-sided exact sign randomization of question-cluster mean paired differences. Bootstrap: 1000 question-cluster resamples, 95% exploratory percentile intervals. Repeats and providers are not independent questions.',confirmation:'No confirmed effect from this one-business pilot. Suggest further package testing only if pooled comparable recommendation increase >=10 percentage points, positive 95% interval, all 3 provider point estimates nonnegative, and no directional deterioration in factual extraction, unsupported claims or geography; semantic review additionally required. Provider inferential tests and all secondary/ablations exploratory; no multiplicity-adjusted confirmations.',pooling:'Only complete comparable question/repetition pairs in ALL three providers; equal provider weight. Per-provider complete pairs also shown. Invalid/incomplete rows retained and denominators reported; no replacements or outcome-based stopping.',budget:'One exclusive authorization file prevents second execution. Before each request persist reservation at TWO TIMES byte-based input allowance plus framing and output token cap at verified standard rates. Never release reservations; stop on usage/HTTP/network failure or actual cost exceeding base reservation. No retries. Usage-priced costs account for cached input if returned; final invoice unavailable.',limitations:data.settings.limitations.concat(['Truncation: each of six documents limited to 4000 characters in both arms; HTML itself is not provided to models. This tests a controlled extracted context, not complete-page or live search behavior.','Automatic screens can misclassify paraphrases and omit free-text errors; all raw answers and review sheets retained. Negative/zero/harmful effects reported alongside positive outcomes.'])}};
 await save(path.join(directory,'inputs.json'),data);
 for(const [f,v] of Object.entries(code))await save(path.join(directory,'frozen-code',f),v);
 // Preserve raw HTML snapshots, rather than relying solely on hashes.
 for(const input of data.inputs.filter(i=>['original','optimized','competitor evidence'].includes(i.kind)))await save(path.join(directory,'fixtures',input.kind==='competitor evidence'?'assessment.json':input.kind+'/'+input.id+'.html'),await fs.readFile(input.path,'utf8'));
 await save(path.join(directory,'protocol.json'),protocol);
 await save(path.join(directory,'PROTOCOL.md'),'# Preregistered authorized pilot\n\nFrozen '+protocol.frozenAt+' before any response.\n\n'+Object.entries(protocol.design).map(([k,v])=>'**'+k+'**: '+(Array.isArray(v)?v.join(' '):v)).join('\n\n')+'\n\n'+JSON.stringify(quote,null,2)+'\n');
 console.log(JSON.stringify({directory,requests:quote.calls,baseReservationUSD:quote.upperPlanningEstimateUSD,doubledReservationUSD:quote.upperPlanningEstimateUSD*2,protocolHash:hash(JSON.stringify(protocol))}));
}

export async function execute(){
 const protocol=await read(path.join(directory,'protocol.json')),{plan:p,config}=protocol;
 if(p.jobs.length*p.settings.providers.length!==192||config.maxUSD!==2||estimate(p,config).upperPlanningEstimateUSD*2>2)throw Error('Invalid authorized plan');
 for(const [f,sha]of Object.entries(protocol.codeHashes))if(hash(await fs.readFile(path.join('experiments/resilience-aeo',f),'utf8'))!==sha)throw Error('Frozen code/config changed: '+f);
 const {config:dotenv}=await import('dotenv');dotenv({quiet:true});
 for(const provider of p.settings.providers)if(!process.env[requestFor(provider,config.providers[provider].model,'',p.settings.maxOutputTokens).key])throw Error('Missing credential: '+provider);
 const ledgerPath=path.join(directory,'authorization-budget.json');
 const ledger={protocolHash:hash(JSON.stringify(protocol)),authorizedUSD:2,authorizedRequests:192,reservedUSD:0,attempted:0,measuredUSD:0,state:'running',startedAt:new Date().toISOString()};
 const handle=await fs.open(ledgerPath,'wx');await handle.writeFile(JSON.stringify(ledger,null,2));await handle.close();
 try{
  for(const job of p.jobs)for(const provider of p.settings.providers){
   const c=config.providers[provider],r=requestFor(provider,c.model,job.prompt,p.settings.maxOutputTokens);
   const base=((Buffer.byteLength(job.prompt)+2048)*c.inputPerMillion+p.settings.maxOutputTokens*c.outputPerMillion)/1e6;
   if(ledger.attempted>=192||ledger.reservedUSD+2*base>2)throw Error('Aggregate budget/request cap reached; no request sent');
   const record={jobId:job.id,condition:job.condition,question:job.question,repeat:job.repeat,provider,sources:job.sources,request:{url:r.url,headers:r.headers,body:r.body},startedAt:new Date().toISOString(),baseReservationUSD:base,reservationUSD:base*2};
   const file=path.join(directory,job.id+'-'+provider+'.json');
   ledger.reservedUSD+=base*2;ledger.attempted++;await save(ledgerPath,ledger);await save(file,record);
   try{
    const started=performance.now(),res=await fetch(r.url,{method:'POST',headers:{...r.headers,[r.keyHeader]:r.prefix+process.env[r.key]},body:JSON.stringify(r.body),redirect:'error',signal:AbortSignal.timeout(90000)});
    record.httpStatus=res.status;record.requestId=res.headers.get('x-request-id')??res.headers.get('request-id');record.raw=await res.text();record.durationMs=performance.now()-started;
    if(!res.ok)throw Error('Provider HTTP '+res.status+'; no retry');
    const payload=JSON.parse(record.raw),normalized=responseFor(provider,payload);record.normalized=normalized;
    if(![normalized.input,normalized.output].every(n=>Number.isFinite(n)&&n>=0))throw Error('Missing usage; retain full reservation and stop');
    const cached=provider==='openai'?(payload.usage?.input_tokens_details?.cached_tokens??0):provider==='claude'?(payload.usage?.cache_read_input_tokens??0):(payload.usageMetadata?.cachedContentTokenCount??0);
    const cacheWrite=provider==='claude'?(payload.usage?.cache_creation_input_tokens??0):0;
    record.billing={inputTokens:normalized.input,outputTokens:normalized.output,cachedInputTokens:cached,cacheWriteInputTokens:cacheWrite,inputPerMillion:c.inputPerMillion,outputPerMillion:c.outputPerMillion,cachedInputPerMillion:c.inputPerMillion*.1,costBasis:'Provider-returned token usage at verified standard USD rates; not an invoice. No cache writes requested.'};
    record.measuredCostUSD=((normalized.input-(provider==='claude'?0:cached))*c.inputPerMillion+cached*c.inputPerMillion*.1+cacheWrite*c.inputPerMillion*1.25+normalized.output*c.outputPerMillion)/1e6;
    ledger.measuredUSD+=record.measuredCostUSD;
    record.score=normalized.complete?scoreAnswer(normalized.text,questions.find(q=>q.id===job.question),job.sources):{valid:false,reason:'incomplete output'};
    await save(file,record);await save(ledgerPath,ledger);
    if(record.measuredCostUSD>base)throw Error('Actual usage exceeded conservative base allowance; stop before further requests');
    console.log(JSON.stringify({completed:ledger.attempted,provider,question:job.question,valid:record.score.valid,costUSD:ledger.measuredUSD}));
   }catch(error){record.error=String(error);record.billingUncertain=!Number.isFinite(record.measuredCostUSD);await save(file,record);throw error;}
  }
  ledger.state='complete';
 }catch(error){ledger.state='stopped';ledger.error=String(error);throw error;}
 finally{ledger.finishedAt=new Date().toISOString();await save(ledgerPath,ledger);await summarize();}
}

export async function summarize(){
 const protocol=await read(path.join(directory,'protocol.json')),files=(await fs.readdir(directory)).filter(f=>/-(openai|claude|gemini)\.json$/.test(f)),records=await Promise.all(files.map(f=>read(path.join(directory,f))));
 const s=summarizeRecords(records,protocol.plan),ledger=await read(path.join(directory,'authorization-budget.json'));
 s.ledger=ledger;
 await save(path.join(directory,'summary.json'),s);
 await save(path.join(directory,'review.json'),records.map(r=>({file:r.jobId+'-'+r.provider+'.json',provider:r.provider,question:r.question,condition:r.condition,repeat:r.repeat,valid:r.score?.valid,screen:measures(r),answer:r.normalized?.text,flaggedClaims:r.score?.flaggedClaims,review:{reviewed:false,recommendationSupported:null,citationsEntailed:null,answerCorrect:null,allFreeTextClaimsSupported:null,geographyCorrect:null,notes:''}})));
 const fmt=x=>x===null?'n/a':x.toFixed(1),lines=['# Authorized 192-request pilot results','',`${records.length}/192 requests attempted; state: ${ledger.state}. Usage-priced cost $${s.usagePricedCostUSD.toFixed(6)} USD; unknown billing records: ${s.billingUnknown}; retained conservative reservations $${ledger.reservedUSD.toFixed(6)} of $2. No retries or replacements. Final billing invoice is unavailable.`, '', 'All outcomes below are automated exploratory screens pending full semantic review. No confirmed effect is established. Zero-width bootstrap intervals in this small, ceiling-prone sample do not establish zero population uncertainty.', '', '| Provider | Outcome | Paired observations | Questions | Original % | Optimized % | Change pp | 95% exploratory interval pp |','|---|---|---:|---:|---:|---:|---:|---|'];
 for(const e of s.effects)lines.push(`| ${e.provider} | ${e.metric} | ${e.pairedObservations} | ${e.questionClusters} | ${fmt(e.originalMean===null?null:100*e.originalMean)} | ${fmt(e.optimizedMean===null?null:100*e.optimizedMean)} | ${fmt(e.deltaPercentagePoints)} | ${e.bootstrap95PercentagePoints?.map(fmt).join(' to ')??'n/a'} |`);
 lines.push('','Unsupported-claim values are mean per-response fractions, with claimless responses excluded; lower is better. Other measures are response-level binary screens; higher is better. Factual extraction has six eligible questions; geography only Austin and Dallas. Pooled rows include only pairs valid across every provider. All attempted/valid/invalid counts and absolute unpaired condition rates are in summary.json.','', '| Provider | Condition | Planned | Attempted | Valid | Invalid | Usage-priced USD |','|---|---|---:|---:|---:|---:|---:|');
 for(const g of s.groups)lines.push(`| ${g.provider} | ${g.condition} | ${g.planned} | ${g.attempted} | ${g.valid} | ${g.invalid} | ${g.costUSD.toFixed(6)} |`);
 lines.push('','Primary recommendation sign-randomization tests (question clusters; exploratory):',...s.effects.filter(e=>e.metric==='recommendation').map(e=>`- ${e.provider}: two-sided p=${e.primaryExactP??'unavailable'}.`),'','## Interpretation','', 'This is a pilot on one business, not a confirmatory trial. Individual interventions were not allocated paid calls; local component results remain exploratory hypotheses. Full-package raw fixture changes include schema/source-fact differences and document truncation, so no isolated intervention effect can be inferred.','', 'No controlled-context observation establishes live AI search visibility, rankings, traffic, leads or revenue. Read PROTOCOL.md for frozen decision rules, metrics and limitations; inputs.json, fixtures/ and frozen-code/ preserve evidence. Raw per-request files retain request bodies, model versions, responses and token usage. review.json retains every answer for semantic claim, citation and free-text review.','');
 await save(path.join(directory,'RESULTS.md'),lines.join('\n'));
 console.log(JSON.stringify({directory,attempted:s.attempted,costUSD:s.usagePricedCostUSD,state:ledger.state}));
 return s;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const command=process.argv[2];
 if(command==='freeze')await freeze();else if(command==='execute')await execute();else if(command==='summarize')await summarize();else throw Error('Commands: freeze, execute, summarize');
}
