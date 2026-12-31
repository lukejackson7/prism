import {z} from 'zod';
export const purchasingQuestionSchema=z.object({query:z.string(),service:z.string(),intent:z.string(),intendedPurpose:z.enum(['provider_selection','informational']),rationale:z.string()});
export const discoveryResponseSchema=z.object({businesses:z.array(z.object({business_name:z.string(),website:z.string(),industry:z.string(),geographic_service_area:z.string(),observed_services:z.array(z.string()),source_urls:z.array(z.string())})),customerQuestions:z.array(purchasingQuestionSchema)});

// The provider contract describes shape; independent field validation and grounding remain mandatory.
export function jsonSchema(schema:z.ZodTypeAny):Record<string,any>{
  if(schema instanceof z.ZodDefault||schema instanceof z.ZodOptional)return jsonSchema(schema._def.innerType);
  if(schema instanceof z.ZodEffects)return jsonSchema(schema.innerType());
  if(schema instanceof z.ZodNullable)return {anyOf:[jsonSchema(schema.unwrap()),{type:'null'}]};
  if(schema instanceof z.ZodObject){const shape=schema.shape;return {type:'object',additionalProperties:false,properties:Object.fromEntries(Object.entries(shape).map(([k,v])=>[k,jsonSchema(v as z.ZodTypeAny)])),required:Object.keys(shape)};}
  if(schema instanceof z.ZodArray)return {type:'array',items:jsonSchema(schema.element)};
  if(schema instanceof z.ZodEnum)return {type:'string',enum:schema.options};
  return {type:'string'};
}
export function responseFormat(model:string,schema:z.ZodTypeAny,name:string){
  return /^(gpt-(?:4o|4\.1|5|6)|o[134])/.test(model)?{type:'json_schema',name,strict:true,schema:jsonSchema(schema)}:{type:'json_object'};
}
export function parseAnalysis(answer:string):unknown{
  const text=answer.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'');
  try{return JSON.parse(text);}catch{}
  try{return JSON.parse(text.replace(/,\s*([}\]])/g,'$1'));}catch{}
  // Salvage only fully closed top-level values from interrupted output. Never invent evidence.
  const recovered:Record<string,unknown>={};
  for(const key of ['identity','services','areas','customers','differentiators','contacts','conflicts','assessments','industryMatches','businesses','customerQuestions','researchLeads','sources','findings']){
    const match=new RegExp('"'+key+'"\\s*:').exec(text);if(!match)continue;
    const start=match.index+match[0].length;let quoted=false,escape=false,depth=0;
    for(let n=start;n<text.length;n++){
      const c=text[n];if(quoted){if(escape)escape=false;else if(c==='\\')escape=true;else if(c==='"')quoted=false;continue;}
      if(c==='"')quoted=true;else if(c==='['||c==='{')depth++;else if(c===']'||c==='}')depth--;
      if(depth===0&&text.slice(start,n+1).trim()){try{recovered[key]=JSON.parse(text.slice(start,n+1));break;}catch{}}
    }
  }
  if(Object.keys(recovered).length)return recovered;
  throw new Error('Analysis response could not be read. Saved website evidence and provider response are retained. Continue research to retry within your authorization.');
}
