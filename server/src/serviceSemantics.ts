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
 return text.split(/(?<=[.!?])\s+|\n/).filter(s=>concept.claim.test(s)&&
  !/\b(?:do not|does not|no longer|not available|never|no warranty|no guarantee)\b/i.test(s)&&
  !/^(?:Do |Does |Can |Will |What |Ask (?:if|whether))/i.test(s.trim()));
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
 estimate:[{label:'written price or quote',pattern:/\bwrit\w*\b/i},{label:'itemized parts and labor',pattern:/\bitemiz\w*|\bparts and labor\b/i},{label:'approval before work',pattern:/\bapprov\w*|before (?:work|repair)/i}],
 pricing:[{label:'diagnostic or call-out fee',pattern:/\b(?:diagnostic|call.out|service.call|trip)\b.{0,40}\bfee|\b\$\d+/i},{label:'after-hours charges',pattern:/after.hours|nights? and weekends?/i}],
 emergency:[{label:'how to request emergency dispatch',pattern:/\bcall|contact|dispatch|confirm\b/i}],
 'same-day':[{label:'parts and scheduling conditions',pattern:/\bparts|stock|schedul\w*|depend\w*|when available/i}],
 warranty:[{label:'duration of coverage',pattern:/\b\d+\s*(?:years?|months?)|\blifetime\b/i},{label:'parts or labor coverage',pattern:/\bparts|labor|workmanship\b/i},{label:'exclusions or claim procedure',pattern:/\bexclu\w*|claim process|claim procedure/i}]
};
