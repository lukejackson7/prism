import {canonicalPageKey} from './retrievalEvidence.js';
import {sourceHost,sourceRole} from './competitiveSources.js';
type Row=Record<string,any>;
const normalized=(s:unknown)=>String(s??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
/** A discovery observation is never a verified listing or a missing-listing claim. */
export function ecosystemPlan(raw:Row,visibility:Row={}){
 const a=raw.analysis??{},name=a.identity?.value??'',services=(a.services??[]).slice(0,3).map((s:Row)=>s.value),areas=[...new Set<string>([raw.researchLocation,...(a.areas??[]).map((s:Row)=>s.value)].filter(Boolean))].slice(0,2);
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
 questions.push({kind:'public profiles',query:`${context} public business profiles contact booking`,value:'Inspect identity and purchasing paths on public profiles'},
 {kind:'industry directories',query:`${context} ${specialist} directory`,value:'Find relevant trade and issuer records'},
 {kind:'credential verification',query:`${context} license certification issuer verification`,value:'Inspect issuer records; do not infer credentials'});
 return {version:2,name,services,areas,sourcePool:candidates,candidates:prioritizeSources(raw,candidates),questions,limits:{maxPages:8,freshnessDays:7,additionalPaidRequests:0},
   deeperResearch:{authorizationRequired:true,proposedBudgetRange:[2,5],reason:'Authorize only unresolved purchasing, identity or corroboration questions after reviewing current coverage.',estimateStatus:'Planning envelope, not a provider quote. Existing provider reservation and operation cap must authorize dispatch.'},
   limitations:['Snippets and AI answers are discovery leads only.','Unavailable sources do not establish absent listings.','Repeated citations do not establish ranking factors or independent corroboration.']};
}
/** Selection uses relevance, source role and diversity, never discovery order. */
export function prioritizeSources(raw:Row,candidates:Row[],limit=8):Row[]{
 const terms=[raw.analysis?.identity?.value,...(raw.analysis?.services??[]).map((c:Row)=>c.value),...(raw.analysis?.areas??[]).map((c:Row)=>c.value)].flatMap(v=>normalized(v).split(' ')).filter(v=>v.length>3);
 const scored=candidates.map((c):Row=>{const label=normalized(c.url+' '+(c.title??'')+' '+(c.kind??''));
 const role=/licen|registry|certif|credential|issuer|dealer/.test(label)?'credential':/profile|bbb|yelp|chamber|directory|business/.test(label)?'profile':/news|project|press|mention/.test(label)?'mention':'commercial';
 const score=(role==='credential'?9:role==='profile'?7:role==='mention'?5:2)+new Set(terms.filter(t=>label.includes(t))).size*2+(c.provenance?.includes('outbound')?4:0);
 return {...c,selectionRole:role,selectionScore:score,selectionReason:'Business/service/geographic relevance, original-record value and source diversity'};}).sort((a,b)=>b.selectionScore-a.selectionScore||a.url.localeCompare(b.url));
 const selected:Row[]=[],hosts=new Map<string,number>();
 for(const role of ['credential','profile','commercial','mention']){const c=scored.find(c=>c.selectionRole===role&&!hosts.has(sourceHost(c.url)))??scored.find(c=>c.selectionRole===role&&(hosts.get(sourceHost(c.url))??0)<2);if(c&&selected.length<limit){selected.push(c);hosts.set(sourceHost(c.url),(hosts.get(sourceHost(c.url))??0)+1);}}
 for(const c of scored)if(selected.length<limit&&!selected.some(s=>s.key===c.key)&&(hosts.get(sourceHost(c.url))??0)<2){selected.push(c);hosts.set(sourceHost(c.url),(hosts.get(sourceHost(c.url))??0)+1);}
 return selected;
}
export function inspectEcosystemSource(raw:Row,candidate:Row,source:Row,observedAt:string):Row{
 const pages:Row[]=source.pages??[],name=normalized(raw.analysis?.identity?.value),own=sourceHost(raw.url);
 const contacts=(raw.analysis?.contacts??[]).map((c:Row)=>normalized(c.value)).filter((v:string)=>v.length>=7);
 const passages=pages.filter(p=>p.status===200&&typeof p.text==='string').map(p=>({url:p.url,excerpt:p.text.slice(0,24000),structuredData:p.structuredData,observedAt}));
 const text=normalized(passages.map(p=>p.excerpt+' '+JSON.stringify(p.structuredData??[])).join(' '));
 const named=!!name&&name.length>=5&&text.includes(name),linked=pages.some(p=>(p.links??[]).some((u:string)=>sourceHost(u)===own));
 const contact=contacts.some((v:string)=>text.includes(v));
 const publishedIds=[...String((raw.pages??[]).map((p:Row)=>p.text??'').join(' ')).matchAll(/\bTACL[A-Z]*\d+[A-Z]*\b/gi)].map(m=>normalized(m[0]));
 const credential=publishedIds.some(id=>(' '+text+' ').includes(' '+id+' '));
 const identity=named&&(linked||contact||credential)?'matched':'unresolved';
 return {...candidate,observedAt,identity,identityBasis:{named,officialLink:linked,matchingContact:contact,matchingPublishedCredentialId:credential},passages,
   status:passages.length?'inspected':'unavailable',independence:'unverified',
   disposition:identity==='matched'?'Verified identity association; individual factual claims still require passage review':'No target business fact admitted',
   missingListing:false,causality:'Observation only; no ranking mechanism established'};
}
