// Existing Prism search adapters require live web search and initialize application
// diagnostics/storage. These tool-free transports intentionally avoid those side effects.
export function requestFor(provider,model,prompt,maxOutputTokens){
 const headers={'Content-Type':'application/json'};
 if(provider==='openai')return {url:'https://api.openai.com/v1/responses',headers,key:'OPENAI_API_KEY',keyHeader:'Authorization',prefix:'Bearer ',body:{model,input:prompt,max_output_tokens:maxOutputTokens,store:false,tools:[],...(model==='gpt-6-luna'?{reasoning:{effort:'none'},service_tier:'default'}:{})}};
 if(provider==='claude')return {url:'https://api.anthropic.com/v1/messages',headers:{...headers,'anthropic-version':'2026-10-21'},key:'ANTHROPIC_API_KEY',keyHeader:'x-api-key',prefix:'',body:{model,max_tokens:maxOutputTokens,messages:[{role:'user',content:prompt}]}};
 if(provider==='gemini')return {url:'https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',headers,key:'GEMINI_API_KEY',keyHeader:'x-goog-api-key',prefix:'',body:{contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{maxOutputTokens}}};
 throw Error('Unsupported provider');
}
export function responseFor(provider,d){
 if(provider==='openai')return {text:(d.output??[]).flatMap(o=>o.content??[]).filter(c=>c.type==='output_text').map(c=>c.text).join(''),input:d.usage?.input_tokens,output:d.usage?.output_tokens,complete:d.status==='completed',model:d.model};
 if(provider==='claude')return {text:(d.content??[]).filter(c=>c.type==='text').map(c=>c.text).join(''),input:d.usage?.input_tokens,output:d.usage?.output_tokens,complete:d.stop_reason==='end_turn',model:d.model};
 const c=d.candidates?.[0];return {text:(c?.content?.parts??[]).filter(p=>!p.thought).map(p=>p.text??'').join(''),input:d.usageMetadata?.promptTokenCount,output:(d.usageMetadata?.candidatesTokenCount??0)+(d.usageMetadata?.thoughtsTokenCount??0),complete:c?.finishReason==='STOP',model:d.modelVersion};
}
export function estimate(plan,config){
 if(!Number.isFinite(config.maxUSD)||config.maxUSD<=0)throw Error('Positive maxUSD required');
 const byProvider={};
 for(const p of plan.settings.providers){
  const c=config.providers[p];if(!c?.model||![c.inputPerMillion,c.outputPerMillion].every(n=>Number.isFinite(n)&&n>0))throw Error('Model and positive rates required for '+p);
  // Bytes are deliberately conservative relative to chars/4. Provider tokenization,
  // hidden framing and reasoning may differ. 2048 tokens reserved for framing.
  const input=plan.jobs.reduce((n,j)=>n+Buffer.byteLength(j.prompt,'utf8')+2048,0),output=plan.jobs.length*plan.settings.maxOutputTokens;
  byProvider[p]={model:c.model,calls:plan.jobs.length,inputTokenAllowance:input,outputTokenCap:output,usd:(input*c.inputPerMillion+output*c.outputPerMillion)/1e6,rates:c};
 }
 return {byProvider,calls:plan.jobs.length*plan.settings.providers.length,upperPlanningEstimateUSD:Object.values(byProvider).reduce((n,p)=>n+p.usd,0),maxUSD:config.maxUSD,warning:'Conservative planning estimate, not a billing guarantee. No search, retries or model judges. Unknown usage retains full reservation and stops run.'};
}
