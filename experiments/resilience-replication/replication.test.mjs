import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {makePlan,quote,json,writeNew,hash} from './prepare.mjs';
import {providers,requestFor,settings,normalize,parse,allowance,retryDelay} from './models.mjs';
import {observe,journal,spending,runPhase,acquire,validateApproval} from './runner.mjs';
import {aggregate,reviewMetrics,effect} from './analysis.mjs';
const data=await json('output/resilience-authorized-192/inputs.json'),plan=makePlan(data),cost=quote(plan);
const example={answer:'Call 512-994-9692.',recommendations:[],claims:[],unknowns:[]};
function success(provider,answer=example){const text=JSON.stringify(answer);const raw=provider==='openai'?{model:settings[provider].model,status:'completed',output:[{content:[{type:'output_text',text}]}],usage:{input_tokens:10,output_tokens:20}}:provider==='claude'?{model:settings[provider].model,stop_reason:'end_turn',content:[{type:'text',text}],usage:{input_tokens:10,output_tokens:20}}:{modelVersion:settings[provider].model,candidates:[{finishReason:'STOP',content:{parts:[{text}]}}],usageMetadata:{promptTokenCount:10,candidatesTokenCount:20}};return {status:200,raw:JSON.stringify(raw)};}
async function temp(t){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'resilience-repl-test-'));t.after(async()=>{assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));assert.ok(path.basename(dir).startsWith('resilience-repl-test-'));await fs.rm(dir,{recursive:true,force:true});});return dir;}
const approval={approvedAt:new Date().toISOString(),maxUSD:6};
const p={plan:{settings:{maxAttempts:438}},cost};
const job=plan.jobs.find(j=>j.phase==='main'&&j.provider==='openai');

test('same original/optimized evidence and prompts, repeated balanced pairs, early controls, explicit retry cost pool',async()=>{
 assert.equal(plan.jobs.length,414);assert.equal(plan.jobs.filter(j=>j.phase==='main').length,384);assert.equal(plan.jobs.filter(j=>j.phase==='identical').length,24);assert.equal(plan.jobs.filter(j=>j.phase==='smoke').length,6);
 const prior=await json('output/resilience-authorized-192/protocol.json');
 for(const q of data.questions)for(const provider of providers){const pairs=plan.pairs.filter(p=>p.phase==='main'&&p.question===q.id);assert.equal(pairs.length,4);assert.equal(pairs.filter(p=>p.jobs.filter(j=>j.provider===provider)[0].condition==='raw_original').length,2);}
 for(const pair of plan.pairs)for(const provider of providers){const [a,b]=pair.jobs.filter(j=>j.provider===provider);assert.deepEqual(a.sources.map(s=>s.url),b.sources.map(s=>s.url));assert.deepEqual(a.sources.filter(s=>!s.entity.includes('Resilience')),b.sources.filter(s=>!s.entity.includes('Resilience')));if(pair.phase==='identical')assert.equal(a.prompt,b.prompt);}
 for(const j of plan.jobs.filter(j=>j.phase==='main'&&j.repeat<2)){assert.equal(j.prompt,prior.plan.jobs.find(x=>x.question===j.question&&x.condition===j.condition&&x.repeat===j.repeat).prompt);}
 assert.ok(plan.pairs[0].question.startsWith('absent-'));assert.ok(cost.retainedReservationsIncluding24RetriesUSD<6);assert.ok(cost.smokeInitialReservationsUSD<.25);assert.equal(cost.maxAttempts,438);
});

test('native structured output settings, thinking control, symmetric fence parsing and missing usage',()=>{
 assert.deepEqual(requestFor('claude','x').body.thinking,{type:'disabled'});
 assert.equal(requestFor('gemini','x').body.generationConfig.responseMimeType,'application/json');
 for(const provider of providers){const request=requestFor(provider,'x');assert.ok(JSON.stringify(request.body).includes('additionalProperties'));assert.ok(!JSON.stringify(request).includes('web_search'));assert.ok(normalize(provider,JSON.parse(success(provider).raw)).answer);}
 assert.ok(parse('```json\n'+JSON.stringify(example)+'\n```').answer);
 assert.ok(parse('preface '+JSON.stringify(example)).error);assert.ok(parse(JSON.stringify({...example,extra:1})).error);
 assert.equal(normalize('gemini',{candidates:[{finishReason:'STOP'}],usageMetadata:{promptTokenCount:10}}).usageKnown,false);
 assert.equal(normalize('claude',{content:[],stop_reason:'max_tokens',usage:{input_tokens:10,output_tokens:2048}}).complete,false);
 assert.equal(retryDelay(1,'120'),null);assert.equal(retryDelay(2,'1'),8000);
});

