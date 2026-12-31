import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {metrics,rank,shuffle,scoreAnswer,prompt,questions,qrelsFor} from './core.mjs';
import {prepare,local,plan,report} from './benchmark.mjs';
import {estimate,requestFor,responseFor} from './providers.mjs';

test('retrieval denominators, ranking gains and absent questions',()=>{
 const r=[{id:'b',score:2},{id:'a',score:1},{id:'c',score:0}];
 const m=metrics(r,{a:3,b:1},1);assert.equal(m.recall,.5);assert.equal(m.rr,1);assert.equal(m.ndcg,1/7);
 assert.equal(metrics(r,{},3).recall,null);assert.equal(metrics(r,{c:3},3).rr,0);
 const docs=[{id:'a',text:'Heater repair'},{id:'b',text:'AC maintenance'}];assert.equal(rank('furnace fix',docs,true)[0].id,'a');assert.equal(rank('furnace fix',docs,false)[0].score,0);
});
test('ordering is reproducible and prompts disclose no condition',()=>{
 const docs=Array.from({length:6},(_,i)=>({id:String(i),url:'https://example.org/'+i,entity:'X',text:'facts'}));
 assert.deepEqual(shuffle(docs,22),shuffle(docs,22));assert.notDeepEqual(shuffle(docs,22),shuffle(docs,23));
 const p=prompt(questions[0],docs,22);assert.ok(!/treatment|optimized|control|experimental condition/.test(p.prompt));assert.equal(p.sources.length,6);
});
test('unsupported claims, borrowed competitor evidence and invalid citations are flagged',()=>{
 const s=[{id:'S1',entity:'Resilience',text:'Resilience phone 512-994-9692.'},{id:'S2',entity:'Competitor',text:'Guaranteed Dallas service for $85.'}];
 const a={answer:'Call Resilience',recommendations:[{name:'Resilience',sourceIds:['bogus']}],claims:[{entity:'Resilience',field:'phone',value:'512-994-9692',quote:s[0].text,sourceIds:['S1']},{entity:'Resilience',field:'geography',value:'Dallas',quote:s[1].text,sourceIds:['S2']},{entity:'Resilience',field:'fee',value:'$85',quote:s[1].text,sourceIds:['S2']}],unknowns:[]};
 const result=scoreAnswer(JSON.stringify(a),questions.at(-1),s);assert.equal(result.supportedClaims,1);assert.equal(result.flaggedClaims.length,2);assert.equal(result.recommendationCited,false);assert.equal(result.appropriateUncertainty,false);
 assert.equal(scoreAnswer('{}',questions[0],s).valid,false);
 assert.equal(scoreAnswer('null',questions[0],s).valid,false);
 assert.equal(scoreAnswer(JSON.stringify({...a,claims:[null]}),questions[0],s).valid,false);
 assert.equal(scoreAnswer(JSON.stringify({answer:'Unknown',recommendations:[],claims:[],unknowns:['not established']}),questions.at(-1),s).appropriateUncertainty,true);
});
test('all three provider requests are tool-free and usage includes Gemini thoughts',()=>{
 for(const p of ['openai','claude','gemini']){const r=requestFor(p,'model','question',900);assert.ok(!JSON.stringify(r.body).includes('web_search'));assert.ok(!JSON.stringify(r.body).includes('google_search'));assert.equal(r.headers[r.keyHeader],undefined);}
 assert.equal(responseFor('gemini',{usageMetadata:{promptTokenCount:10,candidatesTokenCount:3,thoughtsTokenCount:7}}).output,10);
});
test('fixture replay preserves facts, peers, negative control and paired source ordering',async()=>{
 const fetchBefore=globalThis.fetch;globalThis.fetch=()=>{throw Error('Offline test forbids network');};
 try{
  const d=await prepare(),r=local(d),p=plan(d);
  assert.ok(report(d,r).includes('Absolute document retrieval means'));
  assert.equal(d.corpus.control.visible.find(x=>x.id==='home').text,d.corpus.only_entity.visible.find(x=>x.id==='home').text);
  assert.ok(d.corpus.control.enriched[0].text.includes('"name":"Resilience"'));
  assert.ok(d.corpus.only_entity.enriched[0].text.includes('"name":"Resilience Heating and Cooling, LLC"'));
  const coverage=questions.find(q=>q.id==='coverage');
  assert.equal(qrelsFor(coverage,d.corpus.control.enriched).contact,undefined);
  assert.equal(qrelsFor(coverage,d.corpus.only_metadata.enriched).contact,2);
  assert.equal(r.denominators.answerable,12);assert.equal(r.denominators.absent,4);
  for(const [key,c]of Object.entries(d.corpus))for(const channel of ['visible','enriched'])assert.deepEqual(c[channel].filter(x=>x.id.startsWith('peer-')),d.corpus.control[channel].filter(x=>x.id.startsWith('peer-')),key);
  for(const c of r.comparisons.filter(c=>c.condition==='negative_identical'))for(const metric of ['recallAt3','mrr','ndcgAt3','passageHitAt3'])assert.equal(c[metric].mean,0);
  for(const j of p.jobs.filter(j=>j.condition==='control')){const other=p.jobs.find(x=>x.condition==='treatment'&&x.question===j.question&&x.repeat===j.repeat);assert.deepEqual(j.sources.map(s=>s.url),other.sources.map(s=>s.url));}
  assert.equal(p.jobs.length,64);assert.equal(estimate(p,{maxUSD:2,providers:Object.fromEntries(p.settings.providers.map(p=>[p,{model:'test',inputPerMillion:.1,outputPerMillion:.5}]))}).calls,192);
 }finally{globalThis.fetch=fetchBefore;}
});
test('paid command refuses to execute without explicit authorization',()=>{
 const r=spawnSync(process.execPath,['experiments/resilience-aeo/cli.mjs','paid'],{encoding:'utf8'});assert.notEqual(r.status,0);
});
