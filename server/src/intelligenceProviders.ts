import './environment.js';
import {responseFormat,discoveryResponseSchema} from './aiResponse.js';
import {withProviderTimeout,isProviderTimeout} from './providerTimeouts.js';
// Provider contracts: developers.openai.com/api/docs/guides/tools-web-search,
// ai.google.dev/api/generate-content, docs.perplexity.ai/docs/agent-api/migrate-from-sonar/how-to,
// platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool, docs.x.ai/developers/tools/web-search.
export const keyNames = {
  openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY', perplexity: 'PERPLEXITY_API_KEY',
  claude: 'ANTHROPIC_API_KEY', grok: 'XAI_API_KEY'
} as const;
export type Provider = keyof typeof keyNames;
export const consumers = ['ChatGPT','Gemini','Perplexity','Google AI Mode','Copilot','Claude','Grok'] as const;
export function publicUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const u = new URL(value);
    return /^https?:$/.test(u.protocol) && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}
type Payload = Record<string, any>;
export type SearchResult={requestId?:string;httpStatus?:number;model:string;answer:string;complete:boolean;refused?:boolean;searches:number|null;citations:string[];sources?:string[];rawOutput?:string;input:number|null;output:number|null;reported:number|null};
export function normalize(provider: Provider, model: string, data: Payload):SearchResult {
  const usage = data.usage ?? data.usageMetadata ?? {};
  let answer = '', complete = false, searches: number | null = null;
  let urls: unknown[] = [];
  if (provider === 'gemini') {
    const candidate = data.candidates?.[0] ?? {};
    complete = candidate.finishReason === 'STOP';
    answer = (candidate.content?.parts ?? []).filter((p: Payload) => !p.thought).map((p: Payload) => p.text ?? '').join('');
    const grounding = candidate.groundingMetadata ?? {};
    searches = grounding.webSearchQueries?.length ?? null;
    for (const support of grounding.groundingSupports ?? [])
      for (const i of support.groundingChunkIndices ?? []) urls.push(grounding.groundingChunks?.[i]?.web?.uri);
  } else if (provider === 'claude') {
    complete = data.stop_reason === 'end_turn';
    const blocks: Payload[] = data.content ?? [];
    const results = blocks.filter(b => b.type === 'web_search_tool_result' && Array.isArray(b.content));
    searches = results.length;
    const parts = blocks.filter(b => b.type === 'text');
    answer = parts.map(b => b.text).join('\n');
    urls = parts.flatMap(b => (b.citations ?? []).map((c: Payload) => c.url));
  } else {
    const items: Payload[] = data.output ?? [];
    const messages = items.filter(i => i.type === 'message');
    complete = data.status === 'completed';
    const parts = messages.flatMap(i => i.content ?? []).filter(i => i.type === 'output_text');
    answer = parts.map(p => p.text).join('\n');
    urls = parts.flatMap(p => (p.annotations ?? []).map((a: Payload) => a.url));
    const results = items.filter(i => i.type === 'search_results' && Array.isArray(i.results));
    searches = items.filter(i => i.type === 'web_search_call' && i.status === 'completed').length;
    if (provider === 'perplexity' && results.length) {
      searches = results.length;
      for (const item of results.flatMap(i => i.results))
        if (Number.isInteger(item.id) && answer.includes('[' + item.id + ']')) urls.push(item.url);
    }
  }
  const sources=provider==='openai'?itemsSources(data):provider==='gemini'?(data.candidates?.[0]?.groundingMetadata?.groundingChunks??[]).map((c:Payload)=>publicUrl(c.web?.uri)).filter(Boolean):provider==='claude'?(data.content??[]).filter((b:Payload)=>b.type==='web_search_tool_result'&&Array.isArray(b.content)).flatMap((b:Payload)=>b.content.map((r:Payload)=>publicUrl(r.url))).filter(Boolean):[];
  const refused=(data.output??[]).some((i:Payload)=>(i.content??[]).some((b:Payload)=>b.type==='refusal'))||(data.content??[]).some((b:Payload)=>b.type==='refusal')||!!data.promptFeedback?.blockReason||data.stop_reason==='refusal'||
    (data.candidates??[]).some((c:Payload)=>['SAFETY','PROHIBITED_CONTENT','BLOCKLIST','SPII','IMAGE_SAFETY'].includes(c.finishReason));
  if(refused)complete=false;
  return {
    model: data.modelVersion || data.model || model, answer, complete: complete && !!answer.trim(),...(refused?{refused:true}:{}),
    searches, citations: [...new Set(urls.map(publicUrl).filter((u): u is string => !!u))],
    sources:sources as string[]|undefined,
    rawOutput:JSON.stringify(data),
    input: usage.input_tokens ?? usage.promptTokenCount ?? null,
    output: usage.output_tokens ?? (usage.candidatesTokenCount == null ? null : usage.candidatesTokenCount + (usage.thoughtsTokenCount ?? 0)),
    reported: typeof usage.cost?.total_cost === 'number' && usage.cost.total_cost >= 0 ? usage.cost.total_cost : null
  };
}

