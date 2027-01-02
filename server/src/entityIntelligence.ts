import {interventionValue} from './interventionValue.js';
import {validatedResearchLeads} from './semanticResearch.js';
import {sourceRole} from './competitiveSources.js';
type Row=Record<string,any>;
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const host=(url:unknown)=>{try{return new URL(String(url)).hostname.replace(/^www\./,'');}catch{return '';}};

/** Research lenses, never quotas for recommendations or assertions of defects. */
export const entityResearchDimensions=[
  ['entity','Entity reconciliation and knowledge representation','Resolve legal/trading names, branches, people, identifiers and factual relationships against original records; preserve legitimate distinctions.'],
  ['authority','Independent authority and third-party credibility','Distinguish editorially independent evidence from business-authored profiles, syndicated copy, paid placements and original issuer records.'],
  ['publication','Citation acquisition and legitimate publication opportunities','Investigate a named relevant publisher and audience, editorial eligibility, a useful contribution and disclosure requirements; no guaranteed placement or purchased authority.'],
  ['credentials','Manufacturer, certification and professional association records','Verify an actual claimed relationship with its original issuer, scope, location and current status; membership is not certification.'],
  ['local','Local discoverability and geographic authority','Verify physical locations separately from service areas, relevant local records and genuine geographically specific work.'],
  ['original','Original research, proprietary information and unique resources','Identify actual authorized datasets, completed-work records or expertise that can answer an unresolved buyer question; assess provenance, methods, privacy, rights and limitations before proposing an asset.'],
  ['retrieval','Technical retrieval, crawlability and indexing','Separate declared permission, simulated accessibility, verified crawler traffic and confirmed indexing; preserve intentional restrictions.'],
  ['competitive','Competitive differentiation aligned with purchasing intent','Compare eligible competitors on the same service, geography and buying question using retrieved passages, counterevidence and coverage limits.'],
  ['profiles','Official business profiles and industry platforms','Inspect the exact identity-matched profile and platform rules before proposing an authorized correction or relevant information improvement.'],
  ['reputation','Customer reputation and legitimate third-party validation','Inspect genuine customer feedback in its service, date and sample context. Distinguish review authenticity, response quality and documented customer outcomes from ratings, syndication and self-authored testimonials; never fabricate or incentivize endorsements.'],
  ['website','Strategic website and service-page optimization','Improve a specific purchasing decision or verification route using supported business facts; cancel equivalent existing implementations.'],
] as const;

/** Preserve response-level source attribution without inventing provider preferences. */
export function providerSourceObservations(visibility:Row,website:string){
  return rows(visibility.observations).map(o=>({responseId:o.id,provider:o.provider,model:o.model,date:o.observedAt??o.date,
    question:o.query,service:o.service,location:o.location,reviewRequired:!!o.reviewRequired,
    recommendationEligible:o.recommendationEligible!==false&&o.eligibility?.eligible!==false,
    sources:[...rows(o.retrieval?.sources).map((s):Row=>({...s,observation:'Retrieved source; claim support unverified'})),
      ...(Array.isArray(o.citations)?o.citations:[]).map((c:any)=>({url:typeof c==='string'?c:c.url,observation:'Response citation; claim support unverified'}))]
      .filter(s=>host(s.url)).map(s=>({url:s.url,observation:s.observation,relationship:host(s.url)===host(website)?'First-party host':'External host; identity and independence unverified'})),
    competitors:rows(visibility.observedCompetitors).filter(c=>c.responseId===o.id).map(c=>({name:c.name,url:c.url})),
    limitation:'Observed for this response only. No citation is not proof of non-retrieval; source occurrence does not explain selection or establish editorial independence.'}));
}

