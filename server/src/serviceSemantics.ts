// Local semantic concepts, including paraphrases. Evidence stays inspectable and
// scoped to saved pages; a positive claim never proves operational performance.
export const serviceConcepts=[
 {id:'estimate',pattern:/\b(?:estimat\w*|quot\w*|price|pricing|invoice|assessment)\b/i,claim:/\b(?:written|itemiz\w*|in.person|on.site|free)\b.{0,70}\b(?:estimat\w*|quot\w*|assessment|price)|\b(?:estimat\w*|quot\w*|pric\w*|invoice)\b.{0,100}\b(?:writ\w*|before|approv\w*|inspect\w*|break\w*|parts|labor)/i,detail:/\b(?:parts|labor|exclusions?|approval|before work|inspect\w*)\b/i},
 {id:'pricing',pattern:/\b(?:fees?|charges?|pricing|costs?|price)\b/i,claim:/\b(?:call.out|diagnostic|service.call|after.hours|trip)\b.{0,45}\b(?:fees?|charges?|\$\d)|\b(?:parts and labor|itemized pricing|no (?:trip|service.call) fee)\b/i,detail:/\b(?:waiv\w*|credit\w*|includ\w*|after.hours|before)\b/i},
 {id:'emergency',pattern:/\b(?:emergency|24\s*[/–-]\s*7|24.hour|around.the.clock)\b/i,claim:/\b(?:emergency (?:repair|service|availability|garage)|24\s*[/–-]\s*7|24.hour|around.the.clock|day or night|nights? and weekends?)\b/i,detail:/\b(?:call|contact|dispatch|confirm|schedul\w*|availab\w*|response)\b/i},
 {id:'same-day',pattern:/\b(?:same.day|today|same afternoon)\b/i,claim:/\b(?:same.day|same afternoon|within (?:a few|\d+) hours|repairs? (?:are )?(?:done|completed|finished) (?:the )?same day|respond\w* (?:the )?same day)\b/i,detail:/\b(?:parts|stock|schedul\w*|availab\w*|confirm|depend\w*)\b/i},
 {id:'warranty',pattern:/\b(?:warrant\w*|guarantee\w*)\b/i,claim:/\bwarrant(?:y|ies)\b|\b(?:workmanship|repairs?|parts|labor|work|satisfaction)\b.{0,45}\bguarantee(?:d|s)?\b|\bguarantee(?:d|s)?\b.{0,60}\b(?:workmanship|repairs?|parts|labor|work|satisfaction)\b|\bstand behind (?:our|the) work\b/i,detail:/\b(?:parts|labor|workmanship|exclu\w*|claim|cover\w*|years?|months?|lifetime)\b/i}
];
export function conceptEvidence(text:string,feature:string){
 const concept=serviceConcepts.find(c=>c.id===feature);if(!concept)return [];
 const sentences=text.split(/(?<=[.!?])\s+|\n/);
 const anchor=feature==='warranty'?sentences.find(s=>explicitServiceClaim(s,feature)&&concept.claim.test(s)&&!/\?|^\s*(?:Do|Does|Can|Will|What|Ask)\b/i.test(s)):undefined;
 return sentences.flatMap(s=>{
  if(anchor&&s!==anchor&&/^\s*(?:our|the|this) warranty\b/i.test(s)&&/\b(?:claim process|claim procedure|exclusions?)\b/i.test(s)&&!/\?|\b(?:ask|may|might|could|not|never)\b/i.test(s))return [`${anchor} ${s}`];
  return (concept.claim.test(s)||feature==='estimate'&&/\b(?:send|provide|submit)\b.{0,80}\b(?:brief|photos?|address|details|scope)\b.{0,60}\bquote\b/i.test(s))&&explicitServiceClaim(s,feature)&&
  !/\b(?:do not|does not|no longer|not available|never|no warranty|no guarantee)\b/i.test(s)&&
  !/^(?:Do |Does |Can |Will |What |Ask (?:if|whether))/i.test(s.trim())?[s]:[];
 });
}
// Qualify the relationship, not just the keyword. A product, instruction or
// purchasing question cannot establish a provider's service policy.
function explicitServiceClaim(s:string,feature:string){
 if(/\b(?:don't|doesn't|cannot|can't|no emergency|no same.day|no warranty|no guarantee)\b/i.test(s))return false;
 if(feature==='emergency'){
   const explicitEmergency=/\b(?:offer|provide|available|call|dispatch|our)\b.{0,65}\bemergency (?:repair|service|dispatch|assistance)\b|\bemergency (?:repair|service|dispatch|assistance)\b.{0,45}\b(?:available|call|dispatch)\b/i.test(s);
   const timedService=/\b(?:(?:repair|service|dispatch|technician|team|support|calls?)\b.{0,55}(?:24\s*\/\s*7|24.hour|around.the.clock|day or night)|(?:24\s*\/\s*7|24.hour|around.the.clock|day or night).{0,55}\b(?:repair|service|dispatch|technician|support|assistance|emergency))\b/i.test(s)&&
     !/\b(?:smartphone|automation|remote control|DIY|test|takes?|wait|elapsed|duration)\b/i.test(s);
   return explicitEmergency||timedService;
 }
 if(feature==='same-day')return !/same day (?:each|every)|same weekday|fixed weekly/i.test(s)&&/\b(?:same.day|same afternoon)\b.{0,60}\b(?:repair|service|appointment|dispatch|respond|response|technician|visit)|\b(?:repair|service|appointment|dispatch|respond\w*|response|technician|visit)\b.{0,60}\b(?:same.day|same afternoon)\b/i.test(s)&&!/\b(?:DIY|test|wait|evaporation)\b/i.test(s);
 if(feature==='warranty'){
   if(/\b(?:some|many|other|most)\b[^.!?]{0,40}\b(?:companies|contractors|providers|remodelers)|\b(?:may|might|could)\b/i.test(s))return false;
   const scope=/\b(?:parts?|labor|workmanship|repairs?|equipment|installation|services?|work|remodeling|projects?)\b/i.test(s);
   const warranty=/\b(?:provid\w*|offer\w*|includ\w*|carry|carries|backed|covered)\b.{0,65}\bwarrant(?:y|ies)\b|\bwarrant(?:y|ies)\b.{0,65}\b(?:covers?|protects?|includes?|provided|offered)\b|\b(?:one|two|\d+)[- ]?(?:years?|months?)\b.{0,20}\bwarrant(?:y|ies)\b|\bwarrant(?:y|ies)\b.{0,20}\b(?:one|two|\d+)[- ]?(?:years?|months?)\b/i.test(s)&&!/\b(?:voided|voiding|risk)\b/i.test(s);
   const guarantee=/\bguarantee(?:d|s)? (?:our |the |all |your )?(?:workmanship|parts?|labor|repairs?|installation)\b|\b(?:workmanship|parts?|labor|repairs?) (?:is |are )?guarantee(?:d|s)?\b/i.test(s)&&/\b(?:years?|months?|lifetime|cover\w*|replac\w*|remed\w*|correct\w*)\b/i.test(s);
   return scope&&(warranty||guarantee)&&!/\b(?:compar\w*|ask about|consider|lowest price)\b/i.test(s);
 }

 if(feature==='pricing')return /\b(?:fees?|charges?|pricing|costs?|prices?)\b|\$\s*\d/i.test(s)&&
   !/\b(?:ask (?:if|whether|about)|compare providers|may|might|could)\b/i.test(s);
 if(feature==='estimate')return /\b(?:estimat\w*|quot\w*|price|pricing|invoice)\b/i.test(s)&&!/\b(?:ask (?:if|whether)|compare providers)\b/i.test(s);
 return true;
}

// Revalidate saved comparisons at every output boundary, including old snapshots.
export function supportedComparison(c:Record<string,any>){
 const feature=c.feature??c.comparativeFeature??serviceConcepts.find(s=>s.pattern.test(c.problem??''))?.id;
 if(!feature)return true;
 if(!serviceConcepts.some(s=>s.id===feature))return false;
 const claims=(c.competitorEvidence??[]).filter((e:Record<string,any>)=>{try{const u=new URL(e.url);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password;}catch{return false;}}).flatMap((e:Record<string,any>)=>conceptEvidence(e.excerpt??'',feature));
 if(!claims.length)return false;
 if(c.semanticStatus==='needs_detail'&&!(c.targetEvidence??[]).some((e:Record<string,any>)=>conceptEvidence(e.excerpt??'',feature).length))return false;
 return !(c.missingDetails??[]).some((label:string)=>{
   const detail=serviceDetails[feature]?.find(d=>d.label===label);
   return !detail||!claims.some((s:string)=>detail.pattern.test(s));
 });
}

export function validatedComparison(c:Record<string,any>){
 const feature=c.feature??c.comparativeFeature??serviceConcepts.find(s=>s.pattern.test(c.problem??''))?.id;
 if(!feature)return c;
 const details=(c.missingDetails??[]).map((label:string)=>serviceDetails[feature]?.find(d=>d.label===label)).filter(Boolean);
 return {...c,competitorEvidence:(c.competitorEvidence??[]).flatMap((e:Record<string,any>)=>
   conceptEvidence(e.excerpt??'',feature).filter(s=>!details.length||details.some((d:{pattern:RegExp})=>d.pattern.test(s))).map(excerpt=>({...e,excerpt})))};
}
export function semanticOpportunity(finding:Record<string,any>,pages:Record<string,any>[]){
 const text=finding.problem??'';
 if(!/\b(?:no |lack\w*|omit\w*|missing|does not|not (?:explain|mention|state|describe|provide|found))\b/i.test(text))return finding;
 const concepts=serviceConcepts.filter(c=>c.pattern.test(text));
 if(concepts.length!==1)return finding;
 const concept=concepts[0],evidence=pages.flatMap(p=>conceptEvidence(p.text||'',concept.id).map(excerpt=>({url:p.url,excerpt})));
 if(!evidence.length)return finding;
 const detail=/\b(?:exclusion|limitation|eligib|claim process|approval steps|breakdown|duration|conditions|scheduling limits)\b/i.test(finding.work||'');
 return {...finding,semanticValidation:{status:detail?'needs_detail':'already_documented',feature:concept.id,equivalentEvidence:evidence},
  ...(detail?{problem:`Existing ${concept.id} information needs more detail: ${finding.problem}`,researchScope:{absence:'The basic claim is already documented; verify the specific missing detail before changing it.'}}:{status:'Existing strength'})};
}
export const serviceDetails:Record<string,{label:string;pattern:RegExp}[]>={
 estimate:[{label:'written price or quote',pattern:/\b(?:written|in writing|itemized)\s+(?:repair )?(?:price|quote|estimate)|\b(?:price|quote|estimate)\s+(?:(?:is|will be|provided|supplied|delivered)\s+)?in writing\b/i},{label:'itemized parts and labor',pattern:/\b(?:itemiz\w*|separat\w*|breaks? down)\s+(?:(?:the|both)\s+)?(?:parts\s*(?:and|&)\s*labor|labor\s*(?:and|&)\s*parts)\s+(?:costs?|charges?|prices?|pricing)\b|\b(?:itemiz\w*|separat\w*|breakdown of)\s+(?:costs?|charges?|prices?|pricing)\s+(?:for|of)\s+(?:parts\s*(?:and|&)\s*labor|labor\s*(?:and|&)\s*parts)\b|\b(?:parts\s*(?:and|&)\s*labor|labor\s*(?:and|&)\s*parts)\s+(?:costs?|charges?|prices?|pricing)\s+(?:(?:are|is|will|be|listed|shown|quoted|provided)\s+)*(?:itemiz\w*|separat\w*)\b/i},{label:'approval before work',pattern:/\bapprov\w*|before (?:work|repair)/i}],
 pricing:[{label:'diagnostic or call-out fee',pattern:/\b(?:diagnostic|call.out|service.call|trip)\b.{0,40}\bfee|\b\$\d+/i},{label:'after-hours charges',pattern:/after.hours|nights? and weekends?/i}],
 emergency:[{label:'how to request emergency dispatch',pattern:/\bcall|contact|dispatch|confirm\b/i}],
 'same-day':[{label:'parts and scheduling conditions',pattern:/\bparts|stock|schedul\w*|depend\w*|when available/i}],
 warranty:[{label:'duration of coverage',pattern:/\b(?:one|two|three|five|ten|\d+)[- ]*(?:years?|months?)|\blifetime\b/i},{label:'parts or labor coverage',pattern:/\b(?:parts?|labor|workmanship)\b.{0,45}\b(?:cover\w*|warrant\w*|guarantee\w*)|\b(?:cover\w*|warrant\w*|guarantee\w*)\b.{0,45}\b(?:parts?|labor|workmanship)\b/i},{label:'exclusions or claim procedure',pattern:/\bexclu\w*|claim process|claim procedure/i}]
};

// Reconcile policy differences against the complete available target record.
// Positive competitor claims establish published details, never better service.
export function reconcileComparison(c:Record<string,any>,targetEvidence:Record<string,any>[]=[]){
 const feature=c.feature??c.comparativeFeature??serviceConcepts.find(s=>s.pattern.test(c.problem??''))?.id;
 if(!feature)return supportedComparison(c)?c:undefined;
 const existing=[...targetEvidence,...(c.targetEvidence??[]),...(c.existingClaims??[])].flatMap(e=>
   conceptEvidence(e.excerpt??e.text??'',feature).map(excerpt=>({url:e.url,excerpt})));
 if(!existing.length)return supportedComparison(c)?validatedComparison(c):undefined;
 // An absence claim is contradicted by any saved affirmative target passage.
 // A narrower detail gap must be explicitly named and supported on both sides.
 if(!c.missingDetails?.length)return undefined;
 const missingDetails=c.missingDetails.filter((label:string)=>{
   const detail=serviceDetails[feature]?.find(d=>d.label===label);
   return detail&&!existing.some(e=>detail.pattern.test(e.excerpt));
 });
 if(!missingDetails.length)return undefined;
 const result={...c,semanticStatus:'needs_detail',missingDetails,existingClaims:existing,targetEvidence:existing,
   problem:`Existing ${feature} information needs more detail: ${missingDetails.join(', ')}`};
 return supportedComparison(result)?validatedComparison(result):undefined;
}
