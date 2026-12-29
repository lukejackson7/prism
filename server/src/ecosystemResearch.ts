import {canonicalPageKey} from './retrievalEvidence.js';
import {sourceHost,sourceRole} from './competitiveSources.js';
type Row=Record<string,any>;
const normalized=(s:unknown)=>String(s??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
/** A discovery observation is never a verified listing or a missing-listing claim. */
export function ecosystemPlan(raw:Row,visibility:Row={}){
 const a=raw.analysis??{},name=a.identity?.value??'',services=(a.services??[]).slice(0,3).map((s:Row)=>s.value),areas=(a.areas??[]).slice(0,2).map((s:Row)=>s.value);
 const candidates:Row[]=[];
 const add=(url:unknown,provenance:string,responseId?:number)=>{try{const u=new URL(String(url));if(!/^https?:$/.test(u.protocol)||u.username||u.password||(sourceHost(u.href)===sourceHost(raw.url)||sourceHost(u.href).endsWith('.'+sourceHost(raw.url))))return;
   const key=canonicalPageKey(u.href);if(!candidates.some(c=>c.key===key))candidates.push({url:u.href,key,provenance,responseId,role:sourceRole(u.href,raw.url)});}catch{}};
 for(const o of visibility.observations??[]){for(const c of o.citations??[])add(typeof c==='string'?c:c.url,'AI citation observation',o.id);for(const c of o.retrieval?.sources??[])add(c.url,'AI retrieved source; citation support unverified',o.id);}
 for(const p of raw.pages??[])for(const link of p.links??[])if(/licen|certif|dealer|contractor|member|association|chamber|review|bbb|yelp/i.test(link))add(link,'Relevant official-site outbound link');
 const context=[name,...areas].filter(Boolean).join(' ');
 const industry=String(raw.industry??'');
 const specialist=/hvac|heating|cooling|air.condition/i.test(industry)?'HVAC contractor licensing authorized equipment dealers':/pool/i.test(industry)?'pool service professional association certification':/electric|plumb/i.test(industry)?'trade contractor license registry':/medical|dental/i.test(industry)?'professional license registry provider directory':`${industry} professional association directory`;
 const questions=[{kind:'branded organic and local',query:`${context} business profile address phone reviews`,value:'Verify entity identity and public purchasing information'},
 ...services.map((s:string)=>({kind:'unbranded commercial',query:`${s} ${areas.join(' ')} provider`,value:'Find eligible alternatives and inspect service-specific evidence'})),
 {kind:'industry corroboration',query:`${context} ${specialist}`,value:'Identify applicable registries and affiliations; inspect original records'},
 {kind:'independent mentions',query:`"${name}" ${areas.join(' ')} news projects`,value:'Locate independent accounts of relevant experience; verify ownership and syndication before treating as corroboration'}];
 const verifiedDetails=(a.differentiators??[]).filter((c:Row)=>c.confidence==='high'&&/certif|licen|authorized|dealer|member/i.test(c.value+' '+c.excerpt)).slice(0,2);
 for(const c of verifiedDetails)questions.push({kind:'credential verification',query:`${context} ${c.value}`,value:'Check the specific published credential against the issuer; do not infer eligibility from industry alone'});
 return {version:1,name,services,areas,candidates:candidates.slice(0,8),questions,limits:{maxPages:8,freshnessDays:7,additionalPaidRequests:0},
   deeperResearch:{authorizationRequired:true,proposedBudgetRange:[2,5],reason:'Authorize only unresolved purchasing, identity or corroboration questions after reviewing current coverage.',estimateStatus:'Planning envelope, not a provider quote. Existing provider reservation and operation cap must authorize dispatch.'},
   limitations:['Snippets and AI answers are discovery leads only.','Unavailable sources do not establish absent listings.','Repeated citations do not establish ranking factors or independent corroboration.']};
}
export function inspectEcosystemSource(raw:Row,candidate:Row,source:Row,observedAt:string):Row{
 const pages:Row[]=source.pages??[],name=normalized(raw.analysis?.identity?.value),own=sourceHost(raw.url);
 const contacts=(raw.analysis?.contacts??[]).map((c:Row)=>normalized(c.value)).filter((v:string)=>v.length>=7);
 const passages=pages.filter(p=>p.status===200&&typeof p.text==='string').map(p=>({url:p.url,excerpt:p.text.slice(0,24000),observedAt}));
 const text=normalized(passages.map(p=>p.excerpt).join(' '));
 const named=!!name&&name.length>=5&&text.includes(name),linked=pages.some(p=>(p.links??[]).some((u:string)=>sourceHost(u)===own));
 const contact=contacts.some((v:string)=>text.includes(v));
 const identity=named&&(linked||contact)?'matched':'unresolved';
 return {...candidate,observedAt,identity,identityBasis:{named,officialLink:linked,matchingContact:contact},passages,
   status:passages.length?'inspected':'unavailable',independence:'unverified',
   disposition:identity==='matched'?'Verified identity association; individual factual claims still require passage review':'No target business fact admitted',
   missingListing:false,causality:'Observation only; no ranking mechanism established'};
}
