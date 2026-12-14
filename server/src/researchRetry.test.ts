import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {createApp} from './app.js';
import {discoverBusinesses} from './discovery.js';
import {db} from './db.js';
import {ProviderError} from './intelligenceProviders.js';

test('Home displays saved failures, retries only after a fresh estimate approval, and retains all retry reservations',async t=>{
  let calls=0;
  process.env.OPENAI_API_KEY='fixture-no-live-access';
  const app=createApp(undefined,(raw,_deps,reserved)=>discoverBusinesses(raw,{
    transport:async()=>({status:200,headers:{},body:'<body>Fixture Roofing</body>'}),
    search:async()=>{
      calls++;
      if(calls===1)throw new ProviderError('insufficient_credits','OpenAI API credits exhausted. Check API billing before retrying.');
      return {model:'gpt-6-luna',complete:true,searches:1,answer:JSON.stringify({businesses:[]}),citations:[],sources:['https://directory.example/'],input:100,output:10,reported:null};
    }
  },reserved));
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  t.after(()=>{server.close();server.closeAllConnections();db.close();delete process.env.OPENAI_API_KEY;});
  const root='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api';
  const call=async(path:string,body?:unknown)=>{
    const response=await fetch(root+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    return {...await response.json(),httpStatus:response.status};
  };
  const wait=async(id:string,phase:string)=>{for(let n=0;n<100;n++){const o=await call('/research/'+id);if(o.phase===phase)return o;await new Promise(r=>setTimeout(r,5));}throw new Error('Operation did not reach '+phase);};
  const op=await call('/research',{kind:'find',industry:'Roofing',location:'Austin, Texas',maxBudget:.10}),url='/research/'+op.id;
  const firstQuote=await call(url+'/estimate',{});assert.equal(firstQuote.maxSearchCalls,3);
  await call(url+'/approve',{approved:true,token:firstQuote.token});
  const failed=await wait(op.id,'interrupted');assert.equal(failed.discoveryDiagnostics.category,'insufficient_credits');assert.match(failed.error,/billing/);assert.equal(calls,1);
  assert.equal((await call(url+'/retry',{})).phase,'discovery_approval');assert.equal(calls,1);
  const retry=await call(url+'/estimate',{});assert.ok(retry.estimate>0);assert.notEqual(retry.token,firstQuote.token);
  assert.equal((await call(url+'/approve',{approved:true,token:firstQuote.token})).httpStatus,400);assert.equal(calls,1);
  await call(url+'/approve',{approved:true,token:retry.token});
  const empty=await wait(op.id,'discovery_empty');assert.equal(calls,2);assert.equal(empty.results.length,0);assert.equal(empty.discoveryDiagnostics.category,'empty_results');assert.match(empty.error,/empty business list/);
  assert.equal(empty.discoveryRuns.length,2);assert.ok(Math.abs(empty.committed-firstQuote.estimate-retry.estimate)<.000001);
  await call(url+'/retry',{});const third=await call(url+'/estimate',{});assert.equal(third.allowed,false,'research budget includes all prior failed/empty attempts');
  assert.equal((await call(url+'/approve',{approved:true,token:third.token})).httpStatus,400);assert.equal(calls,2);
});