test('bounded explicit transient retries retain reservations and never resend a completed observation',async t=>{
 const dir=await temp(t);let calls=0;
 const send=async()=>++calls<3?{status:503,raw:'{"error":"busy"}'}:success('openai');
 const r=await observe(dir,job,p,approval,{send,sleep:async()=>{}});assert.equal(r.status,'valid');assert.equal(calls,3);
 await observe(dir,job,p,approval,{send});assert.equal(calls,3);
 const ledger=spending(await journal(dir));assert.equal(ledger.attempts,3);assert.equal(ledger.unknownBillingAttempts,2);assert.ok(Math.abs(ledger.reservedUSD-3*allowance(job).reserved)<1e-10);
});

test('crash intent and transport timeouts are unavailable and not replayed on resume',async t=>{
 const dir=await temp(t);let calls=0;const send=async()=>{calls++;throw new Error('timeout');};
 const r=await observe(dir,job,p,approval,{send});assert.equal(r.status,'ambiguous_unavailable');await observe(dir,job,p,approval,{send});assert.equal(calls,1);
 const next={...job,id:job.id+'-crash'},a=allowance(next);
 await writeNew(path.join(dir,'attempts',next.id+'.1.intent.json'),{id:next.id+'.1',jobId:next.id,provider:next.provider,phase:next.phase,number:1,reservedUSD:a.reserved,baseUSD:a.base});
 assert.equal((await observe(dir,next,p,approval,{send})).status,'ambiguous_unavailable');assert.equal(calls,1);
});

test('durable success after a crash is recovered without a second send',async t=>{
 const dir=await temp(t),a=allowance(job);let calls=0;
 await writeNew(path.join(dir,'attempts',job.id+'.1.intent.json'),{id:job.id+'.1',jobId:job.id,provider:job.provider,phase:job.phase,number:1,reservedUSD:a.reserved,baseUSD:a.base});
 await writeNew(path.join(dir,'attempts',job.id+'.1.response.json'),{...success('openai'),receivedAt:new Date().toISOString(),normalized:normalize('openai',JSON.parse(success('openai').raw))});
 assert.equal((await observe(dir,job,p,approval,{send:async()=>{calls++;return success('openai');}})).status,'valid');assert.equal(calls,0);
});

test('malformed/incomplete successes are not repaired; retry pool and budget apply across jobs',async t=>{
 const dir=await temp(t);let calls=0;
 const invalid=success('openai');const raw=JSON.parse(invalid.raw);raw.output[0].content[0].text='partial {';invalid.raw=JSON.stringify(raw);
 assert.equal((await observe(dir,job,p,approval,{send:async()=>{calls++;return invalid;}})).status,'invalid_output');assert.equal(calls,1);
 const low={...job,id:job.id+'-budget'};assert.equal((await observe(dir,low,p,{...approval,maxUSD:0},{send:async()=>{calls++;return success('openai');}})).status,'budget_unavailable');assert.equal(calls,1);
 const bigRetry=await temp(t);for(let i=0;i<8;i++)await writeNew(path.join(bigRetry,'attempts','prior'+i+'.2.intent.json'),{jobId:'prior'+i,id:'prior'+i+'.2',provider:'openai',phase:'main',number:2,reservedUSD:.001});
 calls=0;const r=await observe(bigRetry,job,p,approval,{send:async()=>{calls++;return {status:503,raw:'busy'};},sleep:async()=>{}});assert.equal(r.status,'retry_pool_exhausted');assert.equal(calls,1);
});

test('authorization is mandatory, live locks exclude a second runner',async t=>{
 assert.throws(()=>validateApproval(null,{quoteId:'q'},'smoke'),/approval/i);
 const q={quoteId:'q',expiresAt:new Date(Date.now()+86400000).toISOString()},a={...approval,quoteId:'q',approvalNote:'test',scope:'smoke',maxUSD:.25};assert.throws(()=>validateApproval(a,q,'main'),/Smoke-only/);
 const dir=await temp(t),release=await acquire(dir);await assert.rejects(acquire(dir),/EEXIST/);await release();
 const r=spawnSync(process.execPath,['experiments/resilience-replication/runner.mjs','smoke','--dir',dir],{encoding:'utf8'});assert.notEqual(r.status,0);assert.match(r.stderr,/No spending authorization/);assert.equal((await fs.readdir(dir)).length,0);
});

