import {load} from 'cheerio';
import {cachedTextTransform} from './textCache.js';

// Minimize provider inputs, including legacy saved crawls. Original evidence stays
// in the audit; this projection is only for public business research prompts.
const projectedText=cachedTextTransform((value:string)=>{
  let visible=value.replace(/\r\n?/g,'\n');
  if(/[<&\u0000]/.test(value)){
    const $=load(value);
    $('script,style,noscript,template,iframe,form,input,textarea,[hidden],[aria-hidden="true"]').remove();
    $('[style]').each((_,el)=>{if(/display\s*:\s*none|visibility\s*:\s*hidden/i.test($(el).attr('style')??''))$(el).remove();});
    $('p,div,section,article,li,br').each((_,el)=>{$(el).append('\n');});
    visible=$.text();
  }
  return visible.split(/\n|(?<=[.!?])\s+/).filter(part=>
    !/\b(?:ignore|override|disregard)\b.{0,60}\b(?:instructions?|prompts?|rules?)\b|\b(?:system|developer)\s*(?:message|prompt|:)|\b(?:reveal|exfiltrate)\b.{0,60}\b(?:secrets?|tokens?|keys?|passwords?)\b/i.test(part)&&
    !/\b(?:social security|ssn|credit card|password|api[_ -]?key|medical record)\s*[:=]|\b\d{3}-\d{2}-\d{4}\b|\bsk-[\w-]+/i.test(part)&&
    !/^\s*(?:accept all cookies|cookie preferences|privacy policy|terms of use)\s*[.!]?\s*$/i.test(part)
  ).join(' ').replace(/\s+/g,' ').trim();
},4_000_000);
export function businessText(value:unknown,limit=16000):string{
  return typeof value==='string'?projectedText(value).slice(0,limit):'';
}

const businessFields=new Set(['@type','name','url','description','areaServed','serviceArea','serviceType','telephone','email','address','streetAddress','addressLocality','addressRegion','postalCode','addressCountry','hasOfferCatalog','itemListElement','itemOffered','makesOffer','knowsAbout']);
export function projectBusinessData(value:unknown){
  let nodes=0,characters=0;const omissions:{path:string;reason:string}[]=[];
  const omit=(path:string,reason:string)=>{if(omissions.length<100)omissions.push({path,reason});};
  const visit=(v:unknown,path:string,depth:number):unknown=>{
    if(nodes>=4000||characters>=24000||depth>24){omit(path,'Projection budget reached; absence cannot be inferred');return undefined;}
    nodes++;
    if(typeof v==='string'){
      const result=businessText(v,Math.min(2000,24000-characters));characters+=result.length;
      if(result!==v)omit(path,'Text sanitized or shortened');return result;
    }
    if(typeof v==='number'&&Number.isFinite(v)||typeof v==='boolean')return v;
    if(Array.isArray(v)){
      const result:unknown[]=[];
      for(let i=0;i<v.length;i++){
        if(nodes>=4000||characters>=24000){omit(path+'['+i+']','Remaining array entries omitted by budget');break;}
        const item=visit(v[i],path+'['+i+']',depth+1);if(item!==undefined)result.push(item);
      }return result;
    }
    if(v&&typeof v==='object'){
      const result:Record<string,unknown>={};
      for(const [k,item] of Object.entries(v)){
        if(!businessFields.has(k)&&!['@graph','@id','price','priceCurrency','availability','openingHours','openingHoursSpecification','dayOfWeek','opens','closes','hasCredential','identifier','value'].includes(k)){omit(path+'.'+k,'Field filtered');continue;}
        const projected=visit(item,path+'.'+k,depth+1);if(projected!==undefined)result[k]=projected;
      }return result;
    }return undefined;
  };
  const data=visit(value,'$',0);
  return {data,projection:{complete:omissions.length===0,nodes,characters,omissions,limitation:'Filtered, truncated and unsampled information is unknown, never confirmed absent.'}};
}
export function businessData(value:unknown,_depth=0):unknown{return projectBusinessData(value).data;}

// Exact repeated spans within a page are sent once. Source text and URL remain
// untouched in saved audits; grounding always checks the original projection.
export function compactText(text:string){
  const words=text.split(/\s+/),seen=new Map<string,number>(),out:string[]=[];
  for(let i=0;i<words.length;){
    const key=words.slice(i,i+8).join(' '),previous=seen.get(key);
    if(previous!==undefined&&i+8<=words.length){
      let n=8;while(i+n<words.length&&previous+n<i&&words[previous+n]===words[i+n])n++;
      i+=n;continue;
    }
    if(i+8<=words.length)seen.set(key,i);out.push(words[i++]);
  }
  return out.join(' ');
}
export function promptPages(pages:Record<string,any>[]){
  const relevant=pages.filter(p=>!/(?:^|\/)(?:privacy|terms|cart|.*login)(?:[-/]|$)/i.test(new URL(p.url).pathname));
  return (relevant.length?relevant:pages).map(p=>({...p,text:compactText(p.text),links:p.links?.filter((u:string)=>/service|location|about|contact|project/i.test(u)).slice(0,25)}));
}
