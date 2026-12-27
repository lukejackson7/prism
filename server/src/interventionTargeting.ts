import {sourceHost,pageType} from './competitiveSources.js';
import {serviceConcepts,matchOffering} from './serviceMatching.js';
import {sameArea} from './scope.js';
type Row=Record<string,any>;

// Saved content only. Rank the buying task, never the crawl position.
export function interventionTargets(raw:Row,observation:Row){
  const query=String(observation.query),service=String(observation.service??'');
  const intent=/coverage|neighborhood|service.area/i.test(query)?'coverage':/experience|credential|licen/i.test(query)?'experience':'service';
  const pages:Row[]=(raw.pages??[]).filter((p:Row)=>sourceHost(p.url)===sourceHost(raw.url));
  const required=serviceConcepts(service),broad=/^(hvac|heating and cooling)$/i.test(service);
  const location=String(observation.location??'').split(',')[0].trim().toLowerCase();
  const areas=raw.analysis?.areas??[];
  const scopeKnown=areas.some((a:Row)=>sameArea(a.value,observation.location));
  const ranked=pages.flatMap(p=>{
    const path=decodeURIComponent(new URL(p.url).pathname).toLowerCase(),savedText=String(p.text??'');
    // A service page for a different known town is not an Austin buying target
    // merely because a shared footer mentions Austin. Keep shared overview URLs.
    const pathWords=path.replace(/[-_/]/g,' ');
    if(areas.some((a:Row)=>!sameArea(a.value,observation.location)&&String(a.value).trim().length>=4&&
      new RegExp('(?:^| )'+String(a.value).split(',')[0].trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?: |$)').test(pathWords)))return [];
    // Shared menus and footers are not evidence about this particular page.
    let prefix=0,suffix=0;
    for(const other of pages.filter(q=>q.url!==p.url&&q.text!==p.text)){
      const value=String(other.text??'');let start=0,end=0;
      while(start<Math.min(savedText.length,value.length)&&savedText[start]===value[start])start++;
      while(end<Math.min(savedText.length,value.length)-start&&savedText[savedText.length-1-end]===value[value.length-1-end])end++;
      if(start>=60)prefix=Math.max(prefix,start);
      if(end>=60)suffix=Math.max(suffix,end);
    }
    const text=savedText.slice(prefix,savedText.length-suffix);
    if(!text.trim()||/cart|gallery|scholarship|career|membership/.test(path))return [];
    // Navigation may mention every service. A narrow URL cannot prove broad fit.
    if(broad&&/ductless|mini.split|duct.repair|insulation|commercial|brands?|carrier|trane|american.standard|arcoaire|bryant|daikin|lennox|payne|rheem|ruud|tempstar/.test(path))return [];
    if(/residential/i.test(query)&&/commercial/.test(path))return [];
    const type=pageType(p.url),sentences=text.split(/(?<=[.!?])\s+|\n/).filter((s:string)=>s.length>=20);
    const passages=sentences.filter((s:string)=>{
      if(/\b(?:not|never|no longer|cannot|unable to)\b.{0,70}\b(?:offer|provid\w*|repair|servic\w*|install\w*|hvac|heating|cooling|serve|serving)\b/i.test(s))return false;
      if(intent==='coverage')return /serv(?:e|es|ing|ice.area)|coverage/i.test(s)&&(!location||s.toLowerCase().includes(location));
      if(intent==='experience')return /since\s+\d{4}|\d+\s*years?|experience|licen[cs]|certifi/i.test(s)&&/hvac|heating|cooling|air.condition/i.test(s);
      if(broad)return /hvac|heating|cooling|air.condition/i.test(s)&&/servic|repair|install|maint/i.test(s);
      return matchOffering(service,raw.industry??service,[{value:s,excerpt:s,url:p.url}]).eligible;
    });
    if(!passages.length)return [];
    if(type==='geographic coverage'&&/\/(?:service-areas?|locations?|coverage)\/[^/]+/.test(path)&&!path.includes(location.replace(/\s+/g,'-')))return [];
    const geo=location&&text.toLowerCase().includes(location)?2:scopeKnown?1:0;
    if(!geo)return [];
    const pathConcepts=serviceConcepts(path.replace(/[/_-]/g,' '));
    const specificity=required.filter(w=>pathConcepts.includes(w)).length;
    const appropriate=intent==='coverage'?type==='geographic coverage':intent==='experience'?type==='identity and credentials'||type==='home':
      ['repair service','service information','home'].includes(type);
    if(!appropriate)return [];
    const overview=broad&&intent==='service'&&(type==='home'||/^\/(services?|residential)\/?$/.test(path));
    return [{url:p.url,intent,score:geo+specificity*3+(overview?10:type==='home'?0:4),passages:[...new Set(passages)].sort().slice(0,3)}];
  }).sort((a,b)=>b.score-a.score||a.url.localeCompare(b.url));
  // One relevant primary page; a request route must be linked from that page.
  const primary=ranked[0];if(!primary)return [];
  const route=pages.filter(p=>(pages.find(q=>q.url===primary.url)?.links??[]).includes(p.url)&&pageType(p.url)==='request route'&&/request|contact|book|schedule/i.test(p.text??''))
    .sort((a,b)=>a.url.localeCompare(b.url))[0];
  return [primary,...(route&&route.url!==primary.url?[{url:route.url,intent:'request',score:0,passages:['Existing request route linked from the relevant page.']}]:[])];
}