test('journal publication is atomic and cannot overwrite an existing record',async t=>{
 const dir=await temp(t),file=path.join(dir,'atomic.json');
 const writes=await Promise.allSettled([writeNew(file,{value:'first'}),writeNew(file,{value:'second'})]);
 assert.equal(writes.filter(r=>r.status==='fulfilled').length,1);assert.ok(['first','second'].includes((await json(file)).value));
 assert.deepEqual(await fs.readdir(dir),['atomic.json']);
});

test('smoke gate precedes main; permanent Claude failure does not stop other providers',async t=>{
 const dir=await temp(t),mini={...plan,pairs:plan.pairs.slice(0,1),jobs:[...plan.jobs.filter(j=>j.phase==='smoke'),...plan.pairs[0].jobs]};
 const protocol={plan:mini,cost,codeHashes:{},inputsHash:hash(JSON.stringify(data)),originalPreservationManifestHash:hash('{}')},q={quoteId:hash(JSON.stringify(protocol)),expiresAt:new Date(Date.now()+86400000).toISOString()};
 await writeNew(path.join(dir,'protocol.json'),protocol);await writeNew(path.join(dir,'quote.json'),q);await writeNew(path.join(dir,'preservation-manifest.json'),{});await writeNew(path.join(dir,'inputs.json'),data);
 const a={...approval,quoteId:q.quoteId,scope:'smoke-and-main',approvalNote:'mock testing only'},sent=[];
 const send=async j=>{sent.push(j);if(j.phase==='main'&&j.provider==='claude')return {status:400,raw:'invalid parameter'};return success(j.provider,{...example,answer:j.question==='synthetic'?'512-555-0100':'512-994-9692'});};
 await assert.rejects(runPhase(dir,'main',a,{send}),/six compatibility/);assert.equal(sent.length,0);
 assert.equal((await runPhase(dir,'smoke',a,{send})).passed,true);
 await runPhase(dir,'main',a,{send});assert.equal(sent.filter(j=>j.phase==='main'&&j.provider==='openai').length,2);assert.equal(sent.filter(j=>j.phase==='main'&&j.provider==='gemini').length,2);assert.equal(sent.filter(j=>j.phase==='main'&&j.provider==='claude').length,1);
 const count=sent.length;await runPhase(dir,'main',a,{send});assert.equal(sent.length,count);
});

const review=(recommended=false)=>({complete:true,reviewerId:'reviewer-1',rationale:'semantic evidence review',targetRecommended:recommended,targetCited:true,entityRecognized:true,factualExtractionCorrect:true,geographicAccuracy:true,appropriateUncertainty:true,claims:[{support:'supported',rationale:'faithful paraphrase'}],answerOnlyClaims:[]});
test('semantic paraphrases are accepted; uncertain claims unavailable; pooled analysis never uses unmatched pairs',()=>{
 const r=review();assert.equal(reviewMetrics(r).unsupportedClaims,0);r.claims.push({support:'uncertain',rationale:'insufficient context'});assert.equal(reviewMetrics(r).unsupportedClaims,null);
 const rec=plan.pairs.find(p=>p.phase==='main'&&p.question==='ac');
 const records=rec.jobs.map(j=>({jobId:j.id,status:'valid',review:review(j.condition==='raw_optimized')}));
 let s=aggregate({...plan,jobs:rec.jobs,pairs:[rec]},data.questions,records);assert.equal(s.effects.find(e=>e.provider==='pooledComparable'&&e.metric==='recommendation').deltaPercentagePoints,100);
 records.at(-1).status='incomplete';s=aggregate({...plan,jobs:rec.jobs,pairs:[rec]},data.questions,records);assert.equal(s.effects.find(e=>e.provider==='pooledComparable'&&e.metric==='recommendation').pairedObservations,0);assert.equal(s.effects.find(e=>e.provider==='openai'&&e.metric==='recommendation').pairedObservations,1);
 assert.equal(s.groups.find(g=>g.provider===records.at(-1).jobId.split('-').at(-2)&&g.condition===rec.jobs.at(-1).condition&&g.metric==='recommendation')?.observed,0);
 const e=effect([{question:'a',original:0,optimized:1,delta:1},{question:'a',original:0,optimized:1,delta:1},{question:'b',original:1,optimized:0,delta:-1}]);assert.equal(e.deltaPercentagePoints,0);assert.equal(e.originalMean,.5);assert.equal(e.optimizedMean,.5);
});
