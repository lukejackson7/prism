import {serviceConcepts as scopeConcepts} from './serviceMatching.js';
import {cachedTextTransform} from './textCache.js';
import {conceptEvidence,serviceDetails} from './serviceSemantics.js';
import {uniqueEvidence,repairServiceContext} from './recommendationQuality.js';
type Row=Record<string,any>;
const clean=cachedTextTransform((s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim());
// These are observable purchasing details, not purported AI ranking factors.
const features=[
  {id:'estimate',key:'services',pattern:/\b(?:written|itemized|on-site) (?:repair )?(?:estimate|inspection|scope)|estimate includes/i,work:'Explain the inspection and written estimate process, including scope, approval steps and exclusions'},
  {id:'pricing',key:'services',pattern:/\b(?:call-out|diagnostic|service call|after-hours) (?:fees?|charges?)|\b(?:parts and labor|itemized pricing)\b/i,work:'Publish owner-approved diagnostic fees and explain parts, labor and after-hours charges, including what needs an inspection'},
  {id:'emergency',key:'services',pattern:/\b(?:24\/7|24-hour|emergency repair|emergency garage door)/i,work:'Explain only documented emergency or around-the-clock service availability, contact steps, coverage and scheduling limits using owner-confirmed facts'},
  {id:'same-day',key:'services',pattern:/\bsame[- ]day (?:repair|service|appointment)/i,work:'Explain documented same-day response or visit availability and scheduling limits; distinguish a response or visit from completed repairs'},
  {id:'warranty',key:'services',pattern:/\b(?:repair|parts|labor|workmanship) warrant(?:y|ies)/i,work:'Describe the owner-confirmed repair warranty, covered work, exclusions and claim process'}
];

export function independentComparisons(raw:Row,saved:Row[],competitorName:string){
  const pages:Row[]=(raw.pages??[]).filter((p:Row)=>p.text&&p.url);
  const services:Row[]=raw.analysis?.services??[];
  if(!pages.length||!services.length)return [];
  const related=(text:string)=>services.some(s=>clean(text).includes(clean(s.value))||
    /garage door/i.test(s.value)&&/garage door/i.test(text));
  const labels=services.map(s=>scopeConcepts(s.value));
  const domainWords=[...new Set(labels.flat())].filter(w=>labels.filter(words=>words.includes(w)).length>1&&!/^(?:repair|installation|commercial|residential|weekly|clean|maintenance)$/.test(w));
  const target=pages.filter(p=>related(p.text));
  if(!target.length)return [];
  return features.flatMap(feature=>{
    const targetClaims=[...pages,...Object.values(raw.analysis??{}).flatMap(v=>Array.isArray(v)?v:[])].flatMap((p:Row)=>conceptEvidence(p.text??p.excerpt??'',feature.id).map(excerpt=>({url:p.url,excerpt})));
    const evidence=uniqueEvidence(saved.flatMap(b=>(b.pages??[]).filter((p:Row)=>related(p.text)).flatMap((p:Row)=>
      String(p.text).split(/(?<=[.!?])\s+|\n/).filter(s=>conceptEvidence(s,feature.id).length&&s.length>=35&&
        (feature.id!=='warranty'||related(s)||domainWords.some(w=>scopeConcepts(s).includes(w)))&&
        !/\b(?:not|never|no longer|do not|does not)\b/i.test(s)).slice(0,2).map(excerpt=>({url:p.url,excerpt,observedAt:b.observedAt})))));
    if(!evidence.length)return [];
    const repairContext=repairServiceContext(raw);
    if(!repairContext&&['emergency','same-day','warranty','pricing'].includes(feature.id))return [];
    const details=repairContext?serviceDetails[feature.id]??[]:[{label:'written quote and approval steps',pattern:/written|approv/i}];
    const missingDetails=targetClaims.length?details.filter(d=>evidence.some(e=>d.pattern.test(e.excerpt))&&!targetClaims.some(e=>d.pattern.test(e.excerpt))).map(d=>d.label):[];
    if(targetClaims.length&&!missingDetails.length)return [];
    const page=target[0],excerpt=String(page.text).slice(0,600);
    return [{key:feature.key,feature:feature.id,semanticStatus:targetClaims.length?'needs_detail':'missing_information',existingClaims:targetClaims,missingDetails,problem:targetClaims.length?`Existing ${feature.id} information needs more detail: ${missingDetails.join(', ')} documented by ${competitorName}`:`Sampled service content does not explain ${feature.id} details documented by ${competitorName}`,
      targetEvidence:targetClaims.length?targetClaims.slice(0,2):[{url:page.url,excerpt}],competitorEvidence:evidence,
      work:targetClaims.length?`Expand the existing ${feature.id} explanation only with owner-confirmed ${missingDetails.join(', ')}. Preserve the documented claim.`:repairContext?feature.work:'Explain how customers request a written quote for the documented services, what information is needed and how scope is approved. Confirm the process with the owner; do not invent prices.',lesson:repairContext?feature.work:'Explain quote requirements and scope approval for the documented services.',
      scope:{searchedUrls:pages.map(p=>p.url),absence:targetClaims.length?'The basic claim is already documented; these specific competitor details were not found in the saved matching claims. This does not establish lack of the service.':'Not found in saved pages; this does not establish absence across the entire website or lack of the service'},
      limitation:'This is an observed content difference, not a proven explanation of AI selection.'}];
  });
}
