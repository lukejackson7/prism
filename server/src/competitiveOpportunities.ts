import {interventionValue} from './interventionValue.js';
import {createHash} from 'node:crypto';
import {competitiveSources,sourceHost,pageType} from './competitiveSources.js';
import {purchasingEligibility} from './purchasingIntelligence.js';
import {canonicalPageKey} from './retrievalEvidence.js';
import {sameArea} from './scope.js';
import {verifiedCustomerImpact,maintenanceOnly} from './recommendationQuality.js';
import {interventionTargets} from './interventionTargeting.js';

type Row=Record<string,any>;
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const unique=(items:Row[])=>[...new Map(items.map(e=>[JSON.stringify(e),e])).values()];
export type OpportunityReview={opportunityId:string;revision:string;reviewer:string;independentReviewer:string;reviewedAt:string;
  customerImpact:{url:string;excerpt:string;detail:string};ownerApprovalArtifact:string;accessArtifact:string;approvedFactsArtifact:string;independentReviewArtifact:string;comparatorEligibilityArtifact:string;scope:'existing_page'|'new_content'|'external';};

export function competitiveOpportunities(raw:Row,visibility:Row,items:Row[]=[],library:Row[]=[],reviews:OpportunityReview[]=[]){
  raw={...raw,pages:[...(raw.pages??[])].sort((a:Row,b:Row)=>a.url.localeCompare(b.url)||String(a.text).localeCompare(String(b.text)))};
  const sources=competitiveSources(visibility,library),analysis=raw.analysis??{},website=raw.url||raw.pages?.[0]?.url||'';
  const observations:Row[]=visibility.observations??[];
  const candidates:Row[]=[],researchGaps:Row[]=[];
  for(const observation of observations){
    let purchasing=observation.purchasing;try{if(typeof purchasing==='string')purchasing=JSON.parse(purchasing||'null');}catch{continue;}
    const eligibility=purchasingEligibility(raw.industry||raw.verification?.requestedIndustry||observation.service||'',
      raw.verification?.requestedLocation||analysis.areas?.find((a:Row)=>sameArea(a.value,observation.location||''))?.value||'',analysis.services??[],
      {service:observation.service||'',location:observation.location||'',purchasing});
    // Existing visibility observations have already passed the saved scope gate;
    // direct module consumers must provide grounded service/geographic evidence.
    const eligible=observation.eligibility?.eligible===true||eligibility.state==='eligible';
    if(!eligible||observation.reviewRequired||observation.recommendationEligible===false||observation.recommended||!observation.query)continue;
    const selected=sources.records.filter(r=>r.responseId===observation.id&&!r.reviewRequired&&['direct_recommendation','shortlist_inclusion'].includes(r.classification));
    const peers=selected.flatMap(r=>r.relationships.filter(s=>s.role==='first-party'&&['repair service','service information','geographic coverage','commercial terms','request route'].includes(s.pageType))
      .map(s=>({name:r.name,url:s.originalUrl,excerpt:r.answerPassage||s.answerPassage,responseId:r.responseId,provider:r.provider,
        sourceStatus:s.sourcePassages.length?'Saved page available; claim review required':'Answer attribution only; current source truth unverified'})));
    if(!peers.length)continue;
    const pageFacts=(raw.pages??[]).flatMap((p:Row)=>{
      const text=String(p.text??'');
      return [...text.matchAll(/equipment repairs?|service.call|waiv\w*|request|\bCPO\b|\bPHTA\b|pump|heater|filter/gi)].slice(0,6)
        .map(m=>({url:p.url,excerpt:text.slice(Math.max(0,m.index!-100),Math.min(text.length,m.index!+350)),observedAt:p.observedAt??null}));
    });
    const facts=unique([...(analysis.services??[]),...(analysis.contacts??[]),...(analysis.differentiators??[]),...pageFacts].filter((c:Row)=>c.url&&c.excerpt));
    if(/coverage|neighborhood|service.area/i.test(observation.query)&&!(raw.pages??[]).some((p:Row)=>pageType(p.url)==='geographic coverage')){
      const links=[...new Set<string>((raw.pages??[]).flatMap((p:Row)=>p.links??[]))].filter(link=>sourceHost(link)===sourceHost(website)&&pageType(link)==='geographic coverage');
      researchGaps.push({responseId:observation.id,question:observation.query,status:'not assessed',candidateUrls:links,
        nextStep:'Inspect the already-linked coverage candidates within the existing crawl budget before alleging a website deficiency. Unvisited content is unknown.'});continue;
    }
    const existingPages=interventionTargets(raw,observation);
    if(!facts.length||!existingPages.length)continue;
    const matched=items.filter(o=>!maintenanceOnly(o)&&existingPages.some(p=>p.url===o.page||o.urls?.includes(p.url)));
    const candidate=matched.filter(o=>o.confidence==='high'&&(verifiedCustomerImpact(o)||interventionValue(o).sufficient)).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))[0];
    const evidence=candidate?.evidence??facts;
    candidates.push({version:1,business:analysis.identity?.value||website,question:observation.query,responseIds:[observation.id],eligibility:{...eligibility,state:'eligible'},
      disadvantage:'Business not recommended in the identified eligible saved selection responses; selected peers have attributable purchasing-information URLs. Mentions and citations are separate outcomes.',
      competitorEvidence:peers,customerEvidence:evidence,counterevidence:facts,
      mechanism:'A clearer route to verified purchase-critical facts may help buyers and retrieval systems assess fit. Citation frequency does not establish why a provider was selected.',
      affectedPages:existingPages.map((p:Row)=>p.url),
      targetingEvidence:existingPages,
      implementation:candidate?.work||`No intervention selected. Investigate the actual buyer task "${observation.query}" against the supplied business and comparator evidence. A missed recommendation does not establish a website problem or authorize edits.`,
      valueAssessment:candidate?.valueAssessment,customerImpact:candidate?.customerImpact,factualConfidence:candidate?.confidence,
      contentBoundary:'Additional pages and substantive original content require separately enabled Content Development and separate scope.',
      type:candidate?'existing_page_information':'request_path',lane:'experimental_hypothesis',
      permissions:['Owner confirms current scope and commercial terms','Existing CMS access, staging and rollback','Owner approval of the exact diff','Independent evidence review before paid scope'],
      workload:{minHours:4,maxHours:5,basis:'Provisional existing-page inspection, small edit, shared independent QA and handoff; re-estimate after CMS inspection.'},
      completion:['A separate checker finds applicable service/equipment, eligibility, commercial conditions and the correct request route from mobile and desktop.','Compare the diff with owner-approved facts; verify links in a safe staging sink and retain rollback evidence.'],
      measurement:{responseIds:[observation.id],question:observation.query,provider:observation.provider,model:observation.model??null,channel:observation.channel??null,
        configuration:observation.configuration??null,observedAt:observation.observedAt??null,
        outcome:'Repeat frozen eligible unbranded questions after independently verified publication. Report direct recommendation, shortlist, linked citations, reviewed factual accuracy and source changes separately.',
        paidAuthorization:'Required separately; never dispatched automatically'},
      confounders:['Business age, scale, locations and operating model may differ. Unmeasured attributes remain unknown.','No indexing, retrieval or missing-service failure is established by omission.'],
      evidenceStrength:candidate?'supported_customer_problem':'answer_pattern',commercialRelevance:'Specific observed purchasing decision',effectConfidence:'unestablished',state:'needs_review',
      blockedReasons:['Current customer consequence, source support, owner facts, access and independent review require evidence.']});
  }
  const grouped=new Map<string,Row>();
  for(const c of candidates){
    const k=JSON.stringify([c.question,c.implementation]);const prior=grouped.get(k);
    if(prior){prior.responseIds=[...new Set([...prior.responseIds,...c.responseIds])];prior.competitorEvidence=unique([...prior.competitorEvidence,...c.competitorEvidence]);prior.measurements.push(c.measurement);}
    else grouped.set(k,{...c,measurements:[c.measurement]});
  }
  const opportunities:Row[]=[...grouped.values()].map((c):Row=>{
    const outcomes=observations.filter(o=>o.query===c.question).map(o=>({responseId:o.id,provider:o.provider||'Unknown provider',
      model:o.model,channel:o.channel,recommended:!!o.recommended,mentioned:!!o.mentioned,cited:o.cited===undefined?
        (o.citations??[]).some((u:string|Row)=>sourceHost(typeof u==='string'?u:u.url)===sourceHost(website)):!!o.cited,
      reviewRequired:!!o.reviewRequired,recommendationEligible:o.recommendationEligible!==false}));
    c={...c,outcomes};
    const id=digest([website,c.question,c.implementation]).slice(0,24),revision=digest([c,raw.pages,raw.analysis]);
    const review=reviews.find(r=>r.opportunityId===id&&r.revision===revision);
    // A review is invalidated by any evidence/scope change. A boolean cannot
    // replace an inspectable buyer task, approved facts or independent review.
    const impact=review?.customerImpact;
    const grounded=impact&&(raw.pages??[]).some((p:Row)=>canonicalPageKey(p.url)===canonicalPageKey(impact.url)&&String(p.text??'').includes(impact.excerpt));
    const qualified=c.evidenceStrength==='supported_customer_problem'&&interventionValue({evidence:c.customerEvidence,valueAssessment:c.valueAssessment,customerImpact:c.customerImpact,confidence:c.factualConfidence}).sufficient&&review&&grounded&&!!impact!.detail.trim()&&review.reviewer!==review.independentReviewer&&
      review.ownerApprovalArtifact&&review.accessArtifact&&review.approvedFactsArtifact&&review.independentReviewArtifact&&review.comparatorEligibilityArtifact&&review.scope==='existing_page';
    return {...c,id,revision,review:review??null,lane:qualified?'executable_initial':review?.scope==='new_content'?'optional_content':review?.scope==='external'?'external_authority':c.lane,
      state:qualified?'qualified':'needs_review',blockedReasons:qualified?[]:c.blockedReasons,
      rankBasis:{evidence:c.evidenceStrength,buyerRelevance:'specific',feasibility:qualified?'access_ready':'conditional',effort:'4–5 hours provisional',measurability:c.measurement.configuration&&c.measurement.model?'frozen configuration available':'baseline configuration incomplete'}};
  }).sort((a,b)=>Number(b.state==='qualified')-Number(a.state==='qualified')||
    Number(b.evidenceStrength==='supported_customer_problem')-Number(a.evidenceStrength==='supported_customer_problem')||
    Number(!!b.measurement.configuration&&!!b.measurement.model)-Number(!!a.measurement.configuration&&!!a.measurement.model)||
    a.workload.maxHours-b.workload.maxHours||b.responseIds.length-a.responseIds.length||a.id.localeCompare(b.id));
  return {version:1 as const,sources,opportunities,topThree:opportunities.slice(0,3),researchGaps,
    limitation:'No numerical lift forecast. Missing customer evidence is not a deficiency. Qualified scope still requires exact implementation approval and independent completion; observed visibility effects are separate.'};
}

