type Row=Record<string,any>;
const host=(url:string)=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}};
const words=(value:unknown)=>String(value??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const strings=(value:any):string[]=>typeof value==='string'?[value]:Array.isArray(value)?value.flatMap(strings):value&&typeof value==='object'?Object.values(value).flatMap(strings):[];

/** Inspect the whole proposal, including caveats and acceptance instructions.
 * A private deliverable and a promise to verify later do not validate a fact.
 * Named record references must resolve through the proposal's own evidence,
 * rather than an unrelated inspected source elsewhere in the research cache. */
export function interventionClaimRejection(proposal:Row,raw:Row){
 const passages=proposal.evidence??[];
 const businessHost=host(raw.url??raw.pages?.[0]?.url??raw.ecosystemResearch?.officialPages?.[0]?.url);
 const external=passages.filter((e:Row)=>host(e.url)!==businessHost);
 const {evidence,externalClaims,...narrative}=proposal;
 const texts=strings(narrative);
 const dependencies=new Set<string>();
 for(const text of texts){
  for(const url of text.match(/https?:\/\/[^\s<>"`]+/g)??[]){
   const clean=url.replace(/[),.;:]+$/,'');
   if(host(clean)!==businessHost&&!external.some((e:Row)=>e.url===clean))dependencies.add('external URL in intervention has no structured supporting passage: '+clean);
  }
  // Capture record identity, not industry keywords. Generic cautions about
  // contracts or awards do not assert a particular external record exists.
  const records=text.matchAll(/\b((?:City of |County of )?[A-Z][\w-]*(?:\s+(?:[A-Z][\w-]*|of|FY\d{4})){0,6})[’']?s?\s+(?:(?:municipal|public|council)\s+)?(agreement|contract|(?:award[- ]report|awards? report)|report|award|invoice|minutes|solicitation|permit|certification|credential)\b/g);
  for(const record of records){
   const identity=words(record[1]).split(' ').filter(w=>!['the','city','county','of','newly','discovered','council'].includes(w)).map(w=>w.replace(/^fy(?=\d)/,''));
   if(!identity.length)continue;
   if(!external.some((e:Row)=>identity.every(w=>words(e.excerpt+' '+e.url).includes(w))&&/agreement|contract|award|report|invoice|minutes|solicitation|permit|certif|credential/i.test(e.excerpt)))dependencies.add('named external record lacks structured original evidence: '+record[0]);
  }
 }
 if(dependencies.size)return 'Verification dependency: '+[...dependencies].join('; ');
 for(const claim of externalClaims??[]){
  if(!texts.some(t=>t.includes(claim.claim)))return 'External claim map does not identify a passage in the intervention';
  if(!claim.evidence?.length||!claim.evidence.every((e:Row)=>external.some((p:Row)=>p.url===e.url&&words(p.excerpt).includes(words(e.excerpt)))))return 'Verification dependency: material external claim lacks structured supporting evidence';
 }
 return '';
}

/** Relevance is assessed against the actual record, not its public availability.
 * Explicit scope conflicts cannot consume capacity merely by adding company
 * service copy beside the unrelated record. Keep them as research dependencies. */
export function interventionFitRejection(c:Row){
 const explanation=[c.mechanism,c.actions,c.commercialRelevance,c.counterevidence].join(' ').replace(/\b(?:if|unless)\b[^.!?]*[.!?]?/gi,'');
 if(/\b(?:mismatched|unrelated|irrelevant)\b.{0,65}\b(?:scope|services?|contract|record)\b|\b(?:contract|record|scope)\b.{0,65}\b(?:unrelated|irrelevant)\b/i.test(explanation))return 'Purchasing relevance requires verification: the intervention acknowledges an unrelated record scope; establish a material industry and buyer-decision contribution before allocating implementation capacity';
 return '';
}
