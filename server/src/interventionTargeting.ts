import {sourceHost,pageType} from './competitiveSources.js';
import {serviceConcepts,matchOffering,questionScope} from './serviceMatching.js';
import {sameArea} from './scope.js';
type Row=Record<string,any>;

/** Use the saved page's own content, excluding menus, related cards and reviews. */
export function primaryPageText(p:Row,pages:Row[]=[]){
  const saved=String(p.text??'');let prefix=0,suffix=0;
  for(const other of pages.filter(q=>q.url!==p.url&&q.text!==p.text)){
    const value=String(other.text??'');let start=0,end=0;
    while(start<Math.min(saved.length,value.length)&&saved[start]===value[start])start++;
    while(end<Math.min(saved.length,value.length)-start&&saved[saved.length-1-end]===value[value.length-1-end])end++;
    if(start>=60)prefix=Math.max(prefix,start);
    if(end>=60)suffix=Math.max(suffix,end);
  }
  const h1=(p.headings??[]).find((h:Row)=>String(h.level).replace('h','')==='1')?.text;
  const headingStart=h1?saved.indexOf(h1):-1;
  if(headingStart>=0)prefix=Math.max(prefix,headingStart);
  // Older crawls joined adjacent heading/paragraph elements without whitespace.
  // Restore that known boundary for matching; original saved bytes stay intact.
  const body=saved.slice(prefix,saved.length-suffix);
  const text=h1?body.split(h1).join(h1+' '):body;
  const end=text.search(/what our customers are saying|customer reviews|related services|more (?:AC|heating|plumbing).{0,30}solutions|complete list of home services|copyright|©/i);
  return end>=0?text.slice(0,end):text;
}

export function primaryServiceRelevant(raw:Row,p:Row,service=String(raw.industry??'')){
  const text=primaryPageText(p,raw.pages??[]);
  const heading=[p.title,...(p.headings??[]).filter((h:Row)=>String(h.level).replace('h','')==='1').map((h:Row)=>h.text)].join(' ');
  // A narrow page about another trade cannot qualify through shared company copy.
  if(/plumb/i.test(service)&&/hvac|air.filter|heating|cooling|pest|termite|lawn|electrical/i.test(heading)&&!/plumb/i.test(heading))return false;
  return text.split(/(?<=[.!?])\s+|\n/).some(s=>s.length>=10&&
    !/^\s*(?:Home Services|Show Services|Skip to|Related|More services)/i.test(s)&&
    (/\b(?:provid\w*|offer\w*|serv\w*|repair\w*|install\w*|plumb\w*|specializ\w*|licen[cs]\w*|team|experience)\b/i.test(s)||
      /build|construct|design|remodel/i.test(service)&&/\b(?:builds?|building|constructs?|construction|remodels?|remodeling|designs?|designing)\b/i.test(s))&&
    (matchOffering(service,raw.industry??service,[{value:/build/i.test(service)?s.replace(/\b(?:builds?|building)\b/gi,'builders'):s,excerpt:s,url:p.url}]).eligible||
      questionScope(service,raw.industry??service)==='general'&&serviceConcepts(service).length>0&&serviceConcepts(service).every(w=>serviceConcepts(s).includes(w))));
}

// Saved content only. Rank the buying task, never the crawl position.
export function interventionTargets(raw:Row,observation:Row){
  const query=String(observation.query),service=String(observation.service??'');
  const intent=/coverage|neighborhood|service.area/i.test(query)?'coverage':/experience|credential|licen/i.test(query)?'experience':'service';
  const pages:Row[]=(raw.pages??[]).filter((p:Row)=>sourceHost(p.url)===sourceHost(raw.url));
  const required=serviceConcepts(service),broad=/^(hvac|heating and cooling)$/i.test(service),general=questionScope(service,raw.industry??service)==='general';
  const location=String(observation.location??'').split(',')[0].trim().toLowerCase();
  const areas=raw.analysis?.areas??[];
  const scopeKnown=areas.some((a:Row)=>sameArea(a.value,observation.location));
  const ranked=pages.flatMap(p=>{
    const path=decodeURIComponent(new URL(p.url).pathname).toLowerCase();
    // A service page for a different known town is not an Austin buying target
    // merely because a shared footer mentions Austin. Keep shared overview URLs.
    const pathWords=path.replace(/[-_/]/g,' ');
    if(areas.some((a:Row)=>!sameArea(a.value,observation.location)&&String(a.value).trim().length>=4&&
      new RegExp('(?:^| )'+String(a.value).split(',')[0].trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?: |$)').test(pathWords)))return [];
    const text=primaryPageText(p,pages);
    if(!primaryServiceRelevant(raw,p,service))return [];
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
      ['repair service','service information','home'].includes(type)||general&&type==='geographic coverage';
    if(!appropriate)return [];
    const overview=general&&intent==='service'&&(type==='home'||/\/(?:our-services|services?|residential|plumbing)\/?$/.test(path));
    return [{url:p.url,intent,score:geo+specificity*3+(overview?10:type==='home'?0:4),passages:[...new Set(passages)].sort().slice(0,3)}];
  }).sort((a,b)=>b.score-a.score||a.url.localeCompare(b.url));
  // One relevant primary page; a request route must be linked from that page.
  const primary=ranked[0];if(!primary)return [];
  const route=pages.filter(p=>(pages.find(q=>q.url===primary.url)?.links??[]).includes(p.url)&&pageType(p.url)==='request route'&&/request|contact|book|schedule/i.test(p.text??''))
    .sort((a,b)=>a.url.localeCompare(b.url))[0];
  return [primary,...(route&&route.url!==primary.url?[{url:route.url,intent:'request',score:0,passages:['Existing request route linked from the relevant page.']}]:[])];
}