export function opportunityLines(engine:ReturnType<typeof competitiveOpportunities>|undefined){
  if(!engine)return [];
  return [engine.limitation,...engine.researchGaps.map(g=>`Research sampling gap | response ${g.responseId} | ${g.question} | candidate URLs (content unknown): ${g.candidateUrls.join(', ')} | ${g.nextStep}`),...engine.topThree.flatMap(o=>[
    `Opportunity ${o.id} revision ${o.revision} | ${o.state} | ${o.lane} | Question: ${o.question}`,
    `Observed disadvantage: ${o.disadvantage} Responses: ${o.responseIds.join(', ')}`,
    ...(o.outcomes??[]).map((r:Row)=>`Saved outcome | ${r.provider} | response ${r.responseId} | ${r.reviewRequired?'recommendation uncertain':!r.recommendationEligible?'informational; recommendation not scored':r.recommended?'recommended':'not recommended'} | ${r.mentioned?'mentioned':'not mentioned'} | ${r.cited?'website cited':'website not cited'}`),
    ...o.competitorEvidence.map((e:Row)=>`Competitor ${e.name} | ${e.url} | response ${e.responseId} | ${e.excerpt} | ${e.sourceStatus}`),
    ...o.customerEvidence.map((e:Row)=>`Customer evidence: ${e.url} | ${e.excerpt}`),
    ...o.counterevidence.map((e:Row)=>`Counterevidence (already published): ${e.url} | ${e.excerpt}`),
    `Mechanism hypothesis: ${o.mechanism}`,`Specific implementation: ${o.implementation}`,
    `Permissions/resources: ${o.permissions.join('; ')} Workload: ${o.workload.minHours}–${o.workload.maxHours} active hours. ${o.workload.basis}`,
    `Independent completion: ${o.completion.join(' ')}`,`Future measurement: ${JSON.stringify(o.measurements)}`,
    `Gates: ${o.blockedReasons.join('; ')||'Qualified reviewed scope; execution still requires exact diff approval'}`])];
}
