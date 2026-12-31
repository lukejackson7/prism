import {validatedResearchInterventions} from './semanticResearch.js';
import {ecosystemPlan} from './ecosystemResearch.js';
import {redundantPlacement,externalOpportunities} from './ecosystemClaims.js';
import {createHash} from 'node:crypto';
import {canonicalPageKey} from './retrievalEvidence.js';
import {interventionTargets,primaryServiceRelevant} from './interventionTargeting.js';
import {matchOffering,serviceConcepts} from './serviceMatching.js';
import {purchasingServiceLabel} from '../../src/serviceCategories.js';
import {sameArea} from './scope.js';
import {entityResearchAgenda,interventionDossier} from './entityIntelligence.js';
import {competitiveOptimizations} from './competitiveOptimization.js';

type Row=Record<string,any>;
const norm=(v:unknown)=>String(v??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const contains=(text:unknown,part:unknown)=>!!norm(part)&&norm(text).includes(norm(part));
const host=(u:string)=>{try{return new URL(u).hostname.replace(/^www\./,'');}catch{return '';}};

// Reuse saved research. Neither this synthesis nor its proposals dispatch research,
// assert website-wide absence, or authorize changes to a client's properties.
export function holisticStrategy(raw:Row,visibility:Row){
 const analysis=raw.analysis??{},pages:Row[]=(raw.pages??[]).filter((p:Row)=>host(p.url)===host(raw.url));
 const grounded=(c:Row)=>c?.confidence==='high'&&typeof c.value==='string'&&typeof c.excerpt==='string'&&!!norm(c.value)&&!!norm(c.excerpt)&&contains(c.excerpt,c.value)&&
   pages.some(p=>canonicalPageKey(p.url)===canonicalPageKey(c.url)&&contains(p.text,c.excerpt));
 const facts=Object.fromEntries(['services','areas','customers','differentiators','contacts'].map(k=>[k,(analysis[k]??[]).filter(grounded)]));
 const observations:Row[]=(visibility.observations??[]).filter((o:Row)=>o.query&&o.recommendationEligible!==false&&!o.reviewRequired&&o.eligibility?.eligible!==false&&
   (o.eligibility?.eligible===true||facts.areas.some((a:Row)=>sameArea(a.value,o.location??''))&&
     matchOffering(o.service??'',raw.industry??'',facts.services).eligible));
 const opportunities:Row[]=[],ownerQuestions:Row[]=[];
 const seen=new Set<string>(),targetCache=new Map<string,Row|undefined>();
 for(const o of observations){
   const specific=serviceConcepts(o.service??'').filter(w=>!['pool','hvac','care','residential','commercial'].includes(w));
   const targetingRaw=specific.length?raw:{...raw,pages:(raw.pages??[]).filter((p:Row)=>{try{return /^\/(?:services?\/?)?$/.test(new URL(p.url).pathname);}catch{return false;}})};
   const targetKey=JSON.stringify([o.query,o.service,o.location]);
   if(!targetCache.has(targetKey))targetCache.set(targetKey,interventionTargets(targetingRaw,o)[0]);
   const target=targetCache.get(targetKey);if(!target||target.intent!=='service')continue;
   const page=pages.find(p=>p.url===target.url);if(!page)continue;
   const capabilities=facts.services.filter((c:Row)=>matchOffering(o.service??'',raw.industry??'',[{value:c.value,excerpt:c.excerpt,url:c.url}]).eligible);
   if(!capabilities.length)continue;
   // Transfer actual, relevant business evidence to the buying location, rather
   // than inventing a deficiency or treating a competitor's claim as our own.
   const substantive=(c:Row)=>!!norm(c.value).split(' ').filter(w=>!['home','homes','homeowner','homeowners','customer','customers','client','clients','resident','residents','residential','commercial','business','businesses','pool','property','properties','owners','owner','and','or','alike','environment','environments'].includes(w)).length&&
     !/\b(?:years?|since|founded|family.owned|locally.owned|locally operated|friendly|trusted|quality|best)\b/i.test(c.value)&&norm(c.value).split(' ').length>=2&&c.excerpt.length>=80;
   const relevant=(c:Row)=>specific.length?specific.some(w=>serviceConcepts(c.excerpt).includes(w)):
     matchOffering(o.service??'',raw.industry??'',[{...c,value:c.excerpt}]).eligible;
   const support=[...facts.customers,...facts.differentiators].filter((c:Row)=>substantive(c)&&
     canonicalPageKey(c.url)!==canonicalPageKey(page.url)&&!redundantPlacement(raw,page,c.value)&&
     relevant(c)&&
     !/\b(?:not|no longer|never)\b/i.test(c.excerpt)).slice(0,2);
   if(!support.length){
     if(!ownerQuestions.some(q=>q.page===page.url))ownerQuestions.push({page:page.url,question:o.query,
       ask:`For ${capabilities[0].value}, which customer or property types are eligible, what information is needed for a quote, and which existing completed-work or credential records may we use on ${page.url}? Confirm any limits; do not create new claims.`,
       unlocks:'A specific service-fit or evidence-placement intervention; no deficiency is established by unavailable information.'});
     continue;
   }
   const signature=JSON.stringify([page.url,support.map(c=>c.value)]);if(seen.has(signature)||opportunities.length>=3)continue;seen.add(signature);
   const evidence=[capabilities[0],...support];
   const id='proactive:'+createHash('sha256').update(signature).digest('hex').slice(0,16);
   const serviceLabel=purchasingServiceLabel(o.service)??purchasingServiceLabel(capabilities[0].value)??o.service;
   const work=`On ${page.url}, group the existing ${serviceLabel} service scope with a visible customer decision section using only these published facts: ${support.map(c=>JSON.stringify(c.value)).join('; ')}. Link each supporting record at ${[...new Set(support.map(c=>c.url))].join(', ')} from that section. Preserve existing service limits and inquiry routes. Reuse existing copy; stop if current inspection shows this information is already equally accessible at the service decision point.`;
   opportunities.push({id,key:'services',optimizationCategory:'competitive',strategyType:'Competitive optimization',status:'Improvement opportunity',
     problem:`Bring ${support.map(c=>c.value).join('; ')} into the ${serviceLabel} purchasing journey on ${page.url}. These facts are documented elsewhere in the saved site.`,
     work,why:`Help buyers answering "${o.query}" assess service fit using the business's own documented evidence. Clearer contextual evidence may aid retrieval and understanding; provider selection causation is unknown.`,
     evidence,verifiedCapabilities:capabilities,urls:[page.url],affectedUrls:[page.url],page:page.url,
     priority:'High',confidence:'high',difficulty:'Low',materials:[],
     required:['Owner confirms the cited public facts are current and approves their contextual reuse','Website CMS or template access','Owner approval of the exact factual draft and publishing location'],
     supportingResearch:{responseIds:[o.id],question:o.query,service:o.service,sourcePages:support.map(c=>c.url)},
     independentAcceptance:['A separate checker verifies every reused statement against the cited original record and owner approval.','Verify a substantive before/after change at the named decision point; cancel if already equivalent.','Check relevant internal links, existing inquiry routes, mobile and desktop rendering; retain rollback.'],
     limitations:['This is proactive presentation of existing capabilities, not a verified website defect.','Competitor recommendations do not establish causation. No visibility increase is guaranteed.']});
 }
 const coverage=[
   {dimension:'Business intelligence',evidence:[...facts.services,...facts.areas,...facts.customers,...facts.differentiators,...facts.contacts],unknown:'Business model, delivery process and unpublished project records require explicit source passages or owner confirmation.'},
   {dimension:'Customer intelligence',evidence:observations.map(o=>({responseId:o.id,question:o.query,service:o.service,location:o.location})),unknown:'Questions are sampled research intent, not verified customer demand or objection frequency.'},
   {dimension:'Website intelligence',evidence:pages.map(p=>({url:p.url,headings:Array.isArray(p.headings)?p.headings.length:null,structuredData:Array.isArray(p.structuredData)?p.structuredData.length:null,links:Array.isArray(p.links)?p.links.length:null,status:p.status??null,canonical:p.canonical??null,indexability:p.indexability??null,rendering:p.rendering??null})),unknown:'Unvisited pages and unavailable rendering/indexing evidence remain unassessed.'},
   {dimension:'Competitive intelligence',evidence:(visibility.observedCompetitors??[]).map((c:Row)=>({name:c.name,url:c.url,responseId:c.responseId})),unknown:'Response attribution is not source verification, comparator eligibility or proof of ranking mechanisms.'},
   {dimension:'External discoverability',evidence:[...new Set<string>((visibility.observations??[]).flatMap((o:Row)=>o.citations??[]).map((c:any)=>typeof c==='string'?c:c.url).filter((u:string)=>u&&host(u)!==host(raw.url)))].map(url=>({url,status:'Observed response citation; business representation and independence require source review'})),unknown:'No missing listing, review deficit, identity inconsistency or indexing failure is established by unsampled sources.'},
 ].map(c=>({...c,status:c.evidence.length?'Saved evidence available':'Not assessed',limitation:c.unknown}));
 opportunities.push(...corroborationLinks(raw),...externalOpportunities(raw),...sourcePreparationOpportunities(raw),...competitiveOptimizations(raw));
 const sourceUrls=new Set(opportunities.flatMap(o=>[o.page,...o.evidence.map((e:Row)=>e.url)]));
 return {version:3,researchAgenda:entityResearchAgenda(raw,visibility),ecosystemResearch:raw.ecosystemResearch??{plan:ecosystemPlan(raw,visibility),sources:[]},coverage,opportunities,ownerQuestions,sourcePages:pages.filter(p=>sourceUrls.has(p.url)).map(p=>({url:p.url,text:p.text,links:p.links,headings:p.headings,structuredData:p.structuredData})),
   diagnosis:{observations:observations.map(o=>({responseId:o.id,question:o.query,recommended:!!o.recommended,mentioned:!!o.mentioned,cited:o.cited??null})),
     interpretations:opportunities.map(o=>({opportunityId:o.id,dimension:'Service relevance and credibility',interpretation:o.why,evidence:o.evidence})),
     hypotheses:['Discoverability, entity understanding, geography, authority and source suitability can affect visibility, but saved response outcomes alone cannot identify the obstacle.'],
     missingInformation:coverage.map(c=>({dimension:c.dimension,detail:c.unknown}))},
   researchBudget:{additionalRequests:0,additionalProviderCost:0,policy:'Reuse saved pages, claims, questions and citations. Any live refresh uses existing bounded research and explicit spending authorization.'}};
}

/** A bounded verification-route improvement from a matching public record, without an
 * external-account edit, absence claim, ranking claim or additional review stage. */
export function corroborationLinks(raw:Row):Row[]{
 const sources:Row[]=raw.ecosystemResearch?.admittedSources??raw.ecosystemResearch?.sources??[];
 const pages:Row[]=raw.pages??[],opportunities:Row[]=[];
 // Derive labels from this business's grounded claims, never an issuer/industry list.
 const disputed=/\b(?:not|no longer|revoked|expired|suspended|inactive|denied|unlicensed)\b/i;
 const labels=(raw.analysis?.differentiators??[]).filter((c:Row)=>c.confidence==='high'&&typeof c.value==='string'&&typeof c.excerpt==='string'&&c.excerpt.includes(c.value)&&!disputed.test(c.excerpt)&&
   /certif|licen|authorized|dealer|member|accredit|contractor|rated|rating|registered/i.test(c.value)&&
   pages.some(p=>p.url===c.url&&String(p.text??'').includes(c.excerpt))).flatMap((official:Row)=>
     official.value.split(/;|\s+and\s+/i).map((label:string)=>({official,fact:label.replace(/(?:[\u00ae\u2122]|\s+(?:contractor|certified|rated|rating))+$/gi,'').trim()})))
   .filter((c:Row)=>norm(c.fact).split(' ').length>=2&&c.official.excerpt.includes(c.fact));
 for(const {official,fact} of labels){
   const source=sources.find(s=>(s.recordRole==='original issuer'||(raw.ecosystemResearch?.reviews??[]).some((r:Row)=>r.issuerRecordVerified===true&&r.credentialHolderConfirmed===true&&r.after?.url===s.url))&&host(s.url)!==host(raw.url)&&s.identity==='matched'&&s.status==='inspected'&&!(s.passages??[]).some((p:Row)=>contains(p.excerpt,fact)&&disputed.test(p.excerpt))&&(s.passages??[]).some((p:Row)=>contains(p.excerpt,fact)));
   if(!source)continue;
   const passage=source.passages.find((p:Row)=>contains(p.excerpt,fact)),issuer=host(source.url);
   const target=pages.filter(p=>host(p.url)===host(raw.url)&&Array.isArray(p.externalLinks)&&primaryServiceRelevant(raw,p)&&
     ![...(p.links??[]),...p.externalLinks].some((u:string)=>canonicalPageKey(u)===canonicalPageKey(source.url)))
     .sort((a,b)=>Number(contains(b.text,fact))-Number(contains(a.text,fact)))[0];
   if(!target)continue;
   const id='corroboration:'+createHash('sha256').update(JSON.stringify([target.url,source.url,fact])).digest('hex').slice(0,16);
   const sentence=String(passage.excerpt).split(/\n|(?<=[.!?])\s+/).find(s=>contains(s,fact))!;
   opportunities.push({id,key:'expertise',optimizationCategory:'competitive',strategyType:'Competitive optimization',status:'Improvement opportunity',confidence:'high',priority:'High',difficulty:'Low',
     problem:`Connect the published ${fact} statement with the identity-matched ${issuer} record in the service purchasing journey at ${target.url}.`,
     work:`On ${target.url}, contextualize the existing ${fact} statement with a visible descriptive link to ${source.url}. Preserve the issuer's eligibility and coverage limits and existing inquiry routes. This is evidence navigation, not a new credential claim. Cancel if current inspection finds an equivalent verification route already equally accessible.`,
     why:'Let customers and source readers verify the exact credential or accreditation against the cited public record. The source is classified as an original issuer record; current credential validity and eligibility still require checking. This supports citation suitability and entity disambiguation; recommendation or ranking lift is unproven.',
     evidence:[official,{url:passage.url,excerpt:sentence,confidence:'high'},{url:target.url,excerpt:String(target.text).slice(0,350),confidence:'high'}],
     page:target.url,affectedUrls:[target.url],urls:[target.url],materials:[],
     supportingResearch:{sourceUrl:source.url,observedAt:source.observedAt,identityBasis:source.identityBasis,sourceHash:raw.ecosystemResearch?.sourceHash},
     required:['Existing authorized website access','Confirm current issuer status, service eligibility and the exact link placement within the existing scope'],
     independentAcceptance:['A separate checker reopens the original publisher record, matches business identity and current credential status, and retains dated evidence.','Confirm a substantive verification route at the named service decision point; cancel if already equivalent.','Check the link destination, eligibility wording, mobile and desktop presentation, existing inquiry routes and rollback.'],
     limitations:['A matching public claim is not proof of issuer authority, current credential validity or editorial independence.','No missing listing, review deficit or selection causation is established.']});
 }
 return opportunities;
}

export function coordinatedStrategy(name:string,items:Row[],projects:Row[],workload:Row,holistic:ReturnType<typeof holisticStrategy>,pilot:Row){
 const strategicItems=items;
 const candidates=strategicItems.map(o=>({id:o.id,...interventionDossier(o),category:o.optimizationCategory??(o.status==='Confirmed issue'?'corrective':'competitive'),
   commercialOpportunity:o.relatedQuestions,verifiedCapabilities:o.verifiedCapabilities??o.evidence,observedCondition:o.problem,
   change:o.work,locations:o.affectedUrls??o.urls,mechanism:o.why,ownerRequirements:o.required,
   effort:o.implementationPlan?.estimatedHours,validation:[...(o.independentAcceptance??[]),...(o.implementationPlan?.validation??[])],measurement:o.measurement,
   prioritization:o.prioritization,limitations:o.limitations??[o.causalStatus]}));
 return {objective:`Improve AI search discoverability, citation suitability, entity credibility and competitive recommendation potential for ${name} using verified ecosystem evidence.`,initialPrice:750,
   candidates,initialScope:projects.map(p=>({pages:p.pages,work:p.work,validation:p.validation})),
   optimizationApproaches:{corrective:'Resolve demonstrated technical, factual, accessibility and entity consistency problems',competitive:'Strengthen discoverability, authority, citation suitability and recommendation potential without requiring an existing defect'},
   opportunityStages:candidates.map((c,i)=>({...c,delivery:strategicItems[i].delivery??(strategicItems[i].planningOnly?'owner-dependent':strategicItems[i].offsitePreparation?'preparation':'existing-page'),selected:workload.recommended.some((r:Row)=>r.id===c.id),executionStatus:strategicItems[i].planningOnly??'Proposed; independent validation and actual access/approval required'})),
   externalResearch:holistic.ecosystemResearch,
   externalWork:[...items.filter(o=>o.externalIntervention||o.offsitePreparation).map(o=>({...interventionDossier(o),target:o.page,status:o.offsitePreparation?'Source-supported draft preparation; no submission authorized':o.planningOnly??'Independently verified; owner-authorized specific scope',change:o.work,evidence:o.evidence,ownerRequirements:o.required,effortHours:o.estimatedExternalHours,validation:o.independentAcceptance,scope:workload.recommended.some((r:Row)=>r.id===o.id)?'Selected specific deliverable in coordinated one-day scope':'Deferred separate external scope'})),...((holistic.ecosystemResearch.admittedSources??holistic.ecosystemResearch.sources) as Row[]).filter(s=>s.identity==='matched'&&!items.some(o=>(o.externalIntervention||o.offsitePreparation)&&o.page===s.url)).map(s=>({target:s.url,evidence:s.passages,
     interventionEstablished:false,status:'Research lead only; no intervention established',nextResearchAction:'Compare this exact profile or independent record against current approved service, location and contact facts. Propose only specific verified discrepancies or material purchasing information improvements.',
     customerValue:'Accurate service eligibility and contact information at an external purchasing source.',mechanism:'Consistent, accessible business information may aid entity understanding; selection causation remains unproven.',
     ownerRequirements:['Approve exact facts and proposed changes','Provide authorized account access or approve a publisher correction request'],
     scope:'Owner-dependent external work; excluded from automatic $750 qualification until exact changes and effort are established',
     validation:['Independent checker compares original source, approved facts and final published record','Retain dated before/after passages and publisher response','Remeasure matched purchasing questions only with separate spending authorization']}))],
   ownerDependent:holistic.ownerQuestions,deferred:workload.deferred,optionalContent:'Separate Content Development setting and scope required',recurring:pilot,
   experiments:candidates.filter(o=>o.measurement).map(o=>({opportunityId:o.id,category:'experimental',hypothesis:o.mechanism,boundedChange:o.change,
     locations:o.locations,measurement:o.measurement,rollback:'Restore the staged before-change version and verify affected pages and inquiry routes.',
     stoppingCriterion:'Stop for factual or functional regression; after the separately agreed repeated measurement window, review uncertainty and retain, revise or roll back. No automatic expansion or paid sampling.',
     authorization:'A credible experiment does not need proof of future lift. It does require current approved facts, exact-change owner authorization, access and a frozen comparable baseline before execution.'}))};
}

// A serialized proposal cannot bypass original-evidence validation at report or
// prompt time. Missing full pages means the proactive task must be withheld.
export function proactiveSupport(o:Row,pages:Row[]){
 if(o.optimizationCategory!=='competitive'||!o.id?.startsWith('proactive:'))return true;
 const target=pages.find(p=>canonicalPageKey(p.url)===canonicalPageKey(o.page)&&typeof p.text==='string');
 const service=o.supportingResearch?.service??o.verifiedCapabilities?.[0]?.value??o.evidence?.[0]?.value??'';
 return !!target&&!!service&&primaryServiceRelevant({industry:service,pages},target,service)&&o.evidence?.length>=2&&o.evidence.every((c:Row)=>c.confidence==='high'&&contains(c.excerpt,c.value)&&
   pages.some(p=>canonicalPageKey(p.url)===canonicalPageKey(c.url)&&contains(p.text,c.excerpt)))&&
   o.evidence.slice(1).some((c:Row)=>!redundantPlacement({pages},target,c.value));
}

/** Executable drafting work, not an assertion of an erroneous record or permission to submit. */
export function sourcePreparationOpportunities(raw:Row):Row[]{
 return validatedResearchInterventions(raw,raw.ecosystemResearch?.findings).filter(c=>c.kind!=='competitive').map(c=>({
  id:'source-preparation:'+createHash('sha256').update(JSON.stringify(c)).digest('hex').slice(0,16),key:'external-evidence',offsitePreparation:true,
  optimizationCategory:'competitive',status:'Improvement opportunity',confidence:'high',priority:'Medium',difficulty:'Low',
  problem:`Prepare a specific factual update for ${c.targetUrl}: ${c.buyerBenefit}`,
  work:`Prepare an owner-reviewable update packet for ${c.targetUrl}. Current inspected passage: ${JSON.stringify(c.before.excerpt)}. Proposed factual copy: ${JSON.stringify(c.proposedText)}. Cite ${c.after.url} and document the publisher update route at ${c.process.url}: ${JSON.stringify(c.process.excerpt)}. Include the exact proposed text, source dates and a comparison with the current record. Do not submit or edit an account within this deliverable.`,
  why:c.buyerBenefit,evidence:[c.before,c.after,c.process],page:c.targetUrl,urls:[c.targetUrl],affectedUrls:[c.targetUrl],
  sourcePreparation:c,materials:[],required:['Owner approves the factual draft before any submission','Publisher acceptance and actual authorized account access are required for subsequent publication'],
  independentAcceptance:['A separate checker verifies current source passages and publisher process, checks the draft against official facts, and cancels equivalent or ineligible updates.','Deliver the exact draft, cited sources and update route; do not mark the external record changed or claim visibility lift.'],
  causalStatus:'Specific update preparation; publication, independent endorsement and visibility outcomes remain unestablished',estimatedExternalHours:1.5
 }));
}
