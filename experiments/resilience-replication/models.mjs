// Isolated experimental transports. Never imported by Prism's production engine.
export const providers=['openai','claude','gemini'];
const str={type:'string'},strings={type:'array',items:str};
const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
export const schema=object({answer:str,recommendations:{type:'array',items:object({name:str,sourceIds:strings})},claims:{type:'array',items:object({entity:str,field:str,value:str,sourceIds:strings,quote:str})},unknowns:strings});
export const settings={
 openai:{model:'gpt-6-luna',input:0.1,output:0.5,cached:0.01,key:'OPENAI_API_KEY',source:'https://developers.openai.com/api/docs/pricing'},
 claude:{model:'claude-haiku-5-5',input:0.1,output:0.5,cached:0.01,key:'ANTHROPIC_API_KEY',source:'https://platform.claude.com/docs/en/about-claude/pricing'},
 gemini:{model:'gemini-3.5-flash-lite',input:0.3,output:2.5,cached:0.03,key:'GEMINI_API_KEY',source:'https://aistudio.google.com/docs/pricing'},
};
export function requestFor(provider,prompt,maxTokens=2048){
 const c=settings[provider],headers={'Content-Type':'application/json'};
 if(provider==='openai')return {url:'https://api.openai.com/v1/responses',headers,body:{model:c.model,input:prompt,reasoning:{effort:'none'},service_tier:'default',max_output_tokens:maxTokens,store:false,tools:[],text:{format:{type:'json_schema',name:'aeo_answer',strict:true,schema}}}};
 if(provider==='claude')return {url:'https://api.anthropic.com/v1/messages',headers:{...headers,'anthropic-version':'2026-10-21'},body:{model:c.model,max_tokens:maxTokens,thinking:{type:'disabled'},output_config:{format:{type:'json_schema',schema}},messages:[{role:'user',content:prompt}]}};
 if(provider==='gemini')return {url:'https://generativelanguage.googleapis.com/v1beta/models/'+c.model+':generateContent',headers,body:{contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:maxTokens,responseMimeType:'application/json',responseJsonSchema:schema,thinkingConfig:{thinkingLevel:'MINIMAL'}}}};
 throw Error('Unknown provider');
}
export function validate(value,rule=schema){
 if(rule.type==='string')return typeof value==='string';
 if(rule.type==='array')return Array.isArray(value)&&value.every(x=>validate(x,rule.items));
 return value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===rule.required.length&&rule.required.every(k=>Object.hasOwn(value,k)&&validate(value[k],rule.properties[k]));
}
export function parse(text){
 // Only one whole-document JSON fence is tolerated, identically for all providers.
 // No partial extraction, repair, regeneration or completed-output selection.
 const fenced=/^\s*```(?:json)?\s*\n([\s\S]*?)\n```\s*$/i.exec(text);
 try{const answer=JSON.parse(fenced?fenced[1]:text);return validate(answer)?{answer,format:fenced?'whole_json_fence':'native_json'}:{error:'schema_invalid'};}catch{return {error:'json_invalid'};}
}
export function normalize(provider,d){
 let text,complete,input,output,cached=0,write=0,model,stop;
 if(provider==='openai'){
  text=(d.output??[]).flatMap(o=>o.content??[]).filter(c=>c.type==='output_text').map(c=>c.text).join('');stop=d.status;complete=stop==='completed';input=d.usage?.input_tokens;output=d.usage?.output_tokens;cached=d.usage?.input_tokens_details?.cached_tokens??0;model=d.model;
 }else if(provider==='claude'){
  text=(d.content??[]).filter(c=>c.type==='text').map(c=>c.text).join('');stop=d.stop_reason;complete=stop==='end_turn';input=d.usage?.input_tokens;output=d.usage?.output_tokens;cached=d.usage?.cache_read_input_tokens??0;write=d.usage?.cache_creation_input_tokens??0;model=d.model;
 }else{
  const c=d.candidates?.[0];text=(c?.content?.parts??[]).filter(p=>!p.thought).map(p=>p.text??'').join('');stop=c?.finishReason??d.promptFeedback?.blockReason;complete=stop==='STOP';input=d.usageMetadata?.promptTokenCount;const n=d.usageMetadata?.candidatesTokenCount;output=n===undefined?undefined:n+(d.usageMetadata?.thoughtsTokenCount??0);cached=d.usageMetadata?.cachedContentTokenCount??0;model=d.modelVersion;
 }
 const usageKnown=[input,output,cached,write].every(n=>Number.isFinite(n)&&n>=0)&&(!['openai','gemini'].includes(provider)||cached<=input);
 const rates=settings[provider];
 const cost=usageKnown?((input-(provider==='claude'?0:cached))*rates.input+cached*rates.cached+write*rates.input*1.25+output*rates.output)/1e6:null;
 const thinkingTokens=provider==='claude'?(d.usage?.output_tokens_details?.thinking_tokens??0):provider==='gemini'?(d.usageMetadata?.thoughtsTokenCount??0):d.usage?.output_tokens_details?.reasoning_tokens??0;
 return {text,complete,stop,input,output,cached,write,model,thinkingTokens,usageKnown,cost,...(complete?parse(text):{error:'incomplete_or_refused'})};
}
export function allowance(job){
 const r=requestFor(job.provider,job.prompt,job.maxTokens),c=settings[job.provider];
 // Includes JSON schema and entire request body, one token per UTF-8 byte,
 // 4096 extra framing tokens, output cap, then a 2x reservation margin.
 const input=Buffer.byteLength(JSON.stringify(r.body),'utf8')+4096;
 return {input,output:job.maxTokens,base:(input*c.input+job.maxTokens*c.output)/1e6,reserved:2*(input*c.input+job.maxTokens*c.output)/1e6};
}
export const retryable=status=>[429,500,502,503,504,529].includes(status);
export function retryDelay(attempt,header,now=Date.now()){
 const seconds=header&&/^\d+(\.\d+)?$/.test(header)?Number(header)*1000:Date.parse(header)-now;
 const ms=Math.max(attempt===1?2000:8000,Number.isFinite(seconds)?seconds:0);
 return ms>60000?null:ms;
}
