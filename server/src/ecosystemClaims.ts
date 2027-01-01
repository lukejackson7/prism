import {createHash} from 'node:crypto';
import {canonicalPageKey} from './retrievalEvidence.js';
type Row=Record<string,any>;
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const norm=(v:unknown)=>String(v??'').normalize('NFKC').toLowerCase().replace(/\bair conditioning\b/g,'ac').replace(/\b(?:estimates?|quotations?|quotes)\b/g,'quote').replace(/\blicensed\b/g,'license').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
/** Conservative semantic equivalence: preserve negation, quantities and scope. Unknown paraphrases remain review work. */
export function equivalentInformation(a:unknown,b:unknown){
 const phone=(v:unknown)=>{const s=String(v??'');if(!/^[+\d(). -]+$/.test(s))return '';const digits=s.replace(/\D/g,'');return digits.length===11&&digits.startsWith('1')?digits.slice(1):digits.length===10?digits:'';};
 if(phone(a)&&phone(a)===phone(b))return true;
 const x=norm(a),y=norm(b);if(!x||!y)return false;
 const negative=(v:string)=>/\b(?:no|not|never|without|except|only|excluding|formerly|previously|expired)\b/.test(v);
 if(negative(x)!==negative(y))return false;
 return x===y||(' '+x+' ').includes(' '+y+' ');
}
export function informationCoverage(raw:Row,value:string){
 const matches:Row[]=[];
 for(const p of raw.pages??[]){
   for(const [surface,text] of [['body',p.text],['navigation',JSON.stringify(p.links??[])+' '+JSON.stringify(p.headings??[])],['structured data',JSON.stringify(p.structuredData??[])]])
     if(equivalentInformation(text,value))matches.push({url:p.url,surface});
 }
 for(const s of raw.ecosystemResearch?.admittedSources??raw.ecosystemResearch?.sources??[])if(s.identity==='matched')for(const p of s.passages??[]){
   const scoped=subjectContext(p,raw);
   if(equivalentInformation(scoped.text+' '+JSON.stringify(scoped.nodes.filter(scoped.belongs)),value))matches.push({url:p.url,surface:'external record'});
 }
 return {value,matches,status:matches.length?'Equivalent information found':'Not established in inspected evidence',absenceEstablished:false};
}
export function redundantPlacement(raw:Row,target:Row,value:string){
 const coverage=informationCoverage(raw,value);
 return coverage.matches.some(m=>canonicalPageKey(m.url)===canonicalPageKey(target.url))||coverage.matches.some(m=>m.surface!=='external record'&&(target.links??[]).some((u:string)=>canonicalPageKey(u)===canonicalPageKey(m.url)));
}
export function opportunityRedundancy(o:Row,raw:Row){
 const values=[...(o.materials??[]).map((m:Row)=>m.content),...(o.proposedInformation??[])].filter((v:unknown):v is string=>typeof v==='string'&&norm(v).split(' ').length>=3);
 const targets=(raw.pages??[]).filter((p:Row)=>(o.affectedUrls??o.urls??[o.page]).some((url:string)=>canonicalPageKey(url)===canonicalPageKey(p.url)));
 return {checked:true,sampling:'Saved website body, navigation, headings, structured data and inspected identity-matched external records',facts:values.map(value=>informationCoverage(raw,value)),
   redundant:!o.externalIntervention&&values.length>0&&targets.length>0&&/\b(?:add|include|place|insert|reuse|display|surface|group)\b/i.test(o.work??'')&&values.every(value=>targets.every((p:Row)=>redundantPlacement(raw,p,value))),
   limitation:'Conservative paraphrase and scoped phrase checks. Unknown paraphrases require inspection; external equivalence alone does not prove equivalent access at a website decision point.'};
}
function subjectContext(p:Row,subject?:Row){
   let text=String(p.text??p.excerpt??'');
   const nodes:Row[]=[];
   const visit=(value:any)=>{if(Array.isArray(value)){value.forEach(visit);return;}if(!value||typeof value!=='object')return;nodes.push(value);if(value['@graph'])visit(value['@graph']);if(value.mainEntity)visit(value.mainEntity);if(value.about)visit(value.about);};
   visit(p.structuredData??[]);
   const subjectName=norm(subject?.analysis?.identity?.value).replace(/\b(?:and|llc|inc|co|company)\b/g,'').replace(/\s+/g,' ').trim();
   const belongs=(node:Row)=>{
     if(!subject)return true;
     const name=norm(node.name).replace(/\b(?:and|llc|inc|co|company)\b/g,'').replace(/\s+/g,' ').trim();
     return !!subjectName&&(name===subjectName);
   };
   if(subject){
     // A listing's identity match does not transfer its publisher's footer,
     // support contacts, schema, reviews or credential guidance to the subject.
     const publisherNodes=nodes.filter(n=>/organization|business|contractor|professionalservice|plumber|electrician/i.test(String(n['@type']))&&!belongs(n)&&n.name);
     const label=String(subject.analysis?.identity?.value??'').toLowerCase(),lower=text.toLowerCase();
     let start=label?lower.indexOf(label):-1;
     // A similarly named operator/branch is not an exact subject mention.
     while(start>=0&&publisherNodes.some(n=>lower.startsWith(String(n.name).toLowerCase(),start)))start=lower.indexOf(label,start+label.length);
     // Navigation can contain review/publisher labels before the subject. Use
     // all occurrences after it, rather than the first page-wide review label
     // or the publisher's last copyright occurrence beyond its contact block.
     const boundaries=/customer reviews|reviews of |write a review|you might also be interested|compare more|nearby listings|more local .*? companies|before you hire|owned and operated|independent directory|copyright|\u00a9/gi;
     const ends=[...Array.from(text.matchAll(boundaries),m=>m.index!),...publisherNodes.flatMap(n=>{
       const label=String(n.name).toLowerCase(),positions:number[]=[];
       for(let i=text.toLowerCase().indexOf(label,Math.max(0,start)+subjectName.length);i>=0;i=text.toLowerCase().indexOf(label,i+label.length))positions.push(i);
       return positions;
     })].filter(i=>i>=Math.max(0,start)+subjectName.length);
     text=start<0?'':text.slice(start,ends.length?Math.min(...ends):undefined);
     if(!subjectName||!subjectName.split(' ').every(w=>(' '+norm(text)+' ').includes(' '+w+' '))&&!nodes.some(belongs))text='';
   }
   return {text,nodes,belongs};
}
export function extractClaims(pages:Row[],origin:string,subject?:Row):Row[]{
 const claims:Row[]=[];
 const add=(category:string,field:string,value:string,excerpt:string,url:string,observedAt?:string)=>{
   if(!value.trim()||!excerpt.includes(value))return;
   const claim={category,field,value:value.trim(),excerpt,url,origin,observedAt};
   if(!claims.some(c=>c.url===url&&c.field===field&&c.value===value.trim()))claims.push({...claim,id:digest(claim)});
 };
 for(const p of pages){
   if(p.status!==undefined&&p.status!==200)continue;
   const {text,nodes,belongs}=subjectContext(p,subject);
   // Explicit labelled facts only. An unlabelled number/name or a list difference is not a discrepancy.
   const patterns:[string,string,RegExp][]=[
     ['identity','business name',/(?:business name|company name|legal name)\s*[:：]\s*([^\n.!?]{3,100})/gi],
     ['identity','phone',/(?:phone(?: number)?|telephone|call us)\s*[:：]\s*(\+?[\d(][\d ()+.-]{8,22}\d)/gi],
     ['identity','address',/(?:business address|street address|address)\s*[:：]\s*([^\n]{8,160})/gi],
     ['services','services',/(?:services offered|our services|specialties)\s*[:：]\s*([^\n.!?]{4,200})/gi],
     ['geographic coverage','service area',/(?:service areas?|areas served|serving)\s*[:：]\s*([^\n.!?]{3,180})/gi],
     ['credentials','license',/(?:license(?: number| no\.?)?|licence)\s*[:：#]\s*([A-Z\d][A-Z\d -]{3,35})/gi],
     ['credentials','certification',/(?:certifications?|authorized dealer|accreditation)\s*[:：]\s*([^\n.!?]{3,150})/gi],
     ['purchasing information','diagnostic fee',/(?:diagnostic fee|service call fee)\s*[:：]\s*(\$\s*\d[\d,.]*(?:\s*(?:plus tax|per visit))?)/gi],
     ['purchasing information','quote process',/(?:quote process|booking|payment terms|financing)\s*[:：]\s*([^\n.!?]{3,180})/gi]
   ];
   for(const [category,field,pattern] of patterns)for(const m of text.matchAll(pattern))add(category,field,m[1],m[0],p.url,p.observedAt);
   if(subject){
     const known=(subject.analysis?.contacts??[]).map((c:Row)=>String(c.value).replace(/\D/g,'').replace(/^1(?=\d{10}$)/,''));
     for(const m of text.matchAll(/\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}/g))if(known.includes(m[0].replace(/\D/g,'')))add('identity','phone',m[0],m[0],p.url,p.observedAt);
   }
   for(const sentence of text.split(/\n|(?<=[.!?])\s+/).filter((s:string)=>s.length>=15&&s.length<=500)){
     for(const m of sentence.matchAll(/\bTACL[A-Z]*\d+[A-Z]*\b/gi))add('credentials','license',m[0],sentence,p.url,p.observedAt);
     for(const [category,field,pattern] of [
       ['services','services',/\b(?:we (?:provide|offer|specialize in)|our services include|specializes in)\b/i],
       ['geographic coverage','service area',/\b(?:we serve|our service area includes|areas served include)\b/i],
       ['credentials','certification',/\b(?:certified by|member of|authorized .{0,25} dealer)\b/i],
       ['purchasing information','quote process',/\b(?:request (?:an? )?(?:estimate|quote)|schedule an? (?:service|diagnostic)|financing (?:is )?available)\b/i]
     ] as [string,string,RegExp][])if(pattern.test(sentence))add(category,field,sentence,sentence,p.url,p.observedAt);
   }
   for(const node of nodes){
     if(!/organization|business|contractor|professionalservice|plumber|electrician/i.test(String(node['@type']))||!belongs(node))continue;
     for(const [property,category,field] of [['name','identity','business name'],['telephone','identity','phone'],['address','identity','address'],['serviceType','services','services'],['areaServed','geographic coverage','service area'],['hasCredential','credentials','certification'],['priceRange','purchasing information','pricing range']]){
       const value=node[property];if(value!==undefined)add(category,field,typeof value==='string'?value:JSON.stringify(value),JSON.stringify(node),p.url,p.observedAt);
     }
   }
 }
 return claims;
}
export function compareEcosystemClaims(raw:Row,sources:Row[]){
 const official=extractClaims(raw.pages??[],'official website',raw);
 // Ground published analysis claims too; retain exact original excerpts.
 for(const [key,category] of [['identity','identity'],['services','services'],['areas','geographic coverage'],['differentiators','credentials'],['contacts','identity']]){
   const values=Array.isArray(raw.analysis?.[key])?raw.analysis[key]:[raw.analysis?.[key]];
   for(const c of values)if(c?.confidence==='high'&&c.value&&c.excerpt?.includes(c.value)&&(raw.pages??[]).some((p:Row)=>p.url===c.url&&p.text?.includes(c.excerpt)))official.push({...c,category,field:key,id:digest(c),origin:'official website'});
 }
 const external:Row[]=sources.filter(s=>s.identity==='matched').flatMap(s=>extractClaims(s.passages??[],'external source',raw).map(c=>({...c,subject:raw.analysis?.identity?.value,attribution:'Listing subject; publisher and unrelated entities excluded',sourceIdentity:s.identity,independence:s.independence})));
 const comparisons:Row[]=[];
 for(const e of external){
   const peers=official.filter(c=>c.category===e.category&&c.field===e.field);
   const equivalent=peers.find(c=>equivalentInformation(c.value,e.value)&&equivalentInformation(e.value,c.value));
   const status=equivalent?'corroborating passage':peers.length?'potential discrepancy; role, scope and current truth require independent review':'external capability or purchasing evidence; requires verification';
   comparisons.push({id:digest([e,peers]),category:e.category,field:e.field,external:e,official:peers,status,verified:false,
     redundancy:informationCoverage({...raw,ecosystemResearch:{sources}},e.value),reason:'Different values are observations, not proof which record is correct. Lists may be partial; phone roles, credential holder, issuer and dates must be checked.'});
 }
 return {official,external,comparisons,coverage:{inspected:sources.filter(s=>s.status==='inspected').length,identityMatched:sources.filter(s=>s.identity==='matched').length,claims:external.length,verifiedDiscrepancies:0},limitations:['Extraction covers explicit labelled statements and grounded official claims. Unparsed passages remain reviewable; silence does not establish absence.','Identity association is not editorial independence or credential validity.']};
}
/** Independently reviewed before/after facts are bound to immutable original passages and source hashes. */
export function validateExternalReview(evidence:Row,review:Row):Row{
 if(!evidence||!Array.isArray(evidence.sources)||!review||!Number.isFinite(Date.parse(evidence.expiresAt))||Date.parse(evidence.expiresAt)<=Date.now())throw new Error('Current original external evidence is required.');
 const comparison=evidence.claims?.comparisons?.find((c:Row)=>c.id===review.comparisonId);
 if(!comparison||review.evidenceHash!==digest(evidence.sources)||review.sourceHash!==evidence.sourceHash)throw new Error('Review does not match current original source evidence.');
 const available=[comparison.external,...comparison.official];
 let before=available.find((c:Row)=>c.id===review.beforeClaimId);
 const after=available.find((c:Row)=>c.id===review.afterClaimId),placement=review.interventionKind==='evidence placement';
 if(placement){
   const target=(evidence.officialPages??[]).find((p:Row)=>p.url===review.targetUrl);
   if(!target||typeof review.beforeExcerpt!=='string'||review.beforeExcerpt.length<20||!target.text?.includes(review.beforeExcerpt)||after?.id!==comparison.external.id||review.accessMode!=='website CMS edit')throw new Error('Evidence placement needs the exact current official-page decision passage, inspected external claim and authorized website access.');
   if(redundantPlacement({pages:evidence.officialPages,ecosystemResearch:evidence},target,after.value))throw new Error('Equivalent information is already accessible; no placement intervention established.');
   before={id:digest([target.url,review.beforeExcerpt]),url:target.url,excerpt:review.beforeExcerpt,value:review.beforeExcerpt,category:comparison.category,field:comparison.field,origin:'official website'};
 }
 if(!before||!after||before.url===after.url||equivalentInformation(before.value,after.value)&&equivalentInformation(after.value,before.value))throw new Error('A substantive change requires distinct supported before/after claims.');
 const externalOriginal=evidence.sources.filter((s:Row)=>s.identity==='matched').flatMap((s:Row)=>s.passages??[]);
 // Review flags and historical comparison IDs cannot override attribution.
 const subject=comparison.external.subject??evidence.claims?.official?.find((c:Row)=>c.field==='business name')?.value;
 if(!subject)throw new Error('External review requires an identified listing subject.');
 const attributed=extractClaims(externalOriginal,'external source',{analysis:{identity:{value:subject}}});
 if(!attributed.some(c=>c.url===comparison.external.url&&c.field===comparison.external.field&&equivalentInformation(c.value,comparison.external.value)&&equivalentInformation(comparison.external.value,c.value)))throw new Error('External claim is not attributable to the listing subject in the original source.');
 for(const c of [before,after]){
   const originals=c.origin==='external source'?externalOriginal:evidence.officialPages??[];
   if(!originals.some((p:Row)=>canonicalPageKey(p.url)===canonicalPageKey(c.url)&&[String(p.text??p.excerpt??''),JSON.stringify(p.structuredData??[])].join(' ').includes(c.excerpt))||!c.excerpt.includes(c.value))throw new Error('Reviewed claim is not present in the original inspected page.');
 }
 if(review.reviewer===review.proposer||typeof review.reviewer!=='string'||!review.reviewer.trim()||typeof review.proposer!=='string'||!review.proposer.trim()||review.sameEntityAndRole!==true||review.currentFactsVerified!==true||review.ownerApproved!==true||typeof review.customerBenefit!=='string'||!review.customerBenefit.trim()||typeof review.permissionReference!=='string'||!review.permissionReference.trim()||typeof review.validationPlan!=='string'||!review.validationPlan.trim())throw new Error('Independent factual review, same entity/role, owner permission, buyer benefit and validation plan are required.');
 if(!['authorized account edit','publisher correction request',...(placement?['website CMS edit']:[])].includes(review.accessMode)||!Number.isFinite(review.estimatedHours)||review.estimatedHours<=0||review.estimatedHours>8)throw new Error('Specify feasible authorized account access or publisher process and an effort estimate up to eight hours.');
 if(comparison.category==='credentials'&&(review.issuerRecordVerified!==true||review.credentialHolderConfirmed!==true))throw new Error('Credential interventions require explicit issuer-record and credential-holder verification in addition to the original passages.');
 if(review.accessMode==='authorized account edit'&&review.separateScopeApproved!==true)throw new Error('External account edits require an explicit separate scope agreement in addition to owner account permissions.');
 return {...review,before,after,reviewedAt:new Date().toISOString(),id:'external:'+digest([comparison.id,before,after,review.reviewer]),verified:true};
}
export function externalOpportunities(raw:Row):Row[]{
 const e=raw.ecosystemResearch;if(!e)return [];
 return (e.reviews??[]).flatMap((review:Row)=>{try{
   const r=validateExternalReview(e,review),b=r.before,a=r.after,placement=r.interventionKind==='evidence placement';
   return [{id:r.id,key:'external-evidence',externalIntervention:true,externalReview:r,planningOnly:r.accessMode==='publisher correction request'?'Publisher decision and timing require separate scope':undefined,
     optimizationCategory:placement?'competitive':'corrective',status:placement?'Improvement opportunity':'Confirmed issue',confidence:'high',priority:'High',difficulty:r.estimatedHours>4?'High':'Low',
     problem:placement?`Make the independently verified ${a.field} evidence accessible at the purchasing decision on ${b.url}: ${a.value}.`:`Verified ${b.field} discrepancy at ${b.url}: ${b.value}; approved current value: ${a.value}.`,
     work:placement?`On ${b.url}, contextualize the verified ${a.field} fact ${JSON.stringify(a.value)} at the inspected decision passage ${JSON.stringify(b.excerpt)} and link the original record at ${a.url}. Use the owner-approved factual draft and preserve eligibility limits and inquiry routes. Cancel if current inspection finds equivalent information already accessible.`:`Correct the ${b.field} on the existing record at ${b.url} from ${JSON.stringify(b.value)} to ${JSON.stringify(a.value)} using the authorized ${r.accessMode}. Preserve other service limits and inquiry routes.`,
     why:r.customerBenefit,evidence:[b,a].map(c=>({...c,confidence:'high'})),urls:[b.url],affectedUrls:[b.url],page:b.url,
     required:[`Owner permission: ${r.permissionReference}`,'Recheck facts and account access before editing; obtain exact draft approval'],
     independentAcceptance:[r.validationPlan,'Separate checker compares final public record with both dated original passages and owner approval; retain rollback and publisher response.'],
     causalStatus:'Purchasing accuracy intervention; no ranking or recommendation lift established',estimatedExternalHours:r.estimatedHours}];
 }catch{return [];}});
}
export function externalOpportunitySupported(o:Row,e:Row){
 if(!o.externalIntervention)return true;
 try{const reviewed=validateExternalReview(e,o.externalReview);return reviewed.id===o.id&&e.reviews?.some((r:Row)=>r.id===o.id);}catch{return false;}
}
