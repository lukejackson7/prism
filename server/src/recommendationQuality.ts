// Local quality gate shared by analysis, saved-research replay and report preparation.
// Rejected proposals remain available to diagnostics; they cannot become paid scope.
type Row=Record<string,any>;
export function repairServiceContext(context:Row){
  const services=(context.analysis?.services??[]).map((s:Row)=>s.value).join(' ');
  if(/event|audiovisual|audio.visual|concert|staging|sound.*lighting/i.test([context.industry,services].join(' ')))return false;
  return /\b(?:repair|plumbing|plumber|HVAC|electrical|electrician)\b/i.test(context.industry??'')||/\b(?:repairs?|plumbing services?|plumbers?|HVAC|garage door|electrical services?|electricians?)\b/i.test(services);
}
const clean=(s:unknown)=>String(s??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export function sourceKey(url:string){try{const u=new URL(url);u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^(fbclid|gclid)$/i.test(k))u.searchParams.delete(k);return u.href.replace(/\/$/,'');}catch{return '';}}
export function uniqueEvidence(items:Row[]=[]){return items.filter((e,i)=>e.url&&e.excerpt&&items.findIndex(p=>sourceKey(p.url)===sourceKey(e.url)&&clean(p.excerpt)===clean(e.excerpt))===i);}
// Absence alone is insufficient; evaluate the actual customer/technical problem and work.
export function optionalContentRejection(o:Row){
  const problem=String(o.problem??o.finding??o.detail??'');
  const missing=problem.match(/(?:^|:)\s*(?:no |missing |absent |lack of )(faq(?:s)?|case stud(?:y|ies)|projects?|schema|structured data)\b/i);
  if(!missing)return '';
  const format=/faq/i.test(missing[1])?/question|answer|faq/i:/case|project/i.test(missing[1])?/case stud|project|example|portfolio/i:/schema|structured.data|json.ld|markup/i;
  const need=problem.slice((missing.index??0)+missing[0].length).replace(/^[\s.,:;-]*(?:on this page)?[\s.,:;-]*$/i,'').trim();
  return [need,o.why].some(value=>String(value??'').trim().length>=30) && format.test(o.work??'') && /customer|buyer|service|business|access|understand|entity|search|crawl|render|decision|scope|proof|evidence/i.test([need,o.why].join(' '))
    ?'':'Optional format absence lacks a specific customer or technical need and relevant implementation';
}
export function recommendationRejection(o:Row,context:Row){
  const optionalRejection=optionalContentRejection(o);if(optionalRejection)return optionalRejection;
  const proposal=[o.problem,o.finding,o.work,...(o.materials??[]).map((m:Row)=>m.content)].filter(Boolean).join(' ');
  const services=(context.analysis?.services??[]).map((s:Row)=>s.value).join(' ');
  const event=/event|audiovisual|audio.visual|staging|production|sound.*lighting/i.test([context.industry,services].join(' '));
  const repairTerms=/repair inspection|inspection and written estimate|diagnostic (?:fee|charge)|replacement parts|parts(?:,| and) labor|repair warranty|same.day repair/i;
  if(event&&repairTerms.test(proposal))return 'Unrelated repair-industry template in event-production work';
  if(services&&!repairServiceContext(context)&&repairTerms.test(proposal))return 'Repair-industry work is unsupported by verified services';
  const evidence=o.evidence??[];
  if(!evidence.length||!evidence.some((e:Row)=>sourceKey(e.url)&&String(e.excerpt??'').trim()))return 'No supporting website passage';
  if(!o.work?.trim()||/^(?:(?:improve|enhance|optimize) (?:the )?(?:seo|visibility|AI visibility|website|service page|content)|add (?:more )?content)[.!]?$/i.test(o.work.trim()))return 'No specific implementation work';
  const support=evidence.map((e:Row)=>e.excerpt).join(' ');
  const amounts=proposal.match(/\$\s*\d[\d,.]*/g)??[];
  if(amounts.some(amount=>!support.includes(amount)))return 'Proposed price lacks supporting evidence; obtain the actual owner-approved price first';
  if(/(?:guarantee|ensure|will (?:improve|increase|boost)).{0,50}(?:rank|AI recommend|visibility)/i.test(proposal))return 'Unsupported visibility guarantee';
  if(/(?:invent|fabricate|make up).{0,40}(?:pric|review|credential|certification|service)/i.test(String(o.work).replace(/(?:do not|never|don't)\s+(?:invent|fabricate|make up)[^.!?]*[.!?]?/gi,'')))return 'Unsupported business information';
  return '';
}
export function implementationPlan(o:Row){
  const pages=[...new Set<string>((o.affectedUrls??o.urls??o.evidence?.map((e:Row)=>e.url)??[]).filter(Boolean))];
  const complex=o.difficulty==='High'||pages.length>3||/new (?:page|website)|rebuild|migration|integration|custom (?:code|development)/i.test(o.work??'');
  const hours=complex?{min:8,max:16}:pages.length>1?{min:3,max:6}:{min:2,max:4};
  return {pages,evidence:uniqueEvidence(o.evidence),steps:['Review the cited pages and confirm that the finding is still current.',o.work,'Prepare changes using verified facts; obtain owner approval before publication.','Publish, inspect the affected pages and save before-and-after evidence.'],
    access:['Website CMS or template publishing access'],ownerApprovals:[...(o.required??[]),'Approve service, pricing and credential facts and final copy; withhold unconfirmed claims.'],
    estimatedHours:hours,estimateBasis:'Planning estimate for existing-page edits; confirm CMS, page count and scope before booking.',
    validation:['Published content matches approved facts and the agreed work.','Affected links and enquiry paths work; inspect rendered desktop and mobile pages.','Record publication URLs and evidence. Visibility or rankings are not acceptance criteria.'],
    oneDayEligible:!complex,oneDayConditions:complex?'Split into a separately estimated scope.':'Conditional on access and factual approvals before the implementation day; confirm the combined scope fits eight hours.'};
}
export function consolidateRecommendations(items:Row[]):Row[]{
  const result:Row[]=[];
  for(const original of items){
    const o:Row={...original,evidence:uniqueEvidence(original.evidence)};
    const locationIdentity=['locations','structured-data','identity-consistency'].includes(o.key)&&/address|zip code|service.area.only/i.test(o.problem??'');
    const issue=locationIdentity?'business-location':o.comparativeFeature==='pricing'||o.comparativeFeature==='estimate'?'quote':o.comparativeFeature||o.key;
    const existing=result.find(p=>(p._issue===issue&&clean(p.work)===clean(o.work))||(p._issue===issue&&(o.comparativeFeature||locationIdentity)&&p.urls?.some((u:string)=>(o.urls??[]).some((v:string)=>sourceKey(u)===sourceKey(v)))));
    if(existing){existing.evidence=uniqueEvidence([...existing.evidence,...o.evidence]);existing.affectedUrls=[...new Set([...(existing.affectedUrls??existing.urls??[]),...(o.affectedUrls??o.urls??[])])];existing.urls=[...new Set([...(existing.urls??[]),...(o.urls??[])])];existing.work=[...new Set([existing.work,o.work])].join(' ');existing.required=[...new Set([...(existing.required??[]),...(o.required??[])])];existing.mergedFindings=[...(existing.mergedFindings??[existing.problem]),o.problem];}
    else result.push({...o,_issue:issue});
  }
  return result.map(({_issue,...o})=>({...o,implementationPlan:implementationPlan(o)}));
}
