import test from 'node:test';
import assert from 'node:assert/strict';
import {providerFailure,providerFailureDetails,normalizeProviderFailure} from './intelligenceProviders.js';

test('reported prompt rejection is a safety decision, with its original diagnostics and stage',()=>{
  const message='Invalid prompt: your prompt was flagged as potentially violating our usage policy.';
  for(const code of [null,'content_policy_violation']){
    const details=providerFailureDetails(new Response('',{status:400,headers:{'x-request-id':'req_policy'}}),{error:{message,code,type:'invalid_request_error'}});
    const error=providerFailure(400,details.code??undefined,details,'Business discovery');
    assert.equal(error.category,'policy_rejection');assert.equal(error.response?.providerError?.message,message);
    assert.equal(error.response?.providerError?.code,code);assert.equal(error.response?.providerError?.requestId,'req_policy');
    assert.equal(error.response?.stage,'Business discovery');assert.match(error.message,/skip this task/);
    assert.doesNotMatch(error.message,/preset|configuration|retry/i);
    for(const record of [{category:'provider_configuration',providerError:details},{category:'provider_configuration',response:{apiSucceeded:false,providerError:details}}]){
      const recovered=normalizeProviderFailure(record,'Business discovery') as Record<string,any>;
      assert.equal(recovered.category,'policy_rejection');assert.equal(recovered.providerError.requestId,'req_policy');assert.match(recovered.message,/policy reasons/);
    }
  }
});

test('400 classification needs evidence of configuration problems; other HTTP failures stay distinct',()=>{
  const classify=(status:number,code?:string,message?:string)=>providerFailure(status,code,providerFailureDetails(new Response('',{status}),{error:{code,message}})).category;
  assert.equal(classify(400),'malformed_request');
  assert.equal(classify(400,'invalid_json'),'malformed_request');
  assert.equal(classify(400,'unsupported_tool'),'provider_configuration');
  assert.equal(classify(400,undefined,'This model does not support the tool'),'provider_configuration');
  assert.equal(classify(404,'model_not_found'),'unsupported_model');
  assert.equal(classify(404),'api_failure');assert.equal(classify(500),'api_failure');
  assert.equal(classify(401),'invalid_credentials');assert.equal(classify(402),'insufficient_credits');
  assert.equal(classify(429,'rate_limit_exceeded'),'rate_limit');
});

function failure(code:string|null,type='insufficient_quota',message='Fixture provider error',headers:Record<string,string>={}){
  const response=new Response('',{status:429,headers});
  const details=providerFailureDetails(response,{error:{code,type,message}});
  return {details,error:providerFailure(429,details.code??undefined,details)};
}
test('429 credit, spend and usage errors give the specific account action instead of a wait-and-retry instruction',()=>{
  const credit=failure('credit_balance_exhausted');assert.equal(credit.error.category,'insufficient_credits');assert.match(credit.error.message,/prepaid credits/);
  for(const [code,scope] of [['organization_spend_limit_exceeded','organization'],['project_spend_limit_exceeded','project'],['api_key_spend_limit_exceeded','API key']]){
    const {error}=failure(code);assert.equal(error.category,'spend_limit');assert.ok(error.message.includes(scope+' spending limit'));assert.match(error.message,/Changing Prism budgets will not/);
  }
  const usage=failure('organization_usage_limit_exceeded');assert.equal(usage.error.category,'usage_limit');assert.match(usage.error.message,/higher approved usage limit/);
  for(const code of ['insufficient_quota',null]){const {error}=failure(code);assert.equal(error.category,'insufficient_credits');assert.match(error.message,/Waiting alone may not resolve/);}
});
test('real throttling retains retry timing and request/token limits; unknown 429 causes remain unknown',()=>{
  const {error,details}=failure('rate_limit_exceeded','rate_limit_error','Token rate limit reached',{'retry-after':'12.5','x-request-id':'req_fixture','x-ratelimit-limit-tokens':'10000','x-ratelimit-remaining-tokens':'0','x-ratelimit-reset-tokens':'13s'});
  assert.equal(error.category,'rate_limit');assert.match(error.message,/at least 13 seconds/);assert.equal(details.retryAfterSeconds,13);
  assert.equal(details.requestId,'req_fixture');assert.equal(details.rateLimits['x-ratelimit-remaining-tokens'],'0');
  assert.equal(failure('slow_down','rate_limit_error').error.category,'rate_limit');
  assert.equal(failure(null,'unknown_error').error.category,'unknown_429');
  assert.match(failure('unrecognized_future_code','unknown_error').error.message,/specific cause is unknown/);
  const dated=providerFailureDetails(new Response('',{status:429,headers:{'retry-after':'Mon, 14 Dec 2026 12:00:30 GMT'}}),{},Date.parse('2026-12-14T12:00:00Z'));
  assert.equal(dated.retryAfterSeconds,30);
  for(const retry of ['invalid','-2',''])assert.equal(providerFailureDetails(new Response('',{status:429,headers:{'retry-after':retry}}),{}).retryAfterSeconds,null);
});
test('provider diagnostics redact credentials and retain only allowlisted response details',()=>{
  const previous=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='fixture-credential-must-stay-secret';
  try{
    const {details,error}=failure('rate_limit_exceeded','rate_limit_error','Key '+process.env.OPENAI_API_KEY+' and sk-proj-fake-secret plus Bearer unexpected-token',{'authorization':'Bearer must-not-save','set-cookie':'secret-cookie','x-request-id':'req_safe'});
    const saved=JSON.stringify({details,message:error.message});
    for(const secret of [process.env.OPENAI_API_KEY,'sk-proj-fake-secret','unexpected-token','must-not-save','secret-cookie'])assert.equal(saved.includes(secret),false);
    assert.match(saved,/redacted/);assert.equal(Object.keys(details.rateLimits).length,0);
  }finally{if(previous===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=previous;}
});
