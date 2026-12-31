import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {prompt,shuffle} from '../../output/resilience-authorized-192/frozen-code/core.mjs';
import {providers,settings,allowance} from './models.mjs';
export const home=path.dirname(fileURLToPath(import.meta.url));
export const destination=path.resolve('output/resilience-replication-v2');
export const hash=x=>createHash('sha256').update(x).digest('hex');
export const json=async f=>JSON.parse(await fs.readFile(f,'utf8'));
export async function writeNew(file,value){
 await fs.mkdir(path.dirname(file),{recursive:true});
 const pending=path.join(path.dirname(file),'.pending-'+randomUUID()),h=await fs.open(pending,'wx');
 try{
  try{await h.writeFile(typeof value==='string'?value:JSON.stringify(value,null,2)+'\n');await h.sync();}finally{await h.close();}
  // Atomic, no-overwrite publication on the same filesystem (including NTFS).
  // A crash before link leaves only an ignored partial .pending file. A crash
  // after link leaves a complete intent/response, never a half-written JSON file.
  await fs.link(pending,file);
 }finally{await fs.unlink(pending).catch(e=>{if(e.code!=='ENOENT')throw e;});}
}
export async function filesUnder(dir){const entries=await fs.readdir(dir,{withFileTypes:true});return (await Promise.all(entries.map(e=>e.isDirectory()?filesUnder(path.join(dir,e.name)):path.join(dir,e.name)))).flat();}
export async function fingerprints(){
 const roots=['experiments/resilience-aeo','output/resilience-authorized-192','output/resilience-benchmark'];
 const files=(await Promise.all(roots.map(filesUnder))).flat(),result={};
 for(const f of files)result[path.resolve(f)]=hash(await fs.readFile(f));return result;
}
export function makePlan(data){
 const seed=20261222,jobs=[],pairs=[];
 const make=(q,condition,repeat,phase='main',copy=0)=>{
  const inputCondition=phase==='identical'?'raw_original':condition;
  const p=prompt(q,data.corpus[inputCondition].enriched,seed+repeat*100+data.questions.indexOf(q),24000);
  return {phase,question:q.id,condition,repeat,copy,sources:p.sources,prompt:p.prompt,maxTokens:phase==='smoke'&&q.id==='synthetic'?512:2048};
 };
 function addPair(a,b){const pairId=hash(JSON.stringify([a.phase,a.question,a.repeat])).slice(0,20);pairs.push({id:pairId,phase:a.phase,question:a.question,repeat:a.repeat,providerOrder:shuffle(providers,seed+pairs.length),jobs:providers.flatMap(provider=>[a,b].map((j,side)=>({...j,provider,pairId,id:pairId+'-'+provider+'-'+side,side})))});}
 for(let repeat=0;repeat<4;repeat++){
  const negatives=shuffle(data.questions.filter(q=>q.type==='absent'),seed+repeat),answerable=shuffle(data.questions.filter(q=>q.type!=='absent'),seed+repeat);
  const order=negatives.flatMap((q,i)=>[q,...answerable.slice(i*3,i*3+3)]);
  for(const q of order){const a=make(q,'raw_original',repeat),b=make(q,'raw_optimized',repeat);addPair(...((data.questions.indexOf(q)+repeat)%2?[b,a]:[a,b]));}
  const q=data.questions.find(q=>q.id===['ac','phone','coverage','absent-geo'][repeat]);addPair(make(q,'identical_a',0,'identical',0),make(q,'identical_b',0,'identical',1));
 }
 const tiny={id:'synthetic',text:'What phone number does Example HVAC list?',type:'extraction'};
 const docs=[{id:'synthetic',entity:'Example HVAC',url:'https://example.invalid/',text:'Example HVAC serves Austin, Texas. Phone: 512-555-0100. AC repair is offered.'}];
 for(const provider of providers){
  const short=prompt(tiny,docs,seed,24000);jobs.push({phase:'smoke',provider,id:'smoke-'+provider+'-synthetic',question:'synthetic',condition:'synthetic',repeat:0,maxTokens:512,...short});
  jobs.push({...make(data.questions.find(q=>q.id==='phone'),'raw_original',0,'smoke'),provider,id:'smoke-'+provider+'-full-context'});
 }
 return {jobs:jobs.concat(pairs.flatMap(p=>p.jobs)),pairs,smoke:jobs.map(j=>j.id),settings:{providers,repetitions:4,mainRequests:384,identicalRequests:24,smokeRequests:6,maxRetriesPerJob:2,maxExtraAttemptsPerProvider:8,maxAttempts:438,maxOutputTokens:2048,maxUSD:6,smokeMaxUSD:.25,timeoutMs:120000,deadlineHours:24,seed}};
}
export function quote(plan){
 const byProvider={};
 for(const provider of providers){const jobs=plan.jobs.filter(j=>j.provider===provider),rate=settings[provider],base=jobs.reduce((s,j)=>s+allowance(j).base,0),max= Math.max(...jobs.map(j=>allowance(j).reserved));
  const expected=jobs.reduce((s,j)=>{const a=allowance(j);return s+((a.input-4096)/3*rate.input+512*rate.input+Math.min(j.maxTokens,768)*rate.output)/1e6;},0);
  byProvider[provider]={model:rate.model,logicalRequests:jobs.length,expectedScenarioUSD:expected,baseAllowanceUSD:base,retainedReservationsUSD:2*base,retryReservationUSD:max*8,providerCeilingUSD:Math.ceil((2*base+max*8)*100)/100};
 }
 const values=Object.values(byProvider),reserved=values.reduce((s,v)=>s+v.retainedReservationsUSD+v.retryReservationUSD,0),expected=values.reduce((s,v)=>s+v.expectedScenarioUSD,0);
 const smoke=plan.jobs.filter(j=>j.phase==='smoke').reduce((s,j)=>s+allowance(j).reserved,0);
 if(reserved>6||smoke>.25)throw Error('Proposed ceilings cannot cover frozen allocation');
 return {byProvider,expectedNoRetryUSD:expected,expectedWithRetryContingencyUSD:expected*1.06,conservativeNoRetryUSD:values.reduce((s,v)=>s+v.baseAllowanceUSD,0),retainedReservationsIncluding24RetriesUSD:reserved,smokeInitialReservationsUSD:smoke,ceilingUSD:6,smokeCeilingUSD:.25,logicalRequests:plan.jobs.length,maxAttempts:438,ratesVerifiedAt:'2026-12-22',rates:settings,assumptions:'Expected scenario: request UTF-8 bytes/3 plus 512 input framing tokens and 768 output tokens (512 for short smoke), uncached standard rates, plus 6% contingency. Not a tokenizer measurement or invoice. Reservations: one token per request-body byte + 4096 input framing + output cap, doubled, including schema; 8 maximum-cost extra attempts per provider. All attempts retain reservations; unknown usage is not zero cost.'};
}
export async function prepare(dir=destination){
 // Refuse overwrites: each reviewed protocol version has a separate directory.
 await fs.mkdir(dir,{recursive:false});
 const prior=await json('output/resilience-authorized-192/protocol.json'),data=await json('output/resilience-authorized-192/inputs.json');
 const plan=makePlan(data),cost=quote(plan),codeFiles=(await filesUnder(home)).filter(f=>!f.endsWith('.test.mjs')),codeHashes={};
 for(const f of codeFiles){const relative=path.relative(home,f);codeHashes[relative]=hash(await fs.readFile(f));await writeNew(path.join(dir,'frozen-code',relative),await fs.readFile(f));}
 const preserved=await fingerprints();
 const protocol={version:2,status:'AWAITING_EXPLICIT_SPENDING_APPROVAL',createdAt:new Date().toISOString(),quoteExpiresAt:new Date(Date.now()+86400000).toISOString(),originalProtocolHash:hash(JSON.stringify(prior)),originalPreservationManifestHash:hash(JSON.stringify(preserved)),plan,cost,codeHashes,analysisRubric:await fs.readFile(path.join(home,'PROTOCOL.md'),'utf8'),originalLimitations:prior.design.limitations,limitations:'Single business, five recommendation questions, first-party historical evidence, raw package source-fact differences and 4000-character document truncation remain. Four repeats improve repeatability, not independent question/business breadth. No live-search claims. Original pilot excluded from replication analysis.'};
 protocol.inputsHash=hash(JSON.stringify(data));
 protocol.runtime={node:process.version,platform:process.platform,packageLockHash:hash(await fs.readFile('package-lock.json'))};
 const quoteId=hash(JSON.stringify(protocol));
 await writeNew(path.join(dir,'preservation-manifest.json'),preserved);
 await writeNew(path.join(dir,'inputs.json'),data);
 await writeNew(path.join(dir,'protocol.json'),protocol);
 await writeNew(path.join(dir,'quote.json'),{quoteId,...cost,expiresAt:protocol.quoteExpiresAt});
 await writeNew(path.join(dir,'PROTOCOL.md'),protocol.analysisRubric);
 const proposal=['# Proposed replication: approval required','',`Quote ID: ${quoteId}`,`Quote valid until ${protocol.quoteExpiresAt}. No paid compatibility tests or replication calls have been made.`, '',`Proposed ceiling **$6.00 total**, including **$0.25 maximum for smoke tests**, 384 main observations, 24 identical-input observations, six smoke observations, and at most 24 extra retry attempts (438 attempts maximum). Main execution is gated on all six smoke checks passing.`,`Expected scenario $${cost.expectedNoRetryUSD.toFixed(3)} before retries, $${cost.expectedWithRetryContingencyUSD.toFixed(3)} with 6% contingency. Conservative no-retry allowance $${cost.conservativeNoRetryUSD.toFixed(3)}; doubled retained reservations including the complete retry pool $${cost.retainedReservationsIncluding24RetriesUSD.toFixed(3)}.`, '', '| Provider | Main | Identical | Smoke | Expected USD, no retries | Provider reservation cap USD |','|---|---:|---:|---:|---:|---:|',...providers.map(p=>`| ${p} / ${settings[p].model} | 128 | 8 | 2 | ${cost.byProvider[p].expectedScenarioUSD.toFixed(3)} | ${cost.byProvider[p].providerCeilingUSD.toFixed(2)} |`),'',cost.assumptions,'','Review PROTOCOL.md for metrics, missingness, review, retries and stopping rules. The scope of approval may be smoke-only ($0.25) or smoke plus replication ($6 total). Passing smoke does not authorize main execution under smoke-only approval. Failed smoke requires a new reviewed version; no automatic configuration search.','', 'To record approval AFTER explicit user authorization:','', '```powershell',`node experiments/resilience-replication/runner.mjs approve --quote ${quoteId} --scope smoke-and-main --note "Reference to explicit user approval"`,'node experiments/resilience-replication/runner.mjs smoke','node experiments/resilience-replication/runner.mjs main','```','','The approve command is an audit mechanism, not permission for an agent to grant itself spending authorization. A normal resume uses the same smoke/main command and authorization; it does not reset counts or spending. Ambiguous sends are never automatically replayed.'].join('\n');
 await writeNew(path.join(dir,'PROPOSAL.md'),proposal+'\n');
 console.log(JSON.stringify({directory:dir,quoteId,cost}));return protocol;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await prepare();
