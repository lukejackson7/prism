import {interventionValue} from './interventionValue.js';
// Local quality gate shared by analysis, saved-research replay and report preparation.
// Rejected proposals remain available to diagnostics; they cannot become paid scope.
import {supportedComparison} from './serviceSemantics.js';
import {evidenceAdmission} from './evidenceAdmission.js';
import {canonicalPageKey} from './retrievalEvidence.js';
import {sourcePreparation} from './competitiveOptimization.js';
import {compareInterventions} from './interventionPriority.js';
import {primaryServiceRelevant} from './interventionTargeting.js';
import {pageType} from './competitiveSources.js';
type Row=Record<string,any>;
export function repairServiceContext(context:Row){
  const services=(context.analysis?.services??[]).map((s:Row)=>s.value).join(' ');
  if(/event|audiovisual|audio.visual|concert|staging|sound.*lighting/i.test([context.industry,services].join(' ')))return false;
  return /\b(?:repair|plumbing|plumber|HVAC|electrical|electrician)\b/i.test(context.industry??'')||/\b(?:repairs?|plumbing services?|plumbers?|HVAC|garage door|electrical services?|electricians?)\b/i.test(services);
}
const clean=(s:unknown)=>String(s??'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const sourceKey=canonicalPageKey;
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
/** Explicit missing-fact placeholders are dependencies, unlike ordinary draft
 * approval and CMS permission. Do not count the combined task as executable. */
export function businessFactDependency(o:Row){
 const missing=(o.required??[]).filter((s:unknown)=>typeof s==='string'&&/\[OWNER:/i.test(s)&&
  !/^\[OWNER:\s*(?:provide|grant|authorize)\s+(?:website |CMS |template |publishing |account )*(?:access|permission)\b/i.test(s)&&
  !/^\[OWNER:\s*approve\s+(?:the )?(?:exact |final )?(?:draft|copy|publication)\s*\.?\]$/i.test(s));
 return missing.length?'Owner-dependent: unresolved business facts must be supplied before this task enters execution scope':undefined;
}
export function recommendationRejection(o:Row,context:Row){
  const admission=evidenceAdmission(o,context);if(admission)return admission;
  if(!o.planningOnly&&!o.externalIntervention&&!o.offsitePreparation&&context.industry&&context.pages?.length&&['services','questions','clarity','expertise','projects','cases'].includes(o.key)){
    const targets=o.affectedUrls??o.urls??[o.page];
    const pages=targets.map((url:string)=>(context.pages??[]).find((p:Row)=>sourceKey(p.url)===sourceKey(url)));
    if(!targets.length||pages.some((p:Row)=>!p)||!pages.some((p:Row)=>primaryServiceRelevant(context,p))||pages.some((p:Row)=>!primaryServiceRelevant(context,p)&&pageType(p.url)!=='request route'))return 'Implementation target lacks relevant service content in the primary page; shared navigation, footer and broad industry associations do not qualify';
  }
  if(o.claim?.kind==='absence')return 'Absence requires independent review of original saved evidence and sampling';
  if(o.comparativeFeature&&!(o.competitorEvidence??[]).some((c:Row)=>supportedComparison({...c,feature:o.comparativeFeature})))return 'Comparative advantage lacks explicit policy evidence';
  const optionalRejection=optionalContentRejection(o);if(optionalRejection)return optionalRejection;
  const proposal=[o.problem,o.finding,o.work,...(o.materials??[]).map((m:Row)=>m.content)].filter(Boolean).join(' ');
  if(/\bno (?:identity |factual |website |technical )?correction (?:is )?(?:evidenced|needed|supported|required)\b|\bno (?:changes?|action|edits?) (?:is |are )?(?:needed|required)\b/i.test(o.work??''))return 'No substantive change is proposed; maintaining an already correct implementation is not paid implementation scope';
  if(/\[email\s*protected\]/i.test(proposal+' '+(o.evidence??[]).map((e:Row)=>e.excerpt).join(' '))&&/conflict|wrong|recipient|destination/i.test(proposal)&&!o.claim)return 'Masked or unavailable email destination does not establish a conflicting recipient; inspect original form/link behavior before proposing correction';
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
  if(o.offsitePreparation)return {pages:o.affectedUrls,evidence:uniqueEvidence(o.evidence),steps:[o.work],access:['Public original records; no publisher account action'],ownerApprovals:o.required,estimatedHours:o.contentDevelopmentRequired?{min:2,max:o.estimatedExternalHours??3}:{min:1,max:1.5},validation:o.independentAcceptance,oneDayEligible:true,estimateBasis:'Bounded exact factual draft and source packet preparation; excludes submission, outreach and publisher waiting time.'};
  if(o.externalIntervention)return {pages:o.affectedUrls,evidence:uniqueEvidence(o.evidence),steps:['Reinspect original records and confirm approved account permissions.',o.work,'Stage the exact correction and obtain owner draft approval.','Save dated before/after evidence and rollback.'],access:[o.externalReview?.accessMode],ownerApprovals:o.required,estimatedHours:{min:o.estimatedExternalHours,max:o.estimatedExternalHours},validation:o.independentAcceptance,oneDayEligible:!o.planningOnly,estimateBasis:'Independently reviewed external correction effort; publisher waiting time excluded.'};
  const pages=[...new Set<string>((o.affectedUrls??o.urls??o.evidence?.map((e:Row)=>e.url)??[]).filter(Boolean))];
  const complex=o.difficulty==='High'||pages.length>3||/new (?:page|website)|rebuild|migration|integration|custom (?:code|development)/i.test(o.work??'');
  const hours=complex?{min:8,max:16}:pages.length>1?{min:3,max:6}:{min:2,max:4};
  return {pages,evidence:uniqueEvidence(o.evidence),steps:['Review the cited pages and confirm that the finding is still current.',o.work,'Prepare changes using verified facts; obtain owner approval before publication.','Publish, inspect the affected pages and save before-and-after evidence.'],
    access:['Website CMS or template publishing access'],ownerApprovals:[...(o.required??[]),'Approve service, pricing and credential facts and final copy; withhold unconfirmed claims.'],
    estimatedHours:hours,estimateBasis:'Planning estimate for existing-page edits; confirm CMS, page count and scope before booking.',
    validation:['Published content matches approved facts and the agreed work.','Affected links and enquiry paths work; inspect rendered desktop and mobile pages.','Record publication URLs and evidence. Visibility or rankings are not acceptance criteria.'],
    oneDayEligible:!complex,oneDayConditions:complex?'Split into a separately estimated scope.':'Conditional on access and factual approvals before the implementation day; confirm the combined scope fits eight hours.'};
}
export function consolidateRecommendations(items:Row[],journeysOnly=false):Row[]{
  const result:Row[]=[];
  for(const original of items){
    const o:Row={...original,evidence:uniqueEvidence(original.evidence)};
    const locationIdentity=['locations','structured-data','identity-consistency'].includes(o.key)&&/address|zip code|service.area.only/i.test(o.problem??'');
    const journey=['services','expertise','clarity'].includes(o.key)&&/process|consultation|planning|buyer path|purchase.path/i.test(o.work??'')&&!o.competitiveFinding&&!o.comparativeFeature;
    const issue=journey?'purchasing-path':locationIdentity?'business-location':o.comparativeFeature==='pricing'||o.comparativeFeature==='estimate'?'quote':o.comparativeFeature||o.key;
    const existing=result.find(p=>p.planningOnly===o.planningOnly&&!!p.contentDevelopmentRequired===!!o.contentDevelopmentRequired&&!!p.offsitePreparation===!!o.offsitePreparation&&(p.difficulty==='High')===(o.difficulty==='High')&&p.strategyType===o.strategyType&&contentRestrictions(p.work??'').newContent===contentRestrictions(o.work??'').newContent&&((!journeysOnly&&p._issue===issue&&clean(p.work)===clean(o.work))||(p._issue===issue&&(o.comparativeFeature||locationIdentity||journey&&p.key!==o.key)&&p.urls?.some((u:string)=>(o.urls??[]).some((v:string)=>sourceKey(u)===sourceKey(v))))));
    if(existing){existing.evidence=uniqueEvidence([...existing.evidence,...o.evidence]);existing.affectedUrls=[...new Set([...(existing.affectedUrls??existing.urls??[]),...(o.affectedUrls??o.urls??[])])];existing.urls=[...new Set([...(existing.urls??[]),...(o.urls??[])])];existing.work=[...new Set([existing.work,o.work])].join(' ');existing.independentAcceptance=[...new Set([...(existing.independentAcceptance??[]),...(o.independentAcceptance??[])])];existing.required=[...new Set([...(existing.required??[]),...(o.required??[])])];existing.mergedFindings=[...(existing.mergedFindings??[existing.problem]),o.problem];}
    else result.push({...o,_issue:issue});
  }
  return result.map(({_issue,...o})=>({...o,implementationPlan:implementationPlan(o)}));
}


export function inScope(scope:Row,o:Row){
  return scope.recommended.some((r:Row)=>r.problem===o.problem&&r.work===o.work&&r.id===o.id);
}

/** Connected page edits share one inspection, draft approval and acceptance project. */
export function consolidateProjects(items:Row[]):Row[]{
  const groups:Row[]=[];
  for(const item of items){
    const pages=item.pages??item.affectedUrls??item.urls??[];
    const hits=groups.filter(g=>g.pages.some((u:string)=>pages.some((v:string)=>sourceKey(u)===sourceKey(v))));
    const all=[...hits,item],group:Row={...item,pages:[...new Set(all.flatMap(g=>g.pages??g.affectedUrls??g.urls??[]))]};
    for(const field of ['work','problem','completion'])group[field]=[...new Set(all.map(g=>g[field]).filter(Boolean))].join(' ');
    for(const field of ['required','materials','validation','relatedQuestions','independentAcceptance','opportunityRefs','implementationSteps'])group[field]=[...new Map(all.flatMap(g=>g[field]??[]).map(v=>[JSON.stringify(v),v])).values()];
    for(const g of hits)groups.splice(groups.indexOf(g),1);
    groups.push(group);
  }
  return groups.map((g,i)=>({...g,order:i+1}));
}

// Classify the deliverable, not the generated finding's choice of words. Older
// records have no intervention type, so inspect their actual work too.
export function cosmeticIntervention(o:Row){
  if(o.delivery==='preparation'&&o.offsitePreparation)return false;
  // Source packets and blocked strategic proposals have explicit deliverables;
  // mentioning a project title/photo credit does not make them metadata edits.
  if(o.competitiveFinding&&o.delivery!=='existing-page')return false;
  const work=String(o.work??o.recommendation??'');
  const metadata=/\b(?:metadata|meta[- ]?(?:titles?|descriptions?)|(?:page |SEO )?titles?|page descriptions?)\b/i.test(work);
  if(['metadata-only','metadata_only','cosmetic'].includes(o.interventionType))return true;
  // A promised benefit of metadata edits is not a second implementation action.
  const actions=work.replace(/\b(?:to|so that|in order to) (?:clarify|help|improve|make|support|ensure|explain)\b[^.;]*/gi,'');
  const materialCopy=/\b(?:repair|complete|restore)\b.{0,35}\b(?:incomplete|broken|truncated) (?:copy|text|instructions?|answer)\b/i.test(actions)&&/\b(?:estimate|fee|dispatch|scope|coverage|request)\b/i.test(actions);
  const substantive=/\b(?:visible|rendered|body)\b.{0,45}\b(?:copy|text|content|instructions?|links?|phone|address)\b|\b(?:repair|restore|fix|test|connect)\b.{0,60}\b(?:form|booking|routing|crawl|index|navigation|contact link)\b|\b(?:add|group|organize|clarify|publish|rewrite)\b.{0,60}\b(?:service sections?|request instructions?|form instructions?|service scope|coverage boundaries)\b|\btreatment list\b.{0,40}\bsections\b/i.test(actions);
  if(metadata)return !substantive&&!materialCopy;
  if(substantive||materialCopy)return false;
  return /^(title|description|meta-description|spelling|typo)$/.test(o.key??'')||
    /\b(?:proofread|spelling|spacing|whitespace|capitalization|punctuation|copyright|logo colou?r|founding|founded|anniversary|review count|star rating|experience[- ](?:statement|claim)|generic (?:community|local|neighbou?rhood) descriptions)\b/i.test(work);
}
export function verifiedCustomerImpact(o:Row){
  const impact=o.customerImpact;
  // A generated boolean or a claim of ranking benefit is insufficient. Require
  // an inspectable customer consequence tied to the task's supporting evidence.
  return impact?.verified===true&&['contact_accuracy','service_eligibility','request_completion','customer_access'].includes(impact.kind)&&
    typeof impact.detail==='string'&&impact.detail.trim().length>0&&
    Array.isArray(impact.evidence)&&impact.evidence.some((e:Row)=>e.url&&String(e.excerpt??'').trim()&&
      (o.evidence??[]).some((s:Row)=>sourceKey(s.url)===sourceKey(e.url)&&clean(s.excerpt)===clean(e.excerpt)));
}
export function maintenanceOnly(o:Row){
  if(cosmeticIntervention(o))return !verifiedCustomerImpact(o);
  const material=/phone|telephone|e-?mail|address|contact|coverage|licen[cs]|credential|service area|booking|blocked|inaccessible/i.test(o.work??o.recommendation??'');
  if(material&&o.businessPriority!==3)return false;
  return o.businessPriority===3||o.implementationImpact===4;
}
export function contentRestrictions(work:string){
    const newContent=/\b(?:create|develop|draft|write|publish|produce|build|add|launch|expand)\b.{0,100}\b(?:new (?:pages?|content|FAQ)|service page expansion|(?:buyer|purchasing|quote) guide|case stud(?:y|ies)|original research|research asset|interactive tool|decision framework|service comparison|FAQ page)\b/i.test(work);
    const substantiveExpansion=/\bexpand\b.{0,80}\bservice page\b|\b(?:create|develop|draft|write|publish|produce|build|add)\b.{0,60}\b(?:customer FAQs|FAQ section)\b/i.test(work);
    const excluded=/\b(?:social media management|general blog management|photography|email marketing|advertising management)\b/i.test(work);
    const newPages=/\b(?:create|build|publish|launch) (?:new |focused |dedicated )?(?:service |location )?pages?\b/i.test(work);
    return {excluded,newContent:newContent||substantiveExpansion||newPages};
}

function initialDeferral(o:Row,contentDevelopment=false){
  const facts=businessFactDependency(o);if(facts)return facts;
  const restrictions=contentRestrictions(o.work??'');
  if(restrictions.excluded)return 'Excluded service activity';
  if(o.planningOnly&&!(contentDevelopment&&o.contentDevelopmentRequired&&/^Content Development/.test(o.planningOnly)))return o.planningOnly;
  if(o.contentDevelopmentRequired&&!contentDevelopment)return 'Content Development and separate agreed production scope required';
  if(maintenanceOnly(o))return 'Routine maintenance outside commercial scope';
  if(!interventionValue(o).substantive)return 'Commercial value unresolved: '+interventionValue(o).reason;
  if(o.confidence!=='high')return 'Factual confidence remains provisional; verify the cited current facts before execution scope';
  if(o.comparativeFeature)return 'Optional benchmark; confirm business capability and customer value';
  if(restrictions.newContent&&!contentDevelopment)return 'Content Development disabled; new content deferred';
  if(o.competitiveFinding&&o.delivery==='preparation'&&o.competitiveFinding.content!=='external')return '';
  if(o.experimentalAeoStrategy===true||/experiment/i.test(o.strategyType??'')||/outreach|directory submission|create accounts|third.party approval|publish external/i.test(o.work??''))return 'Planning only; separate approval required';
  return '';
}
// Shared setup and validation are charged once; overlapping pages form batches.
export function consolidatedWorkload(items:Row[],configuration:{contentDevelopment?:boolean}={}){
  const batches:Row[]=[];
  for(const [index,o] of items.entries()){
    const pages=[...new Set<string>((o.pages??o.affectedUrls??o.urls??[]).filter(Boolean))];
    const hits=batches.filter(b=>b.pages.some((u:string)=>pages.some(v=>sourceKey(u)===sourceKey(v))));
    const batch={taskIndexes:[index,...hits.flatMap(b=>b.taskIndexes)],pages:[...new Set([...pages,...hits.flatMap(b=>b.pages)])]};
    for(const hit of hits)batches.splice(batches.indexOf(hit),1);
    batches.push(batch);
  }
  const estimate=(chosen:Row[])=>{
    if(!chosen.length)return {min:0,max:0};
    const pages=new Set(chosen.flatMap(o=>o.pages??o.affectedUrls??o.urls??[]).map(sourceKey));
    const external=chosen.filter(o=>o.externalIntervention||o.offsitePreparation).reduce((s,o)=>s+(o.estimatedExternalHours??8),0);
    return {min:Math.ceil((2+pages.size*.35+chosen.length*.25+external)*2)/2,max:Math.ceil((3+pages.size*.75+chosen.length*.5+external)*2)/2};
  };
  const recommended:Row[]=[],deferred:Row[]=[];
  for(const o of [...items].sort(compareInterventions)){
    const complex=o.difficulty==='High'||!o.offsitePreparation&&/new (?:page|website)|rebuild|migration|integration|custom (?:code|development)/i.test(o.work??'');
    if(initialDeferral(o,configuration.contentDevelopment)||complex||estimate([...recommended,o]).max>8)deferred.push(o);
    else recommended.push(o);
  }
  const contributions=new Set(recommended.map(o=>interventionValue(o)).filter(v=>v.grounded&&v.substantive).map(v=>v.assessment!.contribution));
  const packageSupported=recommended.some(o=>interventionValue(o).sufficient)||contributions.size>=2&&recommended.some(o=>{const v=interventionValue(o);return v.grounded&&v.substantive&&v.assessment?.combinedValueFor750==='sufficient'&&!!v.assessment.combinedValueReason;});
  const valueDeferred=packageSupported?[]:recommended.splice(0);
  deferred.push(...valueDeferred);
  const hours=estimate(recommended);
  const complexItems=items.filter(o=>o.difficulty==='High'||!o.offsitePreparation&&/new (?:page|website)|rebuild|migration|integration|custom (?:code|development)/i.test(o.work??''));
  const consolidatedRange=estimate(items.filter(o=>!complexItems.includes(o)));
  consolidatedRange.min+=complexItems.length*8;consolidatedRange.max+=complexItems.length*16;
  const required=[...new Set<string>(recommended.flatMap(o=>o.required??[]))].filter(s=>!/^Website |^Owner approval|^Approve /i.test(s));
  return {batches,consolidatedRange,estimatedHours:hours.max,range:hours,eligible:recommended.length>0,
    recommended:recommended.map(o=>({id:o.id,problem:o.problem,work:o.work,pages:o.pages??o.affectedUrls??o.urls??[]})),
    deferred:deferred.map(o=>({id:o.id,problem:o.problem,work:o.work,reason:initialDeferral(o,configuration.contentDevelopment)||(valueDeferred.includes(o)?'Commercial value unresolved for the complete engagement':'Separate scope or exceeds one-day capacity')})),
    ownerConfirmationRequest:!recommended.length?'No additional owner facts or publishing access are requested until specific work is agreed.':required.length?'Please confirm '+required.map(s=>s.replace(/\[OWNER:\s*(.*?)\]/g,'$1').replace(/^confirm\s+/i,'')).join('; ')+'. Provide publishing access and approve the consolidated draft.':'Provide publishing access and approve the consolidated draft using verified existing facts.',
    estimateBasis:'Provisional agent-assisted existing-page edits: 2-3 shared hours for inspection, provider accessibility checks, validation and handoff; 0.35-0.75 hours per unique page plus 0.25-0.5 per task. Batch shared pages/templates and validate together. Re-estimate after CMS inspection; no new research included.',
    conditions:'Recommended scope fits eight hours with access and necessary factual confirmations ready. Preserve verified facts; defer unconfirmed capabilities and larger projects.'};
}

// Both live and historical qualification require the same executable, high-confidence task.
export function commercialQualification(items:Row[],verified:boolean,configuration:{contentDevelopment?:boolean}={}){
 const meaningful=items.filter(o=>!maintenanceOnly(o)&&! /hypothes|partially verified/i.test(o.evidenceStatus??'')&&
   (!o.status||['Confirmed issue','Improvement opportunity'].includes(o.status)));
 const workload=consolidatedWorkload(meaningful,configuration);
 const selected=meaningful.filter(o=>inScope(workload,o));
 const individuallySufficient=selected.some(o=>interventionValue(o).sufficient);
 // A package needs distinct, substantive contributions, not a count of edits.
 // Unknown, minor and presentation-only work never contributes to this test.
 const contributions=new Set(selected.map(o=>interventionValue(o)).filter(v=>v.grounded&&v.substantive).map(v=>v.assessment!.contribution));
 const combined=contributions.size>=2&&selected.some(o=>{const v=interventionValue(o);return v.grounded&&v.substantive&&v.assessment?.combinedValueFor750==='sufficient'&&!!v.assessment.combinedValueReason;});
 return {meaningful,workload,valueReview:meaningful.map(o=>({id:o.id,problem:o.problem,...interventionValue(o)})),suitable:verified&&(individuallySufficient||combined)};
}
