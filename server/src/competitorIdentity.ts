import {publicUrl} from './intelligenceProviders.js';
import {normalizeTrademark} from './businessIdentity.js';
const clean=(s:string)=>normalizeTrademark(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function competitorUrl(value:string){
  const safe=publicUrl(value);if(!safe)return '';
  const u=new URL(safe);u.hash='';for(const key of [...u.searchParams.keys()])if(/^(utm_|gclid$|fbclid$|msclkid$)/i.test(key))u.searchParams.delete(key);
  return u.href;
}
export function businessSource(value:string){
  try{const h=new URL(value).hostname;return !/(?:^|\.)(?:gov|edu)(?:\.[a-z]{2})?$|(?:^|\.)(?:bbb\.org|yelp\.com|angi\.com|chamberofcommerce\.com|expertise\.com|homeadvisor\.com|thumbtack\.com|facebook\.com|google\.com)$/i.test(h);}catch{return false;}
}
export function businessIdentity(value:string){return clean(value).replace(/ (?:llc|inc|ltd|co|company)$/,'');}
function nameValue(value:string){return value.replace(/\*\*/g,'').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/^\s*(?:#{1,6}\s+|\d+[.)]\s+|[-*+]\s+)/,'').split(/\s+[–—?]\s+|\s*\(?\d{3}\)?[- .]\d{3}[- .]\d{4}/)[0].replace(/[\s:;,.–—-]+$/,'').trim();}
function plausible(name:string){
  return !/^\d+\s+.*\b(?:Lane|Street|Road|Drive|TX|Texas)\b/i.test(name)&&name.length>=3&&name.length<150&&!/https?:|\.[a-z]{2,}(?:\/|$)/i.test(name)&&
    /^(?:[\p{Lu}\d][\p{L}\p{N}'’&.,-]*)(?:\s+(?:[\p{Lu}\d][\p{L}\p{N}'’&.,-]*|of|the|and|&|N['’]?|Go))*$/u.test(name)&&
    !/^(?:Provider|Company|Business|Source|Reference|Contact|Check|What|The |A |Any |Parts |Warranty |Questions|Useful|Also worth|Verify|Before|For |Other (?:options?|providers?)|Those |Public|Austin-area providers|Texas Department|Department of|City of|County of)/i.test(name)&&
    !/^(?:Official|Website|Business website|FAQ|Repair page|Business site|Quick Shortlist|Good Starting Points|Local Options|Recommendations|Selection Criteria)$/i.test(name)&&!/[\/]|\s+(?:and|&)\s+.*(?:Services|Cooling|Heating|Air)\b.*(?:Services|Cooling|Heating|Air)\b/i.test(name);
}
// Keep attribution local to the provider row, list entry or named paragraph.
export function extractCompetitors(answer:string,citations:string[],_question=''){
  const found:{name:string;url:string;excerpt:string}[]=[];
  for(const line of answer.split(/\r?\n/)){
    if(/^\s*(?:#{1,6}\s*)?(?:sources?|references?)\s*:/i.test(line))continue;
    const table=/^\s*\|/.test(line);
    const names=table?[{value:line.split('|')[1]??'',end:0,start:0}]:[...line.matchAll(/\*\*([^*\n]{3,150})\*\*/g)].map(m=>({value:m[1],end:m.index!+m[0].length,start:m.index!}));
    if(!names.length){const link=line.match(/^\s*(?:\d+[.)]|[-*+])\s+\[([^\]]+)\]\(https?:\/\/[^)]+\)/);if(link)names.push({value:link[1],end:0,start:0});}
    if(!names.length){const m=line.match(/^\s*(?:\d+[.)]|[-*+])\s+([^:]+):|\b(?:recommend|consider|contact|hire)\s+([A-Z][\w &’'-]+?)(?=\s+for\b|[.;]|$)/);if(m)names.push({value:m[1]||m[2],end:0,start:0});}
    const identities=names.filter(n=>plausible(nameValue(n.value)));
    for(let i=0;i<identities.length;i++){
      const name=nameValue(identities[i].value);if(!plausible(name))continue;
      const segment=table?line:line.slice(identities[i].end,identities[i+1]?.start);
      const links=[...segment.matchAll(/https?:\/\/[^\s<>\])]+/g)].map(m=>competitorUrl(m[0].replace(/[.,;]+$/,''))).filter(u=>u&&businessSource(u));
      // A directory citation cannot establish the official website of the named business.
      const url=links[0]??'';
      if(!url&&/https?:\/\//.test(segment))continue;
      found.push({name,url,excerpt:line.trim().slice(0,2000)});
    }
  }
  return [...new Map(found.map(c=>[businessIdentity(c.name)+'|'+(c.url?new URL(c.url).hostname.replace(/^www\./,''):''),c])).values()];
}
export function competitorResearchCandidates(visibility:Record<string,any>,knownWebsites:string[],limit=3){
  const known=new Set(knownWebsites.map(u=>{try{return new URL(u).hostname.replace(/^www\./,'');}catch{return '';}}));
  const found=new Map<string,{url:string;responses:Set<number>}>();
  for(const c of visibility.observedCompetitors??[]){
    const response=visibility.observations?.find((o:any)=>o.id===c.responseId);
    if(!response||response.recommendationEligible===false||!c.url||!businessSource(c.url))continue;
    const u=new URL(c.url),domain=u.hostname.replace(/^www\./,'');if(known.has(domain))continue;
    const entry=found.get(domain)??{url:u.origin+'/',responses:new Set<number>()};
    // The supplied classifier is used by the worker; candidates remain attributable names.
    entry.responses.add(response.id);found.set(domain,entry);
  }
  return [...found.values()].sort((a,b)=>b.responses.size-a.responses.size||a.url.localeCompare(b.url)).slice(0,limit);
}
