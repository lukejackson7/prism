import {validatedResearchLeads} from './semanticResearch.js';
import {canonicalPageKey,sourceEvidenceKey} from './retrievalEvidence.js';
import {sourceHost,sourceRole} from './competitiveSources.js';
import {physicalAddress} from './scope.js';
import {distinctResearchQuestions} from './researchQuestionIdentity.js';
type Row=Record<string,any>;
const normalized=(s:unknown)=>String(s??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
/** A discovery observation is never a verified listing or a missing-listing claim. */
export function ecosystemPlan(raw:Row,visibility:Row={}){
 const a=raw.analysis??{},name=a.identity?.value??'',services=(a.services??[]).filter((s:Row)=>!['unrelated','adjacent'].includes(s.relevance)).slice(0,3).map((s:Row)=>s.value),areas=raw.researchLocation?[String(raw.researchLocation)]:[...new Set<string>((a.areas??[]).map((s:Row)=>s.value).filter(Boolean))].slice(0,1);
 const candidates:Row[]=[];
 const add=(url:unknown,provenance:string,responseId?:number,title?:string)=>{try{const u=new URL(String(url));if(!/^https?:$/.test(u.protocol)||u.username||u.password||(sourceHost(u.href)===sourceHost(raw.url)||sourceHost(u.href).endsWith('.'+sourceHost(raw.url))))return;
   const key=sourceEvidenceKey(u.href);if(!candidates.some(c=>c.key===key))candidates.push({url:u.href,key,title,provenance,responseId,role:sourceRole(u.href,raw.url)});}catch{}};
 for(const o of visibility.observations??[]){for(const c of o.citations??[])add(typeof c==='string'?c:c.url,'AI citation observation',o.id,c.title);for(const c of o.retrieval?.sources??[])add(c.url,'AI retrieved source; citation support unverified',o.id,c.title);}
 for(const p of raw.pages??[])for(const link of [...p.links??[],...p.externalLinks??[]])if(/licen|certif|dealer|contractor|member|association|chamber|review|bbb|yelp|gaf\.|guildquality|houzz|award|winners?|finalists?|case.stud|\.pdf(?:[?#]|$)/i.test(link))add(link,'Relevant official-site outbound link');
 const industry=String(raw.industry??'');
 // Competitor/market discovery already has its own workflow. Do not buy it again
 // for every target, or repeat profile/directory/license synonyms as new questions.
 const questions=[{kind:'branded organic and local',query:`"${name}" ${areas.join(' ')} ${industry} business profile address phone`,value:'Verify target identity, local representation and inquiry route',expectedValue:10},
 {kind:'independent mentions',query:`"${name}" ${areas.join(' ')} ${services[0]??industry} projects reviews chamber industry certification manufacturer directory`,value:'Find service-specific records, reviews and original credential or business listings; assess attribution separately from editorial independence',expectedValue:7}];
 const leads=validatedResearchLeads(raw,raw.ecosystemResearch?.researchLeads??a.researchLeads);
 for(const lead of leads)questions.push({kind:lead.dimension==='credentials'?'credential verification':lead.dimension==='original'||lead.dimension==='publication'?'original evidence and publication':'business-specific '+lead.dimension,query:lead.query,value:lead.rationale,expectedValue:lead.dimension==='credentials'?11:8});
 if(raw.ecosystemResearch?.reviewInspectedSources)questions.push({kind:'inspected source opportunities',query:`"${name}" ${areas.join(' ')} derive commercially useful corrective and competitive interventions from official evidence and inspected records, including substantive work on an already-correct site`,value:'Resolve specific source-supported interventions from inspected records; empty findings are valid',expectedValue:12});
 // Distinct grounded issuer/publication questions are not synonyms merely
 // because they share a research family. Keep the existing four-request cap.
 const distinct=distinctResearchQuestions(questions.sort((a,b)=>b.expectedValue-a.expectedValue));
 // A cluster of unresolved designations must not consume every question slot.
 // Preserve exact distinct leads for later, bounded follow-up, while allowing
 // business/project representation to be explored in this same pass.
 let credentialCount=0;
 const diversified=distinct.filter(q=>q.kind!=='credential verification'||++credentialCount<=2);
 const rankedQuestions=[...diversified,...distinct.filter(q=>!diversified.includes(q))].slice(0,4);
 return {version:5,name,services,areas,sourcePool:candidates,candidates:prioritizeSources(raw,candidates),questions:rankedQuestions,limits:{maxPages:8,freshnessDays:7,additionalPaidRequests:0},
   deeperResearch:{authorizationRequired:true,proposedBudgetRange:[2,5],reason:'Authorize only unresolved purchasing, identity or corroboration questions after reviewing current coverage.',estimateStatus:'Planning envelope, not a provider quote. Existing provider reservation and operation cap must authorize dispatch.'},
   limitations:['Snippets and AI answers are discovery leads only.','Unavailable sources do not establish absent listings.','Repeated citations do not establish ranking factors or independent corroboration.']};
}
/** Selection uses relevance, source role and diversity, never discovery order. */
export function prioritizeSources(raw:Row,candidates:Row[],limit=8):Row[]{
 const recordKey=(url:string)=>{try{return sourceEvidenceKey(decodeURIComponent(url)).replace(/\/(?:customer-reviews|addressId\/[^/]+)$/i,'');}catch{return canonicalPageKey(url);}};
 const terms=[raw.analysis?.identity?.value,...(raw.analysis?.services??[]).map((c:Row)=>c.value),...(raw.analysis?.areas??[]).map((c:Row)=>c.value)].flatMap(v=>normalized(v).split(' ')).filter(v=>v.length>3);
 const scored=candidates.filter(c=>sourceRelevance(raw,c).eligible).sort((a,b)=>Number(/customer-reviews|addressId/i.test(a.url))-Number(/customer-reviews|addressId/i.test(b.url))).filter((c,i,all)=>all.findIndex(s=>recordKey(s.url)===recordKey(c.url))===i).map((c):Row=>{const label=normalized(c.url+' '+(c.title??''));
 const intervention=(raw.ecosystemResearch?.pendingFindings??[]).filter((f:Row)=>(f.verificationUrls??[]).some((u:string)=>sourceEvidenceKey(u)===sourceEvidenceKey(c.url)));
 const original=/agreement|invoice|public.contract|municipal|mud.*(?:packet|minutes)|project documentation|issuer|independent evidence|winners? book|finalists? list|awards?|case stud|certification/i.test(label+' '+(c.excerpt??''));
 const role=['credential','profile','mention','commercial'].includes(c.researchRole)?c.researchRole:/licen|registry|certif|credential|issuer|dealer/.test(label)?'credential':/profile|bbb|yelp|chamber|directory|business/.test(label)?'profile':/news|project|press|mention/.test(label)?'mention':'commercial';
 const broadIndex=/\/(?:results|search|login|signup|plan-review-and-permitting)(?:[/.?#]|$)/i.test(c.url)||/[?&](?:keywords|adkeyword)=/i.test(c.url);
 const score=(intervention.length?30:0)+(original?14:0)+(role==='credential'?9:role==='profile'?7:role==='mention'?5:2)+new Set(terms.filter(t=>label.includes(t))).size*2+(c.provenance?.includes('outbound')?4:0)-(broadIndex?24:0);
 return {...c,interventionSupport:intervention.length,originalRecordLead:original,selectionRole:role,selectionScore:score,selectionReason:'Business/service/geographic relevance, original-record value and source diversity'};}).sort((a,b)=>b.selectionScore-a.selectionScore||a.url.localeCompare(b.url));
 const selected:Row[]=[],hosts=new Map<string,number>();
 for(const c of scored.filter(c=>c.interventionSupport||c.originalRecordLead))if(selected.length<limit&&(c.interventionSupport||(hosts.get(sourceHost(c.url))??0)<2)){selected.push(c);hosts.set(sourceHost(c.url),(hosts.get(sourceHost(c.url))??0)+1);}
 for(const role of ['credential','profile','commercial','mention']){const c=scored.find(c=>!selected.includes(c)&&c.selectionRole===role&&!hosts.has(sourceHost(c.url)))??scored.find(c=>!selected.includes(c)&&c.selectionRole===role&&(hosts.get(sourceHost(c.url))??0)<2);if(c&&!selected.includes(c)&&selected.length<limit){selected.push(c);hosts.set(sourceHost(c.url),(hosts.get(sourceHost(c.url))??0)+1);}}
 for(const c of scored)if(selected.length<limit&&!selected.some(s=>recordKey(s.url)===recordKey(c.url))&&(hosts.get(sourceHost(c.url))??0)<2){selected.push(c);hosts.set(sourceHost(c.url),(hosts.get(sourceHost(c.url))??0)+1);}
 return selected;
}
/** Admission uses discovered metadata only, before crawling. Query text is not evidence. */
export function sourceRelevance(raw:Row,c:Row){
 let label='';try{const u=new URL(c.url);if(!/^https?:$/.test(u.protocol)||u.username||u.password)throw Error('Invalid source');label=normalized(decodeURIComponent(c.url)+' '+(c.title??'')+' '+(c.excerpt??''));}catch{return {eligible:false,reason:'Invalid source URL'};}
 const name=normalized(raw.analysis?.identity?.value).split(' ').filter(w=>!['and','llc','inc','co','company','corporation','the'].includes(w));
 const trade=normalized(raw.industry).split(' '),base=name.filter(w=>!trade.includes(w));
 const named=name.length>0&&name.every(w=>(' '+label+' ').includes(' '+w+' '))||base.length>=2&&base.every(w=>(' '+label+' ').includes(' '+w+' '));
 const outbound=String(c.provenance??'').includes('official-site outbound');
 // Public outbound links also include payment, login and generic product PDFs.
 // These consume the same inspection cap but cannot verify the target business.
 const route=new URL(c.url);
 if(/paylink|paytrace|checkout|payment|\/(?:login|signup)(?:[/?#]|$)/i.test(route.hostname+route.pathname)||[...route.searchParams.keys()].some(k=>/token|signature|amountReadOnly|invoiceReadOnly/i.test(k)))return {eligible:false,reason:'Transactional or account route; no business evidence inspection value'};
 // Exact original URLs retained by grounded, provider-discovered proposals may
 // be generic issuer document names. Requiring the business name in the URL
 // prevents retrieval of precisely the originals needed to verify that name.
 const dependency=(raw.ecosystemResearch?.pendingFindings??[]).some((f:Row)=>(f.verificationUrls??[]).some((url:string)=>sourceEvidenceKey(url)===sourceEvidenceKey(c.url)));
 if(!named&&!dependency&&/sample.{0,30}(?:guarantee|warranty)|(?:product|roof.deck).{0,20}(?:spec|data.sheet)|(?:specification|technical.data.sheet)/i.test(label))return {eligible:false,reason:'Generic product or sample document without a target-specific verification dependency'};
 const own=sourceHost(raw.url),official=own&&label.replace(/ /g,'').includes(own.replace(/[^a-z0-9]/g,''));
 // A known other city/state record is not a local record even for the same brand.
 const addressCities=(raw.analysis?.contacts??[]).filter((c:Row)=>c.confidence==='high'&&(raw.pages??[]).some((p:Row)=>p.url===c.url&&String(p.text??'').includes(c.excerpt))).flatMap((c:Row)=>{
   const city=physicalAddress(c.excerpt)?.match(/,\s*([^,]+),?\s+[A-Z]{2}\s+\d{5}/i)?.[1];return city?[city]:[];
 });
 const places:string[]=[...(raw.researchLocation?[raw.researchLocation]:(raw.analysis?.areas??[]).map((a:Row)=>a.value)),...addressCities].filter(Boolean).map((v:unknown)=>normalized(String(v).split(',')[0]));
 const geographicPath=String(c.url).match(/\/(?:texas|tx)\/([^/?#]+)/i)?.[1];
 if(geographicPath&&places.length&&!places.some(p=>normalized(geographicPath)===p)&&!/profile|plumber|contractor|business|license/.test(geographicPath))return {eligible:false,reason:'Listing geography differs from verified target locations'};
 if(/\/(?:us\/)?(?:mo|ca|fl|ny|oh|az)\//i.test(String(c.url))&&/austin/i.test(places.join(' ')))return {eligible:false,reason:'Out-of-market listing'};
 const wrongTrade=/plumb/i.test(raw.industry??'')&&/electrician|hvacfind|termite|pest.control/.test(label)&&!/plumb/.test(label);
 if(wrongTrade)return {eligible:false,reason:'Different service; industry association does not establish plumbing relevance'};
 if(/\/donors?\/|scholarship|obituar|job.opening|careers?\//i.test(String(c.url)))return {eligible:false,reason:'No service purchasing or business corroboration value in this source type'};
 if(!named&&!official&&!outbound&&!dependency)return {eligible:false,reason:'No target-business association in discovered source metadata; competitor or market lead only'};
 if(/(?:checkbook|edims\/document|permits\/|\/search(?:\?|\/)|\/login|\/signup)/i.test(String(c.url))&&!named)return {eligible:false,reason:'Broad index or document without a target record'};
 return {eligible:true,reason:dependency?'Grounded proposal original-document dependency; inspect subject and claim before admission':outbound?'Direct official-site link; inspect eligibility and subject': 'Named target record; inspect identity and individual claims'};
}
export function inspectEcosystemSource(raw:Row,candidate:Row,source:Row,observedAt:string):Row{
 const pages:Row[]=source.pages??[],name=normalized(raw.analysis?.identity?.value),own=sourceHost(raw.url);
 // Only exact grounded official contact claims may reconcile punctuation variants.
 const contacts=(raw.analysis?.contacts??[]).filter((c:Row)=>c.confidence==='high'&&(raw.pages??[]).some((p:Row)=>p.url===c.url&&String(p.text??'').includes(c.excerpt))).map((c:Row)=>normalized(c.value)).filter((v:string)=>v.length>=7);
 const passages=pages.filter(p=>p.status===200&&typeof p.text==='string').map(p=>({url:p.url,page:p.documentPage,documentUrl:p.documentUrl,documentHash:p.documentHash,extraction:p.extraction,excerpt:p.text.slice(0,24000),structuredData:p.structuredData,observedAt}));
 const text=normalized(passages.map(p=>p.excerpt+' '+JSON.stringify(p.structuredData??[])).join(' '));
 const base=name.split(' ').filter(w=>!['llc','inc','corporation','company','co','ltd','the'].includes(w)&&!normalized(raw.industry).split(' ').includes(w));
 const named=!!name&&name.length>=5&&(text.includes(name)||base.join(' ').length>=5&&text.includes(base.join(' '))),linked=pages.some(p=>(p.links??[]).some((u:string)=>sourceHost(u)===own));
 const phones=(raw.analysis?.contacts??[]).filter((c:Row)=>c.confidence==='high'&&(raw.pages??[]).some((p:Row)=>p.url===c.url&&String(p.text??'').includes(c.excerpt)))
  .flatMap((c:Row)=>String(c.value).match(/(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}/g)??[]).map((v:string)=>v.replace(/\D/g,'').replace(/^1(?=\d{10}$)/,''));
 const observedPhones=passages.flatMap(p=>p.excerpt.match(/(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}/g)??[]).map((v:string)=>v.replace(/\D/g,'').replace(/^1(?=\d{10}$)/,''));
 const contact=contacts.some((v:string)=>text.includes(v))||phones.some((v:string)=>observedPhones.includes(v));
 // Printed website fields are common in directories and PDF records. Require
 // an exact host token, never a substring such as example.com.attacker.test.
 const printedWebsite=!!own&&passages.some(p=>[...String(p.excerpt).matchAll(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>]*)?/gi)].some(m=>sourceHost('https://'+m[0])===own&&normalized(p.excerpt.slice(Math.max(0,m.index!-1200),m.index!+m[0].length+1200)).includes(name)));
 const publishedIds=[...String((raw.pages??[]).map((p:Row)=>p.text??'').join(' ')).matchAll(/\bTACL[A-Z]*\d+[A-Z]*\b/gi)].map(m=>normalized(m[0]));
 const credential=publishedIds.some(id=>(' '+text+' ').includes(' '+id+' '));
 const identity=named&&(linked||printedWebsite||contact||credential)?'matched':'unresolved';
 return {...candidate,observedAt,identity,identityBasis:{named,officialLink:linked,printedOfficialWebsite:printedWebsite,matchingContact:contact,matchingPublishedCredentialId:credential},passages,
   status:passages.length?'inspected':'unavailable',inspectionLimitation:source.limitations??source.error,independence:'unverified',
   disposition:identity==='matched'?'Verified identity association; individual factual claims still require passage review':'No target business fact admitted',
   missingListing:false,causality:'Observation only; no ranking mechanism established'};
}
