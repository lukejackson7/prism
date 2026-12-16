type Row=Record<string,any>;
const clean=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
// These are observable purchasing details, not purported AI ranking factors.
const features=[
  {id:'estimate',key:'services',pattern:/\b(?:written|itemized|on-site) (?:repair )?(?:estimate|inspection|scope)|estimate includes/i,work:'Explain the inspection and written estimate process, including scope, approval steps and exclusions'},
  {id:'pricing',key:'services',pattern:/\b(?:call-out|diagnostic|service call|after-hours) (?:fees?|charges?)|\b(?:parts and labor|itemized pricing)\b/i,work:'Publish owner-approved diagnostic fees and explain parts, labor and after-hours charges, including what needs an inspection'},
  {id:'emergency',key:'services',pattern:/\b(?:24\/7|24-hour|emergency repair|emergency garage door)/i,work:'Explain emergency repair availability, contact steps, coverage and scheduling limits using owner-confirmed facts'},
  {id:'same-day',key:'services',pattern:/\bsame[- ]day (?:repair|service|appointment)/i,work:'Explain how customers can confirm same-day repair availability, parts availability and scheduling limitations'},
  {id:'warranty',key:'services',pattern:/\b(?:repair|parts|labor|workmanship) warrant(?:y|ies)/i,work:'Describe the owner-confirmed repair warranty, covered work, exclusions and claim process'}
];

export function independentComparisons(raw:Row,saved:Row[],competitorName:string){
  const pages:Row[]=(raw.pages??[]).filter((p:Row)=>p.text&&p.url);
  const services:Row[]=raw.analysis?.services??[];
  if(!pages.length||!services.length)return [];
  const related=(text:string)=>services.some(s=>clean(text).includes(clean(s.value))||
    /garage door/i.test(s.value)&&/garage door/i.test(text));
  const target=pages.filter(p=>related(p.text));
  if(!target.length)return [];
  return features.flatMap(feature=>{
    if(pages.some(p=>feature.pattern.test(p.text)))return [];
    const evidence=saved.flatMap(b=>(b.pages??[]).filter((p:Row)=>related(p.text)).flatMap((p:Row)=>
      String(p.text).split(/(?<=[.!?])\s+|\n/).filter(s=>feature.pattern.test(s)&&s.length>=35&&
        !/\b(?:not|never|no longer|do not|does not)\b/i.test(s)).slice(0,2).map(excerpt=>({url:p.url,excerpt,observedAt:b.observedAt}))));
    if(!evidence.length)return [];
    const page=target[0],excerpt=String(page.text).slice(0,600);
    return [{key:feature.key,feature:feature.id,problem:`Sampled service content does not explain ${feature.id} details documented by ${competitorName}`,
      targetEvidence:[{url:page.url,excerpt}],competitorEvidence:evidence,
      work:feature.work,lesson:feature.work,
      scope:{searchedUrls:pages.map(p=>p.url),absence:'Not found in saved pages; this does not establish absence across the entire website or lack of the service'},
      limitation:'This is an observed content difference, not a proven explanation of AI selection.'}];
  });
}
