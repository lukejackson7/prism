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
export function normalize(provider: Provider, model: string, data: Payload) {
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
  return {
    model: data.modelVersion || data.model || model, answer, complete: complete && !!answer.trim(),
    searches, citations: [...new Set(urls.map(publicUrl).filter((u): u is string => !!u))],
    input: usage.input_tokens ?? usage.promptTokenCount ?? null,
    output: usage.output_tokens ?? (usage.candidatesTokenCount == null ? null : usage.candidatesTokenCount + (usage.thoughtsTokenCount ?? 0)),
    reported: typeof usage.cost?.total_cost === 'number' && usage.cost.total_cost >= 0 ? usage.cost.total_cost : null
  };
}

export async function requestSearch(provider: Provider, model: string, prompt: string, tokens: number, discovery=false) {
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
    headers['anthropic-version'] = '2023-06-01';
    body = {model,max_tokens:tokens,messages:[{role:'user',content:prompt}],tools:[{type:'web_search_20250305',name:'web_search',max_uses:1}]};
  } else {
    url = {openai:'https://api.openai.com/v1/responses',perplexity:'https://api.perplexity.ai/v1/agent',grok:'https://api.x.ai/v1/responses'}[provider];
    headers.Authorization = 'Bearer ' + key;
    body = {model,input:prompt,tools:[{type:'web_search'}],max_output_tokens:tokens};
    if (provider === 'openai') Object.assign(body,{max_tool_calls:1,tool_choice:'required',store:false,...(discovery?{include:['web_search_call.action.sources']}: {})});
    if (provider === 'openai' && model === 'gpt-6-luna') Object.assign(body,{reasoning:{effort:'none'},service_tier:'default'});
  }
  const res = await fetch(url,{method:'POST',headers,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(45000)});
  if (!res.ok) throw new Error('Provider returned HTTP ' + res.status);
  const data=await res.json();
  const result=normalize(provider, model, data);
  if(discovery) result.citations=[...new Set([...result.citations,...(data.output??[]).flatMap((i:Payload)=>(i.action?.sources??[]).map((s:Payload)=>publicUrl(s.url))).filter((u:unknown):u is string=>typeof u==='string')])];
  return result;
}