function itemsSources(data:Payload):string[]{
  return [...new Set<string>((data.output??[]).filter((i:Payload)=>i.type==='web_search_call').flatMap((i:Payload)=>(i.action?.sources??[]).map((s:Payload)=>publicUrl(s.url))).filter((u:unknown):u is string=>typeof u==='string'))];
}
export type ProviderFailureDetails={httpStatus:number;code:string|null;type:string|null;message:string|null;requestId:string|null;retryAfterSeconds:number|null;rateLimits:Record<string,string>};
export class ProviderError extends Error {
  constructor(public category:string,message:string,public response?:{apiSucceeded:boolean;stage?:string;completionUncertain?:boolean;rawOutput?:string;providerError?:ProviderFailureDetails}){super(message);}
}
function safeErrorText(value:unknown,limit=1600):string|null{
  if(typeof value!=='string')return null;
  let text=value;
  for(const name of Object.values(keyNames)){const secret=process.env[name];if(secret?.trim())text=text.split(secret).join('[redacted]').split(secret.trim()).join('[redacted]');}
  return text.replace(/AIza[a-zA-Z0-9_-]+/g,'[redacted]').replace(/\bsk-[a-zA-Z0-9_-]+/g,'[redacted]').replace(/Bearer\s+[^\s,;]+/gi,'Bearer [redacted]').replace(/[\x00-\x08\x0b-\x1f\x7f]/g,'').slice(0,limit);
}
export function providerFailureDetails(response:Response,body:unknown,now=Date.now()):ProviderFailureDetails{
  const error=body&&typeof body==='object'?'error' in body?(body as Payload).error:null:null;
  const identifier=(v:unknown)=>typeof v==='string'&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(v)?safeErrorText(v,160):null;
  const retry=response.headers.get('retry-after');
  const delay=retry===null?NaN:retry.trim()!==''&&Number.isFinite(Number(retry))?Number(retry):(Date.parse(retry)-now)/1000;
  const rateLimits:Record<string,string>={};
  for(const name of ['x-ratelimit-limit-requests','x-ratelimit-limit-tokens','x-ratelimit-remaining-requests','x-ratelimit-remaining-tokens','x-ratelimit-reset-requests','x-ratelimit-reset-tokens']){
    const value=safeErrorText(response.headers.get(name),160);if(value!==null)rateLimits[name]=value;
  }
  return {httpStatus:response.status,code:identifier(error?.code),type:identifier(error?.type??error?.status),message:safeErrorText(error?.message),requestId:safeErrorText(response.headers.get('x-request-id'),200),retryAfterSeconds:Number.isFinite(delay)&&delay>=0?Math.ceil(delay):null,rateLimits};
}
export function providerFailure(status:number,code?:string,details?:ProviderFailureDetails,stage?:string){
  const fail=(category:string,message:string)=>new ProviderError(category,(stage?stage+': ':'')+message+(details?.message?' OpenAI detail: '+details.message:''),{apiSucceeded:false,...(stage?{stage}:{}),...(details?{providerError:details}:{})});
  if(status===401||code==='invalid_api_key'||details?.type==='authentication_error')return fail('invalid_credentials','OpenAI rejected the API credentials. Replace the key in .env and restart Prism.');
  // Policy errors can use generic invalid_request_error types and omit a code.
  // Check the explicit decision before interpreting model/tool or request errors.
  if(/content_policy|content_filter|policy_violation|policy_rejection|safety_violation|prompt_rejected|moderation_blocked/i.test([code,details?.type].join(' '))||
    /(?:flagged|rejected|blocked).{0,100}(?:usage policy|content policy|safety)|violat(?:e|es|ing|ion).{0,40}(?:usage|content) policy/i.test(details?.message??''))
    return fail('policy_rejection','OpenAI declined this prompt for policy reasons. Review the affected public business evidence or skip this task. The rejected request will not be resubmitted automatically.');
  if(code==='invalid_response'&&/request blocked\.?/i.test(details?.message??''))return fail('provider_blocked','The provider blocked this request without a specific reason. Request-format and policy causes are unconfirmed. Retain diagnostics; do not automatically retry or route this question to another provider.');
  if(code==='credit_balance_exhausted')return fail('insufficient_credits','OpenAI API prepaid credits are exhausted (HTTP '+status+'). Check API billing and add credits if appropriate; wait for the balance to become available before approving a retry.');
  const spendScope:Record<string,string>={organization_spend_limit_exceeded:'organization',project_spend_limit_exceeded:'project',api_key_spend_limit_exceeded:'API key'};
  if(code&&spendScope[code])return fail('spend_limit','OpenAI '+spendScope[code]+' spending limit reached (HTTP '+status+'). Review that limit in OpenAI Platform settings, or wait for its reset, before approving a retry. Changing Prism budgets will not change this OpenAI limit.');
  if(code==='organization_usage_limit_exceeded')return fail('usage_limit','OpenAI organization usage limit reached (HTTP '+status+'). Request a higher approved usage limit in OpenAI Platform or contact OpenAI support before retrying.');
  if(status===402||code==='insufficient_quota'||details?.type==='insufficient_quota')return fail('insufficient_credits','OpenAI API billing or quota restriction (HTTP '+status+'). Check API credit balance and organization, project and key limits before approving a retry. Waiting alone may not resolve this.');
  if(status===429){
    if(code==='rate_limit_exceeded'||code==='slow_down'||details?.type==='rate_limit_error')return fail('rate_limit','OpenAI request or token rate limit reached (HTTP 429). '+(details?.retryAfterSeconds!=null?'Wait at least '+details.retryAfterSeconds+' seconds. ':'Check the model request/token limits in OpenAI Platform and allow the rate window to reset. ')+'Then review a fresh estimate and explicitly approve a retry.');
    return fail('unknown_429','OpenAI rejected the request with HTTP 429, but its specific cause is unknown. Check the saved provider details and OpenAI API billing and limits before approving a retry; waiting may not resolve it.');
  }
  if(code==='model_not_found')return fail('unsupported_model','The configured model is unavailable to this API project. Check model access in Settings.');
  if(['unsupported_model','unsupported_tool','tool_not_supported','invalid_model','invalid_tool'].includes(code??'')||
    status===400&&/\b(?:model|tool)\b.{0,100}\b(?:not supported|does not support|unsupported|not available|does not exist)|\b(?:unsupported|invalid)\s+(?:model|tool)\b/i.test(details?.message??''))
    return fail('provider_configuration','OpenAI rejected the model or tool configuration. Check model access and tool support in Settings.');
  if(status===400||status===422)return fail('malformed_request','OpenAI rejected the API request format. Review saved diagnostics and correct the request before approving a replacement.');
  if(status===403)return fail('access_denied','OpenAI denied access. Check API project permissions before retrying.');
  if(status===408||status===504){const error=fail('provider_timeout','The provider request timed out. Completion and billing are uncertain; its reservation is retained. Use Continue research to explicitly authorize a replacement request.');error.response!.completionUncertain=true;return error;}
  return fail('api_failure','Provider returned HTTP '+status+'. Check provider status, then review and approve a retry.');
}

