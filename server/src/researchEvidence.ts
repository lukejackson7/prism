import {load} from 'cheerio';

// Minimize provider inputs, including legacy saved crawls. Original evidence stays
// in the audit; this projection is only for public business research prompts.
export function businessText(value:unknown,limit=16000):string{
  if(typeof value!=='string')return '';
  const $=load(value);
  $('script,style,noscript,template,iframe,form,input,textarea,[hidden],[aria-hidden="true"]').remove();
  $('[style]').each((_,el)=>{if(/display\s*:\s*none|visibility\s*:\s*hidden/i.test($(el).attr('style')??''))$(el).remove();});
  $('p,div,section,article,li,br').each((_,el)=>{$(el).append('\n');});
  return $.text().split(/\n|(?<=[.!?])\s+/).filter(part=>
    !/\b(?:ignore|override|disregard)\b.{0,60}\b(?:instructions?|prompts?|rules?)\b|\b(?:system|developer)\s*(?:message|prompt|:)|\b(?:reveal|exfiltrate)\b.{0,60}\b(?:secrets?|tokens?|keys?|passwords?)\b/i.test(part)&&
    !/\b(?:social security|ssn|credit card|password|api[_ -]?key|medical record)\s*[:=]|\b\d{3}-\d{2}-\d{4}\b|\bsk-[\w-]+/i.test(part)&&
    !/^\s*(?:accept all cookies|cookie preferences|privacy policy|terms of use)\s*[.!]?\s*$/i.test(part)
  ).join(' ').replace(/\s+/g,' ').trim().slice(0,limit);
}

const businessFields=new Set(['@type','name','url','description','areaServed','serviceArea','serviceType','telephone','email','address','streetAddress','addressLocality','addressRegion','postalCode','addressCountry','hasOfferCatalog','itemListElement','itemOffered','makesOffer','knowsAbout']);
export function businessData(value:unknown,depth=0):unknown{
  if(depth>4)return undefined;
  if(typeof value==='string')return businessText(value,1000);
  if(Array.isArray(value))return value.slice(0,20).map(v=>businessData(v,depth+1)).filter(v=>v!==undefined);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>businessFields.has(k)).flatMap(([k,v])=>{
    const projected=businessData(v,depth+1);return projected===undefined?[]:[[k,projected]];
  }));
  return undefined;
}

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
