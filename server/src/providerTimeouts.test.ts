import test from 'node:test';
import assert from 'node:assert/strict';
import {ProviderError,providerFailure,requestSearch} from './intelligenceProviders.js';
import {providerTimeoutMs,withProviderTimeout,isProviderTimeout} from './providerTimeouts.js';
import {requestAnalysis} from './optimization.js';

test('provider deadlines are stage specific, configurable and validated',()=>{
  const envs=['PRISM_DISCOVERY_TIMEOUT_MS','PRISM_VISIBILITY_TIMEOUT_MS','PRISM_ANALYSIS_TIMEOUT_MS'];
  const before=envs.map(k=>process.env[k]);
  try{
    envs.forEach(k=>delete process.env[k]);
    assert.equal(providerTimeoutMs('discovery'),300000);assert.equal(providerTimeoutMs('visibility'),120000);assert.equal(providerTimeoutMs('analysis'),180000);
    process.env.PRISM_DISCOVERY_TIMEOUT_MS='420000';assert.equal(providerTimeoutMs('discovery'),420000);
    for(const invalid of ['-1','0','999','NaN','3000.5','1800001']){process.env.PRISM_DISCOVERY_TIMEOUT_MS=invalid;assert.throws(()=>providerTimeoutMs('discovery'),/must be an integer/);}
  }finally{envs.forEach((k,i)=>{if(before[i]===undefined)delete process.env[k];else process.env[k]=before[i];});}
});

test('timeout classification covers transport and response-body deadlines without swallowing other provider errors',async()=>{
  for(const stage of ['discovery','visibility','analysis'] as const){
    await assert.rejects(withProviderTimeout(stage,async()=>{throw new DOMException('The operation was aborted due to timeout','TimeoutError');}),e=>{
      assert.ok(e instanceof ProviderError);assert.equal(e.category,'provider_timeout');assert.equal(e.response?.completionUncertain,true);assert.match(e.message,/reservation is retained/);return true;
    });
  }
  assert.equal(isProviderTimeout(new TypeError('fetch failed',{cause:{code:'UND_ERR_HEADERS_TIMEOUT'}})),true);
  const network=new TypeError('fetch failed',{cause:{code:'ECONNREFUSED'}});
  await assert.rejects(withProviderTimeout('discovery',async()=>{throw network;}),e=>e===network);
  for(const category of ['policy_rejection','invalid_credentials','provider_configuration']){
    const original=new ProviderError(category,'Original provider decision');await assert.rejects(withProviderTimeout('discovery',async()=>{throw original;}),e=>e===original);
  }
  assert.equal(providerFailure(504).category,'provider_timeout');assert.equal(providerFailure(408).response?.completionUncertain,true);
});

test('real search and evidence adapters use the configured deadline and classify body-read timeouts without paid requests',async t=>{
  process.env.OPENAI_API_KEY='fixture-no-live-access';t.after(()=>delete process.env.OPENAI_API_KEY);
  const deadlines:number[]=[];const actualTimeout=AbortSignal.timeout;
  t.mock.method(AbortSignal,'timeout',(ms:number)=>{deadlines.push(ms);return actualTimeout(ms);});
  t.mock.method(globalThis,'fetch',async()=>new Response(new ReadableStream({start(controller){controller.error(new DOMException('The operation was aborted due to timeout','TimeoutError'));}})));
  for(const request of [()=>requestSearch('openai','fixture','Public business research',100,true),()=>requestSearch('openai','fixture','Public business research',100),()=>requestAnalysis('fixture','Saved public evidence',100)]){
    await assert.rejects(request(),e=>e instanceof ProviderError&&e.category==='provider_timeout');
  }
  assert.deepEqual(deadlines,[300000,120000,180000]);
});