// Read older failures without repeating the request that originally failed.
// Older analysis records nested details under response and omitted Error.message.
export function normalizeProviderFailure<T>(saved:T,stage?:string):T{
  if(!saved||typeof saved!=='object')return saved;
  const record=saved as Payload,details=record.providerError??record.response?.providerError;
  if(!['provider_configuration','malformed_request'].includes(record.category)||!details)return saved;
  const error=providerFailure(details.httpStatus,details.code??undefined,details,record.stage??stage);
  return {...saved,category:error.category,message:error.message,...error.response};
}

export async function requestSearch(provider: Provider, model: string, prompt: string, tokens: number, discovery:boolean|'ecosystem'=false):Promise<SearchResult> {
  const key = process.env[keyNames[provider]];
  if (!key) throw new Error('Backend credential unavailable');
  let url: string, body: Payload;
  const headers: Record<string,string> = {'Content-Type':'application/json'};
  if (provider === 'gemini') {
    url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
    headers['x-goog-api-key'] = key;
    body = {contents:[{parts:[{text:prompt}]}],tools:[{google_search:{}}],generationConfig:{maxOutputTokens:tokens}};
  } else if (provider === 'claude') {
    url = 'https://api.anthropic.com/v1/messages';
    headers['x-api-key'] = key;
    headers['anthropic-version'] = '2026-10-21';
    body = {model,max_tokens:tokens,messages:[{role:'user',content:prompt}],tool_choice:{type:'tool',name:'web_search'},tools:[{type:'web_search_20250305',name:'web_search',max_uses:1}]};
  } else {
    url = {openai:'https://api.openai.com/v1/responses',perplexity:'https://api.perplexity.ai/v1/agent',grok:'https://api.x.ai/v1/responses'}[provider];
    headers.Authorization = 'Bearer ' + key;
    body = {model,input:prompt,tools:[{type:'web_search'}],max_output_tokens:tokens};
    if (provider === 'openai') Object.assign(body,{max_tool_calls:discovery?3:1,tool_choice:'required',store:false,include:['web_search_call.action.sources'],...(discovery===true?{text:{format:responseFormat(model,discoveryResponseSchema,'business_discovery')}}: {})});
    if (provider === 'openai' && model === 'gpt-6-luna') Object.assign(body,{reasoning:{effort:'none'},service_tier:'default'});
  }
  return withProviderTimeout(discovery?'discovery':'visibility',async signal=>{
  const res = await fetch(url,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal});
  if (!res.ok) {
    const error=await res.json().catch(e=>{if(signal.aborted||isProviderTimeout(e))throw e;return {};});
    const details=providerFailureDetails(res,error);
    const failure=providerFailure(res.status,details.code??undefined,details,discovery==='ecosystem'?'External ecosystem research':discovery?'Business discovery':'AI visibility measurement');
    if(provider!=='openai'){failure.message=failure.message.replace(/OpenAI/g,provider==='claude'?'Anthropic Claude':provider==='gemini'?'Google Gemini':provider);if(res.status===429&&details.type==='RESOURCE_EXHAUSTED')failure.category='rate_limit';}
    if(provider==='claude'&&/credit balance|billing|insufficient.{0,20}credits/i.test(details.message??'')){failure.category='insufficient_credits';failure.message='Anthropic Claude billing restriction: '+(details.message??'Check your API credit balance.');}
    if(provider==='gemini'&&details.type==='RESOURCE_EXHAUSTED'){failure.category=/per.day|daily|billing|quota.*(?:zero|limit:\s*0)/i.test(details.message??'')?'usage_limit':'rate_limit';failure.message='Google Gemini quota or rate restriction: '+(details.message??'Review project billing and API quota.')+' Check the named quota and reset period before continuing.';}
    throw failure;
  }
  const raw=await res.text();
  try{return {...normalize(provider,model,JSON.parse(raw)),requestId:res.headers.get('x-request-id')??undefined,httpStatus:res.status};}
  catch{throw new ProviderError('invalid_format','Provider returned an invalid response structure. Inspect the saved response and approve a retry.',{apiSucceeded:true,rawOutput:raw});}
  },{provider,model});
}
