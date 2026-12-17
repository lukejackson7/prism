import {createHash} from 'node:crypto';
type Json=null|boolean|number|string|Json[]|{[key:string]:Json};
const canonical=(value:Json):string=>JSON.stringify(value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.keys(value).sort().map(k=>[k,JSON.parse(canonical(value[k]))])):Array.isArray(value)?value.map(v=>JSON.parse(canonical(v))):value);
export type CompactResearch={schemaVersion:2;exportType:'compact_research';researchId:string;summary:Json;root:string;records:Record<string,Json>};
// Content-addressed records deduplicate plans, findings, answers and excerpts.
// Typed tuples prevent collisions with user evidence containing a "$ref" field.
export function compactResearchExport(full:any):CompactResearch{
  const records:Record<string,Json>={};
  function encode(value:Json):Json{
    if(value===null||typeof value!=='object'&&!(typeof value==='string'&&value.length>=80))return value;
    const id='sha256:'+createHash('sha256').update(canonical(value)).digest('hex');
    if(!records[id])records[id]=typeof value==='string'?['text',value]:Array.isArray(value)?['array',value.map(encode)]:['object',Object.entries(value).map(([k,v])=>[k,encode(v)])];
    return ['ref',id];
  }
  const clean=JSON.parse(JSON.stringify(full)),root=(encode(clean) as string[])[1];
  return {schemaVersion:2,exportType:'compact_research',researchId:full.researchId,summary:{parameters:clean.parameters,counts:clean.counts,costs:clean.costs,completion:clean.completion},root,records};
}
export function reconstructResearchExport(compact:CompactResearch):any{
  if(compact.schemaVersion!==2||compact.exportType!=='compact_research')throw Error('Unsupported compact research schema');
  const active=new Set<string>(),cache=new Map<string,any>();
  function decode(node:any):any{
    if(!Array.isArray(node))return node;
    const [kind,value]=node;
    if(kind==='literal'||kind==='text')return value;
    if(kind==='array')return value.map(decode);
    if(kind==='object')return Object.fromEntries(value.map(([k,v]:any)=>[k,decode(v)]));
    if(kind!=='ref'||!compact.records[value])throw Error('Missing evidence reference: '+value);
    if(active.has(value))throw Error('Cyclic evidence reference');
    if(cache.has(value))return cache.get(value);
    active.add(value);const result=decode(compact.records[value]);active.delete(value);
    if('sha256:'+createHash('sha256').update(canonical(result)).digest('hex')!==value)throw Error('Evidence digest mismatch: '+value);
    cache.set(value,result);return result;
  }
  return decode(['ref',compact.root]);
}
