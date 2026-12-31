import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {providers,settings,requestFor,normalize,allowance,retryable,retryDelay} from './models.mjs';
import {destination,home,hash,json,writeNew,filesUnder} from './prepare.mjs';
const exists=async f=>{try{await fs.access(f);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
const maybe=async f=>(await exists(f))?json(f):null;
export async function verify(dir){
 const p=await json(path.join(dir,'protocol.json')),q=await json(path.join(dir,'quote.json'));
 if(hash(JSON.stringify(p))!==q.quoteId)throw Error('Protocol/quote mismatch');
 if(hash(JSON.stringify(await json(path.join(dir,'inputs.json'))))!==p.inputsHash)throw Error('Replication inputs changed');
 for(const [f,h]of Object.entries(p.codeHashes))if(hash(await fs.readFile(path.join(home,f)))!==h)throw Error('Frozen replication code changed: '+f);
 const preserved=await json(path.join(dir,'preservation-manifest.json'));
 if(hash(JSON.stringify(preserved))!==p.originalPreservationManifestHash)throw Error('Preservation manifest changed');
 for(const [f,h]of Object.entries(preserved))if(hash(await fs.readFile(f))!==h)throw Error('Original experiment changed: '+f);
 return {protocol:p,quote:q};
}
export function validateApproval(a,q,phase,now=Date.now()){
 if(!a||a.quoteId!==q.quoteId||!a.approvalNote||!['smoke','smoke-and-main'].includes(a.scope)||a.maxUSD!==(a.scope==='smoke'?.25:6)||!Number.isFinite(Date.parse(a.approvedAt))||Date.parse(a.approvedAt)>now||Date.parse(a.approvedAt)>Date.parse(q.expiresAt))throw Error('Explicit valid spending approval required');
 if(now-Date.parse(a.approvedAt)>86400000)throw Error('Approved 24-hour run window expired');
 if(phase==='main'&&a.scope!=='smoke-and-main')throw Error('Smoke-only approval does not authorize main requests');
}
export async function acquire(dir){
 const lock=path.join(dir,'execution.lock'),value={pid:process.pid,host:os.hostname(),createdAt:new Date().toISOString()};
 await writeNew(lock,value);return async()=>{const current=await json(lock);if(current.pid!==value.pid||current.createdAt!==value.createdAt)throw Error('Lock ownership changed');await fs.unlink(lock);};
}
export async function recoverLock(dir){
 const file=path.join(dir,'execution.lock'),lock=await json(file);
 if(lock.host!==os.hostname())throw Error('Cannot verify a lock on another host');
 try{process.kill(lock.pid,0);throw Error('Execution process is still alive; lock retained');}catch(e){if(e.code!=='ESRCH')throw e;}
 // Explicit operator recovery only, never run concurrently with another recovery.
 await fs.rename(file,path.join(dir,'recovered-lock-'+Date.now()+'.json'));
}
export async function journal(dir){
 const folder=path.join(dir,'attempts');if(!await exists(folder))return [];
 return Promise.all((await fs.readdir(folder)).filter(f=>f.endsWith('.intent.json')).sort().map(async f=>{const file=path.join(folder,f);return {...await json(file),response:await maybe(file.replace('.intent.json','.response.json'))};}));
}
export function spending(attempts){
 return {attempts:attempts.length,reservedUSD:attempts.reduce((s,a)=>s+a.reservedUSD,0),knownUsageCostUSD:attempts.reduce((s,a)=>s+(a.response?.normalized?.cost??0),0),unknownBillingAttempts:attempts.filter(a=>a.response?.normalized?.cost==null).length};
}
export async function transport(job,request){
 const key=process.env[settings[job.provider].key];if(!key)throw Error('Missing provider credential');
 const auth=job.provider==='openai'?{Authorization:'Bearer '+key}:job.provider==='claude'?{'x-api-key':key}:{'x-goog-api-key':key};
 const response=await fetch(request.url,{method:'POST',headers:{...request.headers,...auth},body:JSON.stringify(request.body),redirect:'error',signal:AbortSignal.timeout(120000)});
 // A body-read error is ambiguous as well: no automatic resend.
 return {status:response.status,raw:await response.text(),requestId:response.headers.get('x-request-id')??response.headers.get('request-id'),retryAfter:response.headers.get('retry-after')};
}
export async function observe(dir,job,p,approval,{send=transport,sleep=ms=>new Promise(r=>setTimeout(r,ms)),now=()=>Date.now()}={}){
 const observationFile=path.join(dir,'observations',job.id+'.json');
 const previous=await maybe(observationFile);if(previous)return previous;
 const finish=async(status,extra={})=>{const r={jobId:job.id,provider:job.provider,phase:job.phase,question:job.question,condition:job.condition,repeat:job.repeat,status,finishedAt:new Date(now()).toISOString(),...extra};await writeNew(observationFile,r);return r;};
 for(;;){
  const attempts=await journal(dir),own=attempts.filter(a=>a.jobId===job.id).sort((a,b)=>a.number-b.number),last=own.at(-1);
  if(last){
   if(!last.response)return finish('ambiguous_unavailable',{selectedAttempt:last.id,reason:'Intent persisted but no durable response; never automatically replayed'});
   const response=last.response,n=response.normalized;
   if(response.transportError)return finish('ambiguous_unavailable',{selectedAttempt:last.id,reason:'Transport or body-read failure; billing uncertain'});
   if(response.status>=200&&response.status<300){
    if(!n?.usageKnown)return finish('usage_unavailable',{selectedAttempt:last.id,normalized:n});
    if(n.cost>last.baseUSD)return finish('usage_exceeded_allowance',{selectedAttempt:last.id,normalized:n});
    if(!n.complete)return finish('incomplete',{selectedAttempt:last.id,normalized:n});
    if(n.error)return finish('invalid_output',{selectedAttempt:last.id,normalized:n});
    if(n.model!==settings[job.provider].model)return finish('model_changed',{selectedAttempt:last.id,normalized:n});
    return finish('valid',{selectedAttempt:last.id,normalized:n});
   }
   if(!retryable(response.status))return finish('permanent_http_unavailable',{selectedAttempt:last.id,httpStatus:response.status});
   if(last.number>=3)return finish('transient_exhausted',{selectedAttempt:last.id,httpStatus:response.status});
   const delay=retryDelay(last.number,response.retryAfter,now());
   if(delay===null)return finish('retry_after_exceeds_bound',{selectedAttempt:last.id,httpStatus:response.status});
   // Persisted response timestamp makes a restart respect the original backoff.
   const remaining=Math.max(0,Date.parse(response.receivedAt)+delay-now());if(remaining)await sleep(remaining);
  }
  if(now()-Date.parse(approval.approvedAt)>86400000)return finish('deadline_unavailable');
  const providerAttempts=attempts.filter(a=>a.provider===job.provider),retryCount=providerAttempts.filter(a=>a.number>1).length;
  if(own.length&&retryCount>=8)return finish('retry_pool_exhausted');
  const a=allowance(job),total=spending(attempts),providerReserved=providerAttempts.reduce((s,x)=>s+x.reservedUSD,0),smokeReserved=attempts.filter(x=>x.phase==='smoke').reduce((s,x)=>s+x.reservedUSD,0);
  if(total.attempts>=p.plan.settings.maxAttempts||total.reservedUSD+a.reserved>approval.maxUSD||providerReserved+a.reserved>p.cost.byProvider[job.provider].providerCeilingUSD||(job.phase==='smoke'&&smokeReserved+a.reserved>.25))return finish('budget_unavailable');
  const number=own.length+1,id=job.id+'.'+number,request=requestFor(job.provider,job.prompt,job.maxTokens),file=path.join(dir,'attempts',id+'.intent.json');
  const intent={id,jobId:job.id,provider:job.provider,phase:job.phase,number,baseUSD:a.base,reservedUSD:a.reserved,request,createdAt:new Date(now()).toISOString()};
  // Durable intent is the only budget ledger. Crash here sacrifices an observation,
  // rather than risking an already charged successful request being submitted twice.
  await writeNew(file,intent);
  let response;const started=now();
  try{response=await send(job,request);}catch(error){response={transportError:true,errorType:error?.name??'Error'};}
  response.receivedAt=new Date(now()).toISOString();response.durationMs=now()-started;
  if(response.status>=200&&response.status<300){try{response.normalized=normalize(job.provider,JSON.parse(response.raw));}catch{response.normalized={usageKnown:false,error:'invalid_provider_envelope'};}}
  await writeNew(file.replace('.intent.json','.response.json'),response);
 }
}
export function smokePass(job,result){
 if(result.status!=='valid'||result.normalized.format!=='native_json')return false;
 const n=result.normalized,expected=job.question==='synthetic'?'512-555-0100':'512-994-9692';
 return n.text.includes(expected)&&n.output<job.maxTokens&&n.model===settings[job.provider].model&&(job.provider!=='claude'||n.thinkingTokens===0);
}
export async function runPhase(dir,phase,approval,options={}){
 const {protocol:p,quote:q}=await verify(dir);validateApproval(approval,q,phase,options.now?.()??Date.now());
 const release=await acquire(dir);
 try{
  const observeJob=job=>observe(dir,job,p,approval,options);
  if(phase==='smoke'){
   for(const job of p.plan.jobs.filter(j=>j.phase==='smoke'))await observeJob(job);
   const checks=await Promise.all(p.plan.jobs.filter(j=>j.phase==='smoke').map(async j=>({jobId:j.id,passed:smokePass(j,await json(path.join(dir,'observations',j.id+'.json')))})));
   if(!await exists(path.join(dir,'smoke-gate.json')))await writeNew(path.join(dir,'smoke-gate.json'),{checks,passed:checks.every(c=>c.passed),createdAt:new Date().toISOString()});
   return {phase,passed:checks.every(c=>c.passed),...spending(await journal(dir))};
  }
  const gate=await maybe(path.join(dir,'smoke-gate.json')),smoke=p.plan.jobs.filter(j=>j.phase==='smoke');
  if(!gate?.passed||smoke.length!==6)throw Error('All six compatibility smoke checks must pass before main execution');
  for(const j of smoke){const r=await maybe(path.join(dir,'observations',j.id+'.json'));if(!r||!smokePass(j,r))throw Error('Stored smoke gate cannot be reproduced');}
  for(const pair of p.plan.pairs)for(const provider of pair.providerOrder){
   const stopFile=path.join(dir,'provider-stops',provider+'.json');if(await exists(stopFile))continue;
   const jobs=pair.jobs.filter(j=>j.provider===provider);
   const states=await Promise.all(jobs.map(j=>maybe(path.join(dir,'observations',j.id+'.json'))));
   const pending=jobs.filter((j,i)=>!states[i]);
   // Ensure both new sides fit before starting a fresh pair. Never spend a stopped
   // provider's allocation on extra observations from another provider.
   if(pending.length===2){const attempts=await journal(dir),need=pending.reduce((s,j)=>s+allowance(j).reserved,0),spent=spending(attempts);if(spent.reservedUSD+need>approval.maxUSD){await writeNew(stopFile,{provider,reason:'pair_preflight_budget',at:new Date().toISOString()});continue;}}
   for(const job of jobs){
    const result=await observeJob(job);
    const folder=path.join(dir,'observations'),all=await Promise.all((await fs.readdir(folder)).filter(f=>f.endsWith('.json')&&!f.startsWith('.pending-')).map(f=>json(path.join(folder,f))));
    const own=all.filter(r=>r.provider===provider&&r.phase!=='smoke').sort((a,b)=>a.finishedAt.localeCompare(b.finishedAt));
    const fatal=['permanent_http_unavailable','usage_unavailable','usage_exceeded_allowance','model_changed','budget_unavailable','deadline_unavailable'].includes(result.status);
    if(fatal||(own.length>=3&&own.slice(-3).every(r=>r.status!=='valid'))){await writeNew(stopFile,{provider,reason:fatal?result.status:'three_consecutive_unavailable_jobs',at:new Date().toISOString()});break;}
   }
  }
  return {phase,...spending(await journal(dir))};
 }finally{await release();}
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [command,...args]=process.argv.slice(2),arg=(key,fallback)=>{const i=args.indexOf('--'+key);return i<0?fallback:args[i+1];},dir=path.resolve(arg('dir',destination));
 if(command==='approve'){
  const {quote}=await verify(dir),scope=arg('scope',''),note=arg('note','');
  if(arg('quote','')!==quote.quoteId||!note||!['smoke','smoke-and-main'].includes(scope)||Date.now()>Date.parse(quote.expiresAt))throw Error('Unexpired quote ID, scope and reference to explicit user approval required');
  await writeNew(path.join(dir,'approvals',Date.now()+'.json'),{quoteId:quote.quoteId,scope,maxUSD:scope==='smoke'?.25:6,approvalNote:note,approvedAt:new Date().toISOString()});
 }else if(command==='recover-lock')await recoverLock(dir);
 else if(['smoke','main'].includes(command)){
  const folder=path.join(dir,'approvals');if(!await exists(folder))throw Error('No spending authorization; no credentials loaded or provider requests made');
  const files=(await fs.readdir(folder)).filter(f=>f.endsWith('.json')).sort();const approval=await json(path.join(folder,files.at(-1)));
  const {quote}=await verify(dir);validateApproval(approval,quote,command);
  const {config}=await import('dotenv');config({quiet:true});
  // Check all required keys before writing any intent. Values are never logged.
  for(const provider of providers)if(!process.env[settings[provider].key])throw Error('Missing credential for '+provider);
  console.log(JSON.stringify(await runPhase(dir,command,approval)));
 }else throw Error('Commands: approve, smoke, main, recover-lock');
}
