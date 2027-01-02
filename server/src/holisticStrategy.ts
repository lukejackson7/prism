import {validatedResearchInterventions} from './semanticResearch.js';
import {ecosystemPlan} from './ecosystemResearch.js';
import {redundantPlacement,externalOpportunities} from './ecosystemClaims.js';
import {createHash} from 'node:crypto';
import {canonicalPageKey} from './retrievalEvidence.js';
import {primaryServiceRelevant} from './interventionTargeting.js';
import {matchOffering} from './serviceMatching.js';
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
 // Strategic actions come from evidence-grounded research conclusions, never
 // automatic fact relocation or credential-link templates. Unknowns remain
 // in the research agenda rather than fabricated implementation projects.
 const coverage=[
   {dimension:'Business intelligence',evidence:[...facts.services,...facts.areas,...facts.customers,...facts.differentiators,...facts.contacts],unknown:'Business model, delivery process and unpublished project records require explicit source passages or owner confirmation.'},
   {dimension:'Customer intelligence',evidence:observations.map(o=>({responseId:o.id,question:o.query,service:o.service,location:o.location})),unknown:'Questions are sampled research intent, not verified customer demand or objection frequency.'},
   {dimension:'Website intelligence',evidence:pages.map(p=>({url:p.url,headings:Array.isArray(p.headings)?p.headings.length:null,structuredData:Array.isArray(p.structuredData)?p.structuredData.length:null,links:Array.isArray(p.links)?p.links.length:null,status:p.status??null,canonical:p.canonical??null,indexability:p.indexability??null,rendering:p.rendering??null})),unknown:'Unvisited pages and unavailable rendering/indexing evidence remain unassessed.'},
   {dimension:'Competitive intelligence',evidence:(visibility.observedCompetitors??[]).map((c:Row)=>({name:c.name,url:c.url,responseId:c.responseId})),unknown:'Response attribution is not source verification, comparator eligibility or proof of ranking mechanisms.'},
   {dimension:'External discoverability',evidence:[...new Set<string>((visibility.observations??[]).flatMap((o:Row)=>o.citations??[]).map((c:any)=>typeof c==='string'?c:c.url).filter((u:string)=>u&&host(u)!==host(raw.url)))].map(url=>({url,status:'Observed response citation; business representation and independence require source review'})),unknown:'No missing listing, review deficit, identity inconsistency or indexing failure is established by unsampled sources.'},
 ].map(c=>({...c,status:c.evidence.length?'Saved evidence available':'Not assessed',limitation:c.unknown}));
 opportunities.push(...externalOpportunities(raw),...sourcePreparationOpportunities(raw),...competitiveOptimizations(raw));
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
export function corroborationLinks(_raw:Row):Row[]{
 // A matching credential record is research evidence, not a selected strategy.
 // The existing semantic synthesis evaluates any substantive verification work.
 return [];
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
   optimizationApproaches:{corrective:'Resolve demonstrated technical, factual, accessibility and entity consistency problems',competitive:'Address supported differences relative to relevant competitors',developmental:'Strengthen authority, expertise, original evidence, citation suitability and positioning using supported facts'},
   opportunityStages:candidates.map((c,i)=>({...c,delivery:strategicItems[i].delivery??(strategicItems[i].planningOnly?'owner-dependent':strategicItems[i].offsitePreparation?'preparation':'existing-page'),selected:workload.recommended.some((r:Row)=>r.id===c.id),executionStatus:strategicItems[i].planningOnly??'Proposed; independent validation and actual access/approval required'})),
   externalResearch:holistic.ecosystemResearch,
   externalWork:[...items.filter(o=>o.externalIntervention||o.offsitePreparation).map(o=>({...interventionDossier(o),target:o.page,status:o.offsitePreparation?'Source-supported draft preparation; no submission authorized':o.planningOnly??'Independently verified; owner-authorized specific scope',change:o.work,evidence:o.evidence,ownerRequirements:o.required,effortHours:o.estimatedExternalHours,validation:o.independentAcceptance,scope:workload.recommended.some((r:Row)=>r.id===o.id)?'Selected specific deliverable in coordinated one-day scope':'Deferred separate external scope'})),...((holistic.ecosystemResearch.admittedSources??holistic.ecosystemResearch.sources) as Row[]).filter(s=>s.identity==='matched'&&!items.some(o=>(o.externalIntervention||o.offsitePreparation)&&o.page===s.url)).map(s=>({target:s.url,evidence:s.passages,
     interventionEstablished:false,status:'Research lead only; no intervention established',nextResearchAction:'Compare this exact profile or independent record against current approved service, location and contact facts. Propose only specific verified discrepancies or material purchasing information improvements.',
     customerValue:'Accurate service eligibility and contact information at an external purchasing source.',mechanism:'Consistent, accessible business information may aid entity understanding; selection causation remains unproven.',
     ownerRequirements:['Approve exact facts and proposed changes','Provide authorized account access or approve a publisher correction request'],
     scope:'Owner-dependent external work; excluded from automatic $750 qualification until exact changes and effort are established',
     validation:['Independent checker compares original source, approved facts and final published record','Retain dated before/after passages and publisher response','Remeasure matched purchasing questions only with separate spending authorization']}))],
   criticalFindings:items.filter(o=>o.prioritization?.order?.[1]===0).map(o=>({...interventionDossier(o),executionDisposition:o.planningOnly??workload.deferred.find((d:Row)=>d.id===o.id&&d.problem===o.problem)?.reason??'Conditional approval required'})),
   qualifiedImplementation:candidates.filter(c=>workload.recommended.some((r:Row)=>r.id===c.id)),
   ownerDependent:[...holistic.ownerQuestions,...items.filter(o=>/Owner-dependent/i.test(o.planningOnly??'')).map(o=>interventionDossier(o))],
   longerTerm:items.filter(o=>o.delivery==='longer-term'||/Longer-term|separate scope/i.test(o.planningOnly??'')).map(o=>interventionDossier(o)),deferred:workload.deferred,optionalContent:'Separate Content Development setting and scope required',recurring:pilot,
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