export function entityResearchAgenda(raw:Row,visibility:Row){
  const pages=rows(raw.pages),a=raw.analysis??{};
  const grounded=(c:Row)=>c.confidence==='high'&&typeof c.value==='string'&&!!c.value.trim()&&typeof c.excerpt==='string'&&c.excerpt.includes(c.value)&&!!c.excerpt.trim()&&
    pages.some(p=>p.url===c.url&&String(p.text??'').includes(c.excerpt));
  const facts:Row[]=['services','areas','customers','differentiators','contacts'].flatMap(k=>rows(a[k]).filter(grounded).map(c=>({...c,factType:k})));
  const sources=rows(raw.ecosystemResearch?.admittedSources??raw.ecosystemResearch?.sources)
    .filter(s=>s.identity==='matched'&&s.status==='inspected');
  const observations=providerSourceObservations(visibility,raw.url);
  const leads=validatedResearchLeads(raw,raw.ecosystemResearch?.researchLeads??a.researchLeads);
  // A matched profile is not evidence for every lens. Roles describe research
  // relevance only, never verified independence, validity or a coverage quota.
  const roles=(s:Row)=>[s.recordRole,s.role,s.selectionRole,s.researchRole,sourceRole(s.url,raw.url)].filter(v=>typeof v==='string').join(' ');
  const relevantSources=(id:string)=>sources.filter(s=>{
    const role=roles(s);
    if(id==='credentials')return /issuer|credential|regulator/.test(role);
    if(id==='profiles')return /profile|directory|association|review platform/.test(role);
    if(id==='reputation')return /review platform|reputation/.test(role);
    if(id==='publication')return /editorial|publication|mention/.test(role);
    if(id==='authority')return /editorial|publication|issuer|regulator|mention/.test(role);
    return false;
  }).map(s=>({url:s.url,observedAt:s.observedAt,role:s.recordRole??s.role??s.selectionRole??s.researchRole??sourceRole(s.url,raw.url),
    independence:s.independence??'unverified',identityBasis:s.identityBasis,
    status:'Identity-matched source lead; individual claims and source role require review'}));
  return {objective:'Maximize AI search discoverability, citation suitability, entity credibility and competitive recommendation potential using verified business evidence.',
    dimensions:entityResearchDimensions.map(([id,dimension,question])=>{
      const evidence:Row[]=id==='competitive'?observations.filter(o=>o.competitors.length):id==='retrieval'||id==='website'?pages.map(p=>({url:p.url,status:p.status})):
        id==='local'?facts.filter(c=>['areas','contacts'].includes(c.factType)):
        id==='entity'?facts:relevantSources(id);
      evidence.push(...leads.filter(c=>c.dimension===id).flatMap(c=>c.evidence));
      return {id,dimension,question,evidence,status:evidence.length?'Evidence leads available; evaluate applicability':'Not assessed; applicability unresolved',
        disposition:'Research dimension only; no intervention, deficiency, authority claim or implementation commitment established.'};
    }),providerSources:observations,
    unclassifiedSources:sources.filter(s=>!/issuer|credential|regulator|profile|directory|association|review platform|reputation|editorial|publication|mention/.test(roles(s))).map(s=>({url:s.url,observedAt:s.observedAt,
      status:'Inspected identity-matched record; investigative role unresolved',nextAction:'Inspect publisher ownership, authorship, business-linked passages and applicable update or contribution process before assigning authority, reputation or publication value.'})),
    researchLeads:leads,
    selectionPolicy:'Choose research and interventions from the business, its industry, observed purchasing intent and unresolved evidence. No minimum task count, dimension quota or mandatory content asset. Lack of public evidence never establishes a deficiency.',
    validationPolicy:'Independently verify facts and actual changes first. Measure visibility separately with comparable repeated provider/model/question/geography samples and authorized console evidence; report uncertainty and commercial enquiry quality without attributing causation.'};
}

/** Six-part intervention contract shared by saved strategy and implementation handoff. */
export function interventionDossier(o:Row){
  return {commercialEvaluation:interventionValue(o),observedOpportunity:o.problem??o.detail,
    supportingEvidence:rows(o.evidence),
    plausibleMechanism:o.why??'Unestablished; substantiate the mechanism before agreeing implementation.',
    implementationActions:o.work,
    requiredPermissions:Array.isArray(o.required)&&o.required.length?o.required:['Confirm exact factual draft and agreed scope; use existing authorized access; publishing and external actions require actual owner authorization.'],
    expectedCommercialRelevance:o.commercialRelevance??o.relatedQuestions??o.supportingResearch?.question??o.externalReview?.customerBenefit??
      'Buyer impact is unverified; establish the specific service, market and purchasing decision this change helps before committing scope.',
    independentValidation:[...(Array.isArray(o.independentAcceptance)?o.independentAcceptance:[]),...(o.implementationPlan?.validation??[]),
      'A separate checker verifies original dated sources, identity, factual approvals and the actual before/after change at the named destination; report failed or blocked checks. Implementation correctness does not establish AI visibility lift.'],
    outcomeValidation:'Retain a comparable pre-change baseline; repeat the same purchasing questions, geography, providers and model/configuration across an agreed window with separate paid-request authorization. Track citations, eligible recommendations and qualified enquiries separately; report uncertainty and confounders.'};
}
