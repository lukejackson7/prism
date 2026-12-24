import {classifyAnswer} from './answerClassification.js';
import {extractCompetitors} from './competitorIdentity.js';
import {canonicalPageKey,inlineReferences} from './retrievalEvidence.js';

type Row=Record<string,any>;
export const sourceHost=(v:string)=>{try{return new URL(v).hostname.toLowerCase().replace(/^www\./,'');}catch{return '';}};
export function pageType(url:string){
  let path='';try{path=new URL(url).pathname;}catch{return 'unknown';}
  if(/repair|diagnos|troubleshoot/i.test(path))return 'repair service';
  if(/service.area|areas.we.serve|location|coverage/i.test(path))return 'geographic coverage';
  if(/pric|estimat|financ|warrant/i.test(path))return 'commercial terms';
  if(/contact|request|book/i.test(path))return 'request route';
  if(/about|team|licen|credential/i.test(path))return 'identity and credentials';
  if(/review|testimonial/i.test(path))return 'reputation';
  if(/service|solution/i.test(path))return 'service information';
  return path==='/'?'home':'other';
}
export function sourceRole(url:string,official:string,competitorHosts:string[]=[]){
  const h=sourceHost(url),own=sourceHost(official);
  if(h&&own&&(h===own||h.endsWith('.'+own)))return 'first-party';
  if(/\.gov$/.test(h))return 'regulator or public authority';
  if(/(^|\.)(yelp\.com|trustpilot\.com|google\.com)$/.test(h))return 'review platform';
  if(/(^|\.)(bbb\.org|chamberofcommerce\.com)$/.test(h))return 'association or directory';
  if(competitorHosts.includes(h))return 'competitor-owned comparison';
  if(/(^|\.)(forbes\.com|statesman\.com|austinchronicle\.com|tycoonstory\.com)$/.test(h))return 'editorial publication; editorial independence unverified';
  return 'unknown third-party';
}
function sourceDimensions(text:string,basis:string){
  const patterns:Record<string,RegExp>={service:/repair|install|service|equipment|pump|heater|filter|chiller|boiler/i,
    geography:/serv(?:e|es|ing)|service.area|Austin|Texas|neighborhood|coverage/i,
    'commercial terms':/\$|fee|waiv|estimat|quot|pric|warrant|schedul|available|emergency|24\/7/i,
    credentials:/licen[cs]|insured|certifi|\bCPO\b|\bPHTA\b|\bTDLR\b/i,
    experience:/since\s+\d{4}|\d+\s*(?:years?|decades?)|founded|experience|project/i,
    reputation:/review|rating|stars?|complaint|reputation/i};
  const passages=text.split(/\n|(?<=[.!?])\s+(?=[A-Z])/).filter(s=>s.trim());
  return Object.entries(patterns).map(([dimension,pattern])=>({dimension,basis,passages:passages.filter(s=>pattern.test(s)).slice(0,3),
    status:passages.some(s=>pattern.test(s))?'Observed wording; factual truth and relevance require review':'Not established in the reviewed passage'}));
}

// Automatic relationships describe answer attribution. Entailment, editorial
// independence and current business truth require separate source review.
export function competitiveSources(visibility:Row,library:Row[]=[]){
  const observations:Row[]=visibility.observations??[];
  const records=observations.flatMap(o=>{
    const refs=[...inlineReferences(o.answer??''),...(o.citations??[]).map((url:string)=>({url,claim:'',provenance:'saved citation'})),
      ...(o.retrieval?.citations??[]).map((c:Row)=>({...c,provenance:'native citation'})),
      ...(o.retrieval?.sources??[]).map((c:Row)=>({...c,claim:'',provenance:'provider source only'}))];
    const entities=[...new Map([...extractCompetitors(o.answer??'',o.citations??[],o.query),...(visibility.observedCompetitors??[]).filter((c:Row)=>c.responseId===o.id)]
      .map((c:Row)=>[c.name+'|'+sourceHost(c.url??''),c])).values()];
    return entities.map(c=>{
      const classification=classifyAnswer(o.answer??'',[c.name],sourceHost(c.url??''),entities.filter(e=>e!==c).map(e=>e.name),o.query);
      const relationships=refs.flatMap((ref:Row)=>{
        const official=sourceHost(c.url??'')&&sourceHost(ref.url)===sourceHost(c.url);
        const named=String(ref.claim??'').toLowerCase().includes(String(c.name).toLowerCase());
        if(!official&&!named)return [];
        const pages=library.flatMap(b=>(b.pages??[]).map((p:Row)=>({...p,observedAt:p.observedAt??b.observedAt??null}))).filter(p=>canonicalPageKey(p.url)===canonicalPageKey(ref.url));
        const occurrences:{start:number;end:number;kind:string}[]=[];
        for(const [kind,value] of [['url',ref.url],['passage',ref.claim]] as const){
          if(!value)continue;let start=String(o.answer??'').indexOf(value);
          while(start>=0){occurrences.push({start,end:start+value.length,kind});start=String(o.answer??'').indexOf(value,start+value.length);}
        }
        return [{originalUrl:ref.url,canonicalUrl:canonicalPageKey(ref.url),pageType:pageType(ref.url),role:sourceRole(ref.url,c.url??'',entities.filter(e=>e!==c).map(e=>sourceHost(e.url??''))),
          artifactRef:`response:${o.id}`,occurrences,
          provenance:ref.provenance,answerPassage:ref.claim||'',mapping:official?'provider-attributed official host association':'named answer passage',ownership:'Unverified unless separately reviewed against official business evidence',
          sourcePassages:pages.map(p=>({url:p.url,excerpt:p.text,observedAt:p.observedAt??null})),
          dimensions:sourceDimensions(pages.length?pages.map(p=>p.text??'').join('\n'):ref.claim||classification.excerpt,pages.length?'saved page text':'provider answer claim; source content unavailable'),
          independence:'unknown',originFamily:null,corroboration:'Unverified; shared host or repeated citation is not independent same-claim support'}];
      });
      return {responseId:o.id,provider:o.provider,model:o.model??null,channel:o.channel??null,question:o.query,intent:o.intent,observedAt:o.observedAt??null,
        name:c.name,officialUrl:c.url??'',classification:classification.classification==='citation'?'source_only':classification.classification,
        reviewRequired:classification.reviewRequired,answerPassage:classification.excerpt,
        relationships:[...new Map(relationships.map(r=>[r.canonicalUrl+'|'+r.provenance,r])).values()]};
    });
  });
  const patterns=[...new Set(records.filter(r=>!r.reviewRequired&&['direct_recommendation','shortlist_inclusion'].includes(r.classification)).map(r=>r.name))].map(name=>{
    const selections=records.filter(r=>r.name===name&&!r.reviewRequired&&['direct_recommendation','shortlist_inclusion'].includes(r.classification));
    return {name,responseIds:[...new Set(selections.map(r=>r.responseId))],providers:[...new Set(selections.map(r=>r.provider))],
      distinctQuestions:[...new Set(selections.map(r=>r.question))],pageTypes:[...new Set(selections.flatMap(r=>r.relationships.filter(s=>s.role==='first-party').map(s=>s.pageType)))],
      limitation:'Descriptive pattern only. Provider repetitions of one purchasing question are one intent. No causal effect is established.'};
  });
  return {version:1 as const,records,patterns,limitation:'Answer claims and exact cited URLs are preserved. Unfetched content, business eligibility, claim support, syndication and source independence stay unverified.'};
}
