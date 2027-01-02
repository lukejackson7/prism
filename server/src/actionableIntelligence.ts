import {cachedTextTransform} from './textCache.js';
import {holisticStrategy,coordinatedStrategy} from './holisticStrategy.js';
import {opportunityRedundancy} from './ecosystemClaims.js';
import {optimizationApproach} from './competitiveOptimization.js';
import {compareInterventions,interventionPriority} from './interventionPriority.js';
import {businessSource,businessIdentity,competitorUrl} from './competitorIdentity.js';
import {classifyAnswer} from './intelligenceStore.js';
import {normalizeScope,sameArea,placeMention} from './scope.js';
import {uniqueValues} from '../../src/findings.js';
import {serviceCategories} from '../../src/serviceCategories.js';
import {independentComparisons} from './comparativeIntelligence.js';
import {reconcileComparison} from './serviceSemantics.js';
import {sourceKey,commercialQualification,inScope,maintenanceOnly,cosmeticIntervention,verifiedCustomerImpact,recommendationRejection,consolidateRecommendations,consolidatedWorkload,consolidateProjects} from './recommendationQuality.js';

type Row=Record<string,any>;
const host=(url:string)=>{try{return new URL(url).hostname.toLowerCase().replace(/^www\./,'');}catch{return '';}};
const normalizedText=cachedTextTransform((text:string)=>text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim());
const clean=(value:unknown)=>normalizedText(String(value??''));
const overlaps=(a:string,b:string)=>!!clean(b)&&(' '+clean(a)+' ').includes(' '+clean(b)+' ');
const counts=(items:Row[])=>({completed:items.length,recommended:items.filter(o=>o.recommendationEligible!==false&&o.recommended&&!o.reviewRequired).length,
  denominator:items.filter(o=>o.recommendationEligible!==false&&!o.reviewRequired).length,uncertain:items.filter(o=>o.recommendationEligible!==false&&o.reviewRequired).length,
  informational:items.filter(o=>o.recommendationEligible===false).length,
  mentioned:items.filter(o=>o.mentioned).length,cited:items.filter(o=>o.cited).length,responseIds:items.map(o=>o.id)});

// Derive intelligence only from saved responses and crawls. No provider or network requests.
// A cited competitor page is a lead until saved page evidence supports a comparison.
export function actionableIntelligence(raw:Row,visibility:Row,opportunities:Row[],library:Row[]=[]){
  const holistic=holisticStrategy(raw,visibility);
  for(const candidate of holistic.opportunities)if(!opportunities.some(o=>o.id===candidate.id||!candidate.competitiveFinding&&o.page===candidate.page&&o.key===candidate.key&&!o.comparativeFeature))opportunities.push(candidate);
  const obs:Row[]=visibility.observations??[],analysis=raw.analysis??{},name=analysis.identity?.value;
  const targetHost=host(raw.url||raw.pages?.[0]?.url||'');
  const observed:Row[]=(visibility.observedCompetitors??[]).flatMap((c:Row)=>{
    const domain=host(c.url||'');
    if(domain&&!businessSource(c.url))return [];
    const business=library.find(b=>domain&&host(b.website)===domain&&b.analysis?.identity?.value&&
      (clean(c.name)===clean(domain)||businessIdentity(c.name)===businessIdentity(b.analysis.identity.value)));
    const canonical=business?.analysis.identity.value||c.name;
    const generic=/\b(?:directory|website|page|sources?|references?)\b/i.test(canonical)||/[:?]$/.test(canonical);
    const plausible=domain||/^[\p{Lu}\d][\p{L}\p{N}'’&.-]*(?:\s+[\p{Lu}\d][\p{L}\p{N}'’&.-]*)+/u.test(canonical);
    if(generic||!plausible||clean(canonical)===clean(name)||domain&&domain===targetHost)return [];
    return [{...c,url:c.url?competitorUrl(c.url):'',name:canonical,aliases:uniqueValues([canonical,c.name])}];
  });
  const questions:Row[]=obs.map(o=>({...o,outcome:o.reviewRequired?'Uncertain':o.classification?.replace(/_/g,' ')|| (o.recommended?'Recommended':o.mentioned?'Mentioned':o.cited?'Cited':'Absent in saved response'),
    competitors:observed.filter((c:Row)=>c.responseId===o.id).map((c:Row)=>({name:c.name,url:c.url,...classifyAnswer(o.answer||'',c.aliases,'',[],o.query)}))}));
  const dimensions=Object.fromEntries(['service','intent','location'].map(key=>[key,[...new Set<string>(obs.map(o=>o[key]||'Unspecified'))].map(label=>({label,...counts(obs.filter(o=>(o[key]||'Unspecified')===label))}))]));
  const sources=[...new Set<string>(obs.flatMap(o=>o.citations??[]).map(sourceKey))].filter(Boolean).map(url=>({url,host:host(url),
    responseIds:obs.filter(o=>(o.citations??[]).some((u:string)=>sourceKey(u)===url)).map(o=>o.id),
    recommendationResponseIds:obs.filter(o=>o.recommended&&!o.reviewRequired&&(o.citations??[]).some((u:string)=>sourceKey(u)===url)).map(o=>o.id),
    attribution:'Citation belongs to the response; it does not by itself support every business claim.'}));
  const externalSourceReviews:Row[]=sources.filter(s=>s.host!==targetHost).map(source=>{
    const pages=[...(raw.pages??[]),...library.flatMap(b=>b.pages??[])].filter(p=>sourceKey(p.url)===source.url);
    const corroborated=pages.filter(p=>overlaps(p.text,name)&&targetHost&&
      (String(p.text||'').includes(targetHost)||(p.links??[]).some((url:string)=>host(url)===targetHost)));
    const associations=obs.flatMap(o=>(o.retrieval?.citations??[]).filter((c:Row)=>sourceKey(c.url)===source.url).map((c:Row)=>({responseId:o.id,originalUrl:c.url,claim:c.claim,sourceExcerpt:c.sourceExcerpt,
      businesses:observed.filter((b:Row)=>b.responseId===o.id&&overlaps(c.claim,b.name)).map((b:Row)=>b.name),support:'Provider attachment; entailment and independence unverified'})));
    return {...source,status:corroborated.length?'Saved source corroborates business name and official website':'Business listing accuracy unverified',
      representationStatus:'Unknown eligibility',existingRepresentation:corroborated.length?'Name and website located; factual accuracy requires review':'Unknown; no absence established',associations,
      scope:'Research and planning only; no placement, account, outreach or paid implementation authorized',
      evidence:corroborated.map(p=>({url:p.url,excerpt:String(p.text).split(/\n/).find(s=>overlaps(s,name))?.slice(0,600),observedAt:p.observedAt})),
      supportedFacts:corroborated.flatMap(p=>[...(analysis.services??[]),...(analysis.areas??[])].filter((c:Row)=>overlaps(p.text,c.value)).map((c:Row)=>({value:c.value,officialEvidence:{url:c.url,excerpt:c.excerpt}}))),
      nextStep:`Locate ${name||'the business'} on this source. Verify its name, official website, service coverage and contact details against saved official passages. Record the exact listing URL and conflicting text before proposing edits; obtain listing-owner access if correction is supported.`,
      limitation:'A source citation or missing text in the sampled page does not prove an inaccurate or missing business listing.'};
  });
  // Independent inspections are reviews even when no customer measurement cites
  // them. Keep unavailable and unresolved sources explicit; neither proves absence.
  for(const source of raw.ecosystemResearch?.admittedSources??raw.ecosystemResearch?.sources??[]){
    const reviewed={...source,status:source.status==='inspected'?'Original source inspected; factual accuracy and independence require review':'Source unavailable; no absence established',
      inspectionStatus:source.status,existingRepresentation:source.identity==='matched'?'Identity-matched representation observed':'Identity unresolved',
      representationStatus:source.identity==='matched'?'Present; individual claims require review':'Unknown',
      evidence:source.passages??[],scope:'Research evidence; no client change authorized',limitation:source.causality??'Source inspection does not establish editorial independence, credential validity or selection causation.'};
    const existing=externalSourceReviews.findIndex(s=>sourceKey(s.url)===sourceKey(source.url));
    if(existing>=0)externalSourceReviews[existing]={...externalSourceReviews[existing],...reviewed};else externalSourceReviews.push(reviewed);
  }
  const competitorNames=uniqueValues<string>(observed.map((c:Row)=>c.name),businessIdentity);
  const competitors=competitorNames.map(competitorName=>{
    const appearances=observed.filter((c:Row)=>businessIdentity(c.name)===businessIdentity(competitorName));
    const aliases=uniqueValues<string>(appearances.flatMap((c:Row)=>c.aliases));
    const citedUrls=uniqueValues<string>(appearances.map((c:Row)=>c.url).filter(Boolean));
    const classified:Row[]=obs.map(o=>({...o,...classifyAnswer(o.answer||'',aliases,host(citedUrls[0]||''),[name,...competitorNames.filter(n=>n!==competitorName)].filter(Boolean),o.query),
      cited:citedUrls.some(url=>(o.citations??[]).some((source:string)=>host(source)===host(url)))}));
    const recommended=classified.filter(o=>o.recommendationEligible!==false&&o.recommended&&!o.reviewRequired);
    // Match an official domain, never a directory's domain or an ambiguous business name.
    const saved=library.filter(b=>citedUrls.some(url=>host(url)===host(b.website))&&
      (businessIdentity(b.analysis?.identity?.value||'')===businessIdentity(competitorName)||(b.pages??[]).some((p:Row)=>businessIdentity(p.companyName||'')===businessIdentity(competitorName))));
    const measuredPeer=(visibility.competitors??[]).some((p:Row)=>businessIdentity(p.name)===businessIdentity(competitorName));
    const relevantSite=saved.some(b=>{
      const text=(b.pages??[]).map((p:Row)=>p.text||'').join(' ');
      return (analysis.services??[]).some((service:Row)=>overlaps(text,service.value))&&
        (analysis.areas??[]).some((area:Row)=>placeMention(area.value,text));
    });
    const qualitativeEligible=saved.length>0&&(measuredPeer||relevantSite);
    const analyzedStrengths=saved.flatMap(b=>(b.analysis?.assessments??[]).filter((a:Row)=>a.status==='Existing strength').flatMap((a:Row)=>{
      const evidence=(a.evidence??[]).filter((e:Row)=>(b.pages??[]).some((p:Row)=>p.url===e.url&&clean(p.text).includes(clean(e.excerpt))));
      return evidence.length?[{key:a.key,description:a.problem,evidence,observedAt:b.observedAt}]:[];
    }));
    const passages=saved.flatMap(b=>(b.pages??[]).flatMap((p:Row)=>['services','locations','questions','expertise'].flatMap(key=>
      (p.signals?.[key]??[]).filter((s:string)=>s.length>=60&&clean(p.text).includes(clean(s))&&
        (key!=='services'||(analysis.services??[]).some((service:Row)=>overlaps(s,service.value))))
        .slice(0,2).map((s:string)=>({key,description:'Observed '+key+' content on the cited competitor site',evidence:[{url:p.url,excerpt:s}],observedAt:b.observedAt})))));
    const strengths=uniqueValues<Row>([...analyzedStrengths,...passages],s=>JSON.stringify([s.key,s.evidence])).filter(s=>s.evidence.some((e:Row)=>
      String(e.excerpt).length>=80&&!/\bsurrounding\s*$/i.test(e.excerpt)&&!/^(?:Related Services|Services All Services|Skip to content)/i.test(e.excerpt)));
    const compared=strengths.flatMap((s:Row)=>opportunities.filter(o=>{
      if(o.key!==s.key)return false;
      if(o.key==='locations')return true;
      const targetText=[o.problem,o.work,...(o.evidence??[]).map((e:Row)=>e.excerpt)].join(' ');
      const competitorText=s.evidence.map((e:Row)=>e.excerpt).join(' ');
      const targetServices=serviceCategories([{value:targetText}]);
      return targetServices.length?serviceCategories([{value:competitorText}]).some(label=>targetServices.includes(label)):
        (analysis.services??[]).some((c:Row)=>overlaps(targetText,c.value)&&overlaps(competitorText,c.value));
    }).map(o=>({
      key:o.key,problem:o.problem,targetEvidence:o.evidence,competitorEvidence:s.evidence,
      lesson:`Compare ${competitorName}'s documented ${s.key.replace(/-/g,' ')} with the affected page; implement: ${o.work}`,
      limitation:'This is an observed content difference, not a proven explanation of AI selection.'})));
    const comparisons:Row[]=[...new Set(compared.map(c=>c.problem))].map(problem=>{
      const matches=compared.filter(c=>c.problem===problem);
      return {...matches[0],competitorEvidence:uniqueValues(matches.flatMap(c=>c.competitorEvidence))};
    });
    comparisons.push(...independentComparisons(raw,saved,competitorName));
    comparisons.splice(0,comparisons.length,...comparisons.flatMap(c=>{const v=reconcileComparison(c,[...(raw.pages??[]),...Object.values(analysis).flatMap(v=>Array.isArray(v)?v:[])]);return v?[v]:[];}));
    return {name:competitorName,...counts(classified),questions:questions.filter(o=>recommended.some(r=>r.id===o.id)).map(o=>({id:o.id,query:o.query,service:o.service,intent:o.intent,location:o.location})),
      qualitativeEligible,identityVerified:saved.length>0,marketRelevant:measuredPeer||relevantSite,
      citedUrls,appearances,strengths,comparisons,researchStatus:saved.length?'Saved official-site evidence reused':'Cited pages need research',
      limitation:saved.length?'Only saved, grounded passages support advantages. Other services, expertise and external identity remain unverified.':'Response descriptions are unverified. No content or credibility advantage is established.'};
  }).filter(c=>c.appearances.length).sort((a,b)=>b.recommended-a.recommended||b.mentioned-a.mentioned);
  // Comparative research can discover work even when the original analysis
  // produced no opportunities. Missing sampled detail stays scoped to the sample.
  for(const c of competitors)for(const comparison of c.comparisons.filter(p=>p.feature)){
    if(opportunities.some(o=>o.comparativeFeature===comparison.feature))continue;
    opportunities.push({key:comparison.key,comparativeFeature:comparison.feature,semanticStatus:comparison.semanticStatus,existingClaims:comparison.existingClaims,missingDetails:comparison.missingDetails,problem:comparison.problem,
      evidence:comparison.targetEvidence,urls:comparison.targetEvidence.map((e:Row)=>e.url),page:comparison.targetEvidence[0].url,
      work:comparison.work,why:'Help customers understand the documented service scope and enquiry requirements before contacting the business.',
      status:'Improvement opportunity',confidence:'medium',priority:'Medium',difficulty:'Medium',required:['Owner confirmation of service details and customer value'],materials:[],
      competitorEvidence:[comparison],researchScope:comparison.scope,opportunityType:'Confirmed sampled content difference',strategyType:'Implementation opportunity',
      experimentalAeoStrategy:'Test whether clearer purchasing information changes observed AI visibility; no recommendation or ranking improvement is promised.'});
  }
  const rejectedRecommendations:Row[]=opportunities.flatMap(o=>{o.semanticRedundancy=opportunityRedundancy(o,raw);const reason=o.semanticRedundancy.redundant?'Proposed information is already semantically equivalent and accessible in the inspected target or its linked evidence; no new placement work established':recommendationRejection(o,raw);return reason?[{...o,rejectionReason:reason}]:[];});
  for(const rejected of rejectedRecommendations.filter(o=>/Masked or unavailable email/i.test(o.rejectionReason)))holistic.ownerQuestions.push({page:rejected.page,
    question:'Verify the actual inquiry destination',ask:`For ${rejected.page}, what recipient should the form use? Provide the actual form or mailto configuration, or authorize inspection of its current behavior. Masked display text cannot establish a conflicting address.`,
    unlocks:'A contact-route correction only if original configuration or independent testing establishes an actual mismatch.'});
  const rejected=new Set(rejectedRecommendations.map(o=>o.problem));
  opportunities.splice(0,opportunities.length,...consolidateRecommendations(opportunities.filter(o=>!rejected.has(o.problem))));
  const descriptions=obs.filter(o=>o.mentioned&&o.excerpt).map(o=>({responseId:o.id,excerpt:o.excerpt,
    supportedServices:(analysis.services??[]).filter((s:Row)=>overlaps(o.excerpt,s.value)).map((s:Row)=>s.value),
    status:'Partial comparison; unsupported descriptions require review',
    instruction:'Check the saved passage against the service evidence. A missing word match does not establish an inaccurate description.'}));
  for(const o of opportunities){
    // This describes the intervention's purpose, never upgrades its evidence or
    // turns an unverified observation into a demonstrated defect.
    o.optimizationCategory??=optimizationApproach(o);
    o.required=uniqueValues<string>([...(o.required??[]),o.offsitePreparation?'Public record and official factual sources':o.externalIntervention?'Authorized profile account access or publisher correction permission':'Website CMS or template access','Owner approval of factual changes']);
    // Match explicit service context or geographic context; never attach all competitors to every gap.
    const gapText=[o.problem,o.work,...(o.evidence??[]).map((e:Row)=>e.excerpt)].join(' ');
    const services=(analysis.services??[]).filter((s:Row)=>overlaps(gapText,s.value)||serviceCategories([s] as any).some(label=>serviceCategories([{value:gapText}]).includes(label)));
    const disputedExpansion=o.problem.match(/(?:also|additionally) names ([^;,.]+)/i)?.[1];
    const affected=obs.filter(r=>o.supportingResearch?.responseIds?.includes(r.id)|| (o.key==='locations'?(analysis.areas??[]).some((a:Row)=>sameArea(a.value,r.location||''))&&
      (!disputedExpansion||disputedExpansion.split(/\s+and\s+|,/).some((place:string)=>sameArea(place,r.location||'')))&&/coverage|service area|neighborhood|address|what should.*compare/i.test(r.query||''):
      services.some((s:Row)=>normalizeScope(s.value)===normalizeScope(r.service||'')||serviceCategories([s] as any).some(label=>normalizeScope(label)===normalizeScope(r.service||'')))||
      services.length>0&&/pricing|estimate|quote|scope|coverage|process|includ|schedul/i.test(gapText)&&/estimat|quot|what should.*compare|process|include|schedul/i.test(r.query||'')));
    o.relatedQuestions=affected.map(r=>({responseId:r.id,query:r.query,service:r.service,intent:r.intent,location:r.location,recommended:!!r.recommended,uncertain:!!r.reviewRequired,recommendationEligible:r.recommendationEligible!==false&&r.eligibility?.eligible!==false}));
    o.visibilityWeakness=counts(affected.filter(r=>r.recommendationEligible!==false&&!r.reviewRequired&&!r.recommended));
    o.evidenceStatus=o.details?.some((d:Row)=>d.analysis?.validationStatus)?'Plausible hypothesis with partially verified support':o.status==='Confirmed issue'?'Verified technical deficiency':o.comparativeFeature?'Verified sampled content difference; owner feasibility unconfirmed':o.competitiveFinding?'Supported competitive opportunity; execution stage and permissions apply':'Supported content improvement';
    o.strategyType??='Implementation opportunity';
    o.experimentalAeoStrategy??='Hypothesis: the implementation may change AI visibility; evaluate with repeated matched samples, without ranking promises.';
    o.causalStatus='Hypothesis: changing this finding may help; the saved sample cannot establish causation.';
    o.competitorEvidence=competitors.flatMap(c=>c.comparisons.filter((p:Row)=>p.problem===o.problem).map((p:Row)=>({name:c.name,...p})));
    const cosmetic=cosmeticIntervention(o)&&!verifiedCustomerImpact(o);
    const materialConflict=/conflict|inconsisten|different|mislead|wrong|mismatch/i.test(o.problem)&&/phone|telephone|contact|email|entit|business name|coverage|service.area|territor|licen[cs]|insurance|credential/i.test(gapText);
    const inquiryBlocker=!cosmetic&&/(?:cannot|broken|fail|inaccessible|missing).{0,45}(?:book|form|contact|request|index|crawl)|(?:blocked|disallow).{0,35}(?:crawl|index)/i.test(gapText);
    const marketLocations=uniqueValues<string>([...obs.map(r=>r.location),raw.verification?.requestedLocation].filter(Boolean));
    const locationPages=(o.urls??[]).map((url:string)=>(raw.pages??[]).find((p:Row)=>sourceKey(p.url)===sourceKey(url))).filter(Boolean);
    const scopedPages=locationPages.filter((p:Row)=>/\/(?:locations?|service-areas?|areas-we-serve)\//i.test(new URL(p.url).pathname));
    const localFinding=o.key!=='locations'||!marketLocations.length||!scopedPages.length||scopedPages.every((p:Row)=>marketLocations.some(location=>placeMention(location,p.title||'')||placeMention(location,new URL(p.url).pathname.replace(/[-/]/g,' '))));
    const renderBarrier=o.key==='visual-rendering'&&o.status==='Confirmed issue';
    const businessRelevant=localFinding&&!cosmetic&&(!!o.competitiveFinding||o.externalIntervention===true||o.offsitePreparation===true||verifiedCustomerImpact(o)||renderBarrier||materialConflict||inquiryBlocker||['services','locations','questions','expertise','clarity','accessibility'].includes(o.key)&&
      /\b(?:scope|estimate|quote|pric\w*|cost|coverage|boundar\w*|includ\w*|exclu\w*|process|schedul\w*|customer|contact|inquiry|book\w*|access|experience|expertise|warrant\w*|guarantee\w*|licen[cs]\w*|insurance|safety)\b/i.test(gapText));
    const missedQuestion=businessRelevant&&affected.some(r=>r.recommendationEligible!==false&&!r.reviewRequired&&!r.recommended);
    o.commercialRelevance??=missedQuestion?'Related customer questions show a recommendation weakness':
      businessRelevant?'Business-relevant intervention; visibility connection unmeasured':'Maintenance; commercial AEO value unestablished';
    o.measurement={baselineResponseIds:affected.map(r=>r.id),completion:`${o.offsitePreparation?'Prepare and independently verify the source packet for':o.planningOnly?'Record the unresolved dependencies for':'Publish and inspect'} ${o.affectedUrls?.join(', ')||o.page}; verify: ${o.work}`,
      outcome:affected.length?'Repeat these exact questions with matching provider, model, channel and configuration after publication. Compare recommendation, mention and citation counts with their denominators.':'Establish a relevant approved question baseline before claiming a visibility outcome.',
      limitation:'Use repeated samples. Sampling variation, model updates and search/source changes can explain differences; no increase is guaranteed.'};
    o.marketScope=localFinding?'Researched market or shared business issue':'Location-specific evidence outside the researched market; retained for diagnostics';
    o.businessPriority=!localFinding||cosmetic?3:materialConflict?0:renderBarrier?1:missedQuestion?1:businessRelevant?2:3;
    const implementation=[o.problem,o.work].join(' ');
    o.implementationImpact=cosmetic?4:materialConflict?0:renderBarrier?1:
      o.status==='Confirmed issue'&&['accessibility','internal-linking','structured-data'].includes(o.key)?1:
      /(?:cannot|broken|fail|inaccessible|missing).{0,45}(?:book|form|contact|request|index|crawl)|(?:repair|implement|connect|test).{0,45}(?:form|booking|conversion|crawl|index)/i.test(implementation)?1:
      /(?:dedicated|consolidat|architect|navigation|internal link|service.area boundary|service scope)/i.test(implementation)&&!o.comparativeFeature?2:3;
    o.impactRationale=o.implementationImpact===0?'Resolve a material business identity or contact conflict':o.implementationImpact===1?'Restore discovery or the customer inquiry path':o.implementationImpact===2?'Make supported service and coverage information accessible through the site structure':o.implementationImpact===4?'Routine website maintenance; customer impact is unestablished':'Improve a specific customer decision detail; consolidate overlapping edits';
  }
  for(const o of opportunities){o.prioritization=interventionPriority(o);o.priority=o.prioritization.order[1]===0?'High':o.prioritization.valueAssessment.substantive?'High':'Low';}
  opportunities.sort(compareInterventions);
  const plausibleHypotheses=opportunities.filter(o=>o.evidenceStatus.startsWith('Plausible'));
  const meaningful=opportunities.filter(o=>!maintenanceOnly(o)&&!plausibleHypotheses.includes(o)),weakness=obs.filter(o=>o.recommendationEligible!==false&&!o.reviewRequired&&!o.recommended);
  const verified=!!(raw.verification?.commercialEligible??analysis.eligible);
  const incomplete=!raw.pages?.length||!analysis.assessments?.length||analysis.assessments.some((a:Row)=>a.status==='Insufficient evidence')||analysis.evidenceValidation?.some((e:Row)=>e.status==='rejected');
  const qualification=commercialQualification(meaningful,verified);
  const {suitable}=qualification;
  const criticalFindings:Row[]=opportunities.filter(o=>o.businessPriority===0||o.status==='Confirmed issue'&&o.implementationImpact===1).map(o=>({...o,executionDisposition:o.planningOnly??qualification.workload.deferred.find((d:Row)=>d.id===o.id&&d.problem===o.problem)?.reason??'Conditional on actual access and exact approval'}));
  const decision=suitable?'Ready to pitch':!verified||incomplete||meaningful.length||weakness.length||!counts(obs).denominator?'Research further':opportunities.length?'Low priority':'Monitoring candidate';
  // A one-time correction and repeated names in one sample do not justify a subscription.
  const monitoringReasons=obs.flatMap((o:Row)=>{
    if(o.recommendationEligible===false||o.reviewRequired||!o.observedAt||!o.provider||!o.model||!o.configuration||!o.channel)return [];
    const earlier=obs.find((p:Row)=>p.id!==o.id&&p.query===o.query&&p.provider===o.provider&&p.model===o.model&&p.configuration===o.configuration&&p.channel===o.channel&&p.observedAt&&p.observedAt.slice(0,10)<o.observedAt.slice(0,10)&&!p.reviewRequired&&p.recommended!==o.recommended);
    return earlier?[{problem:o.query,reason:'Comparable dated samples changed recommendation outcome; monitor whether the change persists before proposing new implementation work.',responseIds:[earlier.id,o.id]}]:[];
  });
  const recurring=verified&&counts(obs).denominator>=3&&monitoringReasons.length>0;
  const pilotEligible=verified&&counts(obs).denominator>=3&&(meaningful.length>0||weakness.length>0||competitors.some(c=>c.recommended>0));
  const monitoringPilot={status:pilotEligible?'Optional monitoring pilot for review':'Establish qualification and a usable baseline first',
    justification:pilotEligible?`A ${counts(obs).denominator}-response classifiable selection baseline supports testing whether current outcomes persist${meaningful.length?' after the scoped implementation':''}. Historical changes are not required; buyer relevance and value require owner confirmation.`:'Confirm service eligibility and relevant baseline questions before proposing paid monitoring.',
    duration:'Three monthly measurement rounds; renew only after an explicit value review',
    budget:'Separately authorize each research operation; agree service price and scope with the owner.',
    deliverables:['Freeze baseline questions, provider, model, channel and configuration; disclose any non-comparable changes','Repeat the baseline monthly, retaining raw responses, citations, counts, denominators and uncertainty','Review material competitor/source changes and completed implementation; reuse unchanged evidence','At the final review, continue only if useful decisions or new supported implementation work justify the cost; otherwise reduce cadence or stop'],
    successCriteria:'Deliver comparable evidence and useful decisions within the agreed budget. Improved rankings are not a success condition.',
    limitation:'Optional measurement service; no ranking or recommendation improvement is guaranteed.'};
  const prospectAssessment={decision,
    evidenceCompleteness:{status:incomplete?'Incomplete research':'Saved assessment complete',rejected:analysis.evidenceValidation?.filter((e:Row)=>e.status==='rejected').length??0,limitation:'Completeness applies only to sampled pages and questions.'},
    competitiveDisadvantages:{verified:competitors.flatMap(c=>c.comparisons),status:competitors.some(c=>c.comparisons.length)?'Verified sampled differences':'No comparative gap verified; this does not establish competitive parity'},
    commercialRelevance:{supported:meaningful.length,status:meaningful.length?'Customer-facing scope identified; confirm buyer value':'Unestablished; evidence does not demonstrate absence of meaningful opportunities'},
    opportunityState:meaningful.length?'Supported implementation opportunities':incomplete||weakness.length?'Incomplete research': 'No supported opportunity in completed sample',
    visibilityWeakness:{...counts(obs),missedRecommendations:weakness.length,explanation:obs.length?`${weakness.length} classifiable provider-selection responses did not recommend the business; ${counts(obs).uncertain} remain uncertain. ${counts(obs).informational} informational responses measure visibility separately.`:'Visibility has not been measured.'},
    opportunityQuality:{supported:meaningful.length,plausibleHypotheses:plausibleHypotheses.length,maintenanceOnly:opportunities.filter(o=>o.businessPriority===3).length,explanation:'Low visibility alone does not create an implementation opportunity.'},
    feasibility:{difficulty:meaningful.some(o=>o.difficulty==='High')?'Owner and technical review required':'Scope and access confirmation required',required:uniqueValues<string>(meaningful.flatMap(o=>o.required||[]))},
    ongoingPotential:recurring?'A recurring monitoring proposal is supported by changed outcomes across dated, matching questions and configurations; optimization requires separate new implementation evidence':pilotEligible?'An optional bounded monitoring pilot can test persistence and implementation outcomes; ongoing optimization needs new grounded work and a value review':'Establish buyer relevance and a usable baseline before proposing monitoring',
    confidence:!obs.length||!meaningful.length?'Insufficient':counts(obs).denominator<10||meaningful.some(o=>o.confidence!=='high')?'Provisional':'Moderate',
    explanation:suitable?`${name||'This business'} has ${meaningful.length} supported implementation ${meaningful.length===1?'opportunity':'opportunities'}, led by ${meaningful[0].problem}. ${meaningful[0].commercialRelevance}. Confirm buyer value, access and willingness to invest before outreach.`:
      meaningful.length?`${name||'This business'} has a possible page improvement: ${meaningful[0].problem}. Confirm scope, customer value and feasibility before outreach.`:weakness.length?'Poor recommendation frequency warrants further investigation; it does not establish a website defect or disqualify the business.':incomplete?'Research remains incomplete. Insufficient evidence does not show that meaningful opportunities are absent.':'No supported implementation opportunity was found in the completed sample. Monitor relevant questions and revisit when evidence changes.'};
  const workload=consolidatedWorkload(meaningful);
  const projects:Row[]=[];
  for(const o of meaningful.filter(o=>inScope(workload,o))){
    const pages=o.affectedUrls?.length?o.affectedUrls:o.urls??[];
    const group=projects.find(p=>p.pages.some((url:string)=>pages.includes(url)));
    const deliverable={order:projects.length+1,key:o.key,problem:o.problem,work:o.work,pages,required:o.required,difficulty:o.difficulty,materials:o.materials,
      phase2OpportunityId:o.phase2OpportunityId,phase2Revision:o.phase2Revision,
      opportunityRefs:o.phase2OpportunityId?[{id:o.phase2OpportunityId,revision:o.phase2Revision}]:[],independentAcceptance:o.independentAcceptance??[],
      implementationSteps:[{work:o.work,evidence:o.evidence,impact:o.impactRationale}],completion:o.measurement.completion,validation:['Inspect published pages and rendered content against the cited passages','Confirm scope, service boundaries, prices and exclusions with the owner','Record publication URLs and dates; repeat only matching baseline questions'],relatedQuestions:o.relatedQuestions};
    if(group){group.opportunityRefs=uniqueValues([...(group.opportunityRefs??[]),...deliverable.opportunityRefs]);group.independentAcceptance=uniqueValues([...(group.independentAcceptance??[]),...deliverable.independentAcceptance]);group.implementationSteps=uniqueValues([...group.implementationSteps,{work:o.work,evidence:o.evidence,impact:o.impactRationale}],(v:Row)=>clean(v.work));group.work=group.implementationSteps.map((v:Row)=>v.work).join(' ');group.problem=uniqueValues([group.problem,o.problem]).join('; ');group.pages=uniqueValues([...group.pages,...pages]);group.required=uniqueValues([...group.required,...o.required]);group.materials=uniqueValues([...(group.materials??[]),...(o.materials??[])]);group.relatedQuestions=uniqueValues([...group.relatedQuestions,...o.relatedQuestions]);group.completion+=' '+o.measurement.completion;}
    else projects.push(deliverable);
  }
  const initialProject={status:suitable?'Proposed scope for review':'Provisional; qualification required',
    required:[workload.ownerConfirmationRequest],
    oneDayScope:workload,
    deliverables:consolidateProjects(projects),prioritization:'Supported material identity, discovery and inquiry blockers take precedence. Compare remaining interventions across all destinations by cited evidence, specific purchasing relevance, plausible mechanism and feasibility. Permissions and one-day capacity remain separate admission gates.',
    completion:'Owner approves factual content; each scoped change is published and inspected; record URLs, publication dates and completed work. Visibility improvement is not a completion condition.'};
  const monthlyStrategy={status:recurring?'Monitoring and evidence-led optimization proposal for review':'Do not propose a subscription yet',
    justification:recurring?'Matched dated outcomes changed. Review the cited changes and customer value; authorize optimization only for specific new grounded implementation work.':'Ongoing optimization requires new grounded work, owner-confirmed value and a renewal review; use the optional pilot to collect decision evidence.',independentReasons:monitoringReasons,
    entryCriteria:'New source or customer evidence supports a specific intervention, owner confirms value and access, and separately authorized research can evaluate the result. Visibility changes alone do not establish a defect.',
    cadence:'Monthly, subject to a separately authorized research budget',
    baseline:{campaignId:visibility.campaignId??0,responseIds:obs.map(o=>o.id),dates:uniqueValues(obs.map(o=>o.observedAt).filter(Boolean))},
    activities:obs.length?[
      {work:'Repeat baseline customer questions',output:'Dated recommendations, mentions, citations, raw responses and configuration; compare only matching samples.'},
      {work:`Review competitor and citation changes for ${competitors.slice(0,3).map(c=>c.name).join(', ')||'the measured market'}`,output:'Evidence of changed cited pages, business claims and sources; reuse unchanged research.'},
      {work:'Review new customer-intent questions with the owner',output:'Record buyer relevance; start separate baselines for new questions.'},
      {work:'Refine content only when new evidence supports work',output:'Specific page changes, approved facts, publication dates and completion records.'},
      {work:'Report completed work and observed changes',output:'Matched baseline counts and denominators, uncertainty, source/model changes and next decisions. If no actionable work emerges, reduce cadence or end the service.'}
    ]:[],limitation:'One-time corrections belong in the initial project. Monitoring does not guarantee continued optimization work or increased visibility.'};
  return {criticalFindings,valueReview:qualification.valueReview,holisticStrategy:{...holistic,diagnosis:{...holistic.diagnosis,supportedChallenges:meaningful.map(o=>({category:o.optimizationCategory??(o.status==='Confirmed issue'?'corrective':'competitive'),observation:o.problem,interpretation:o.why,evidence:o.evidence,causalStatus:o.causalStatus})),competitivePosition:dimensions,externalSourceReviews},strategy:coordinatedStrategy(name||raw.url,meaningful,projects,workload,holistic,monitoringPilot)},rejectedRecommendations,questions,dimensions,sources,externalSourceReviews,competitors,descriptions,prospectAssessment,initialProject,monitoringPilot,monthlyStrategy,serviceStages:[{stage:'Initial optimization project',...initialProject},{stage:'Optional recurring monitoring pilot',...monitoringPilot},{stage:'Ongoing evidence-led optimization',...monthlyStrategy}],plausibleHypotheses,
    confirmedImplementationOpportunities:meaningful,investigationPriorities:plausibleHypotheses.filter(o=>o.businessPriority===0).map(o=>({...o,nextStep:'Resolve the cited conflict and rejected evidence before including factual changes in a proposal.'})),
    experimentalAeoStrategies:meaningful.map(o=>({key:o.key,problem:o.problem,hypothesis:o.experimentalAeoStrategy,intervention:o.work,measurement:o.measurement,status:'Unproven visibility effect; assess independently of implementation completion'})),
    evidenceGaps:uniqueValues<string>([...(!obs.length?['No eligible AI response baseline.']:[]),...(!competitors.some(c=>c.strengths.length)?['No grounded competitor advantage established; cited pages need research.']:[]),
      'External listing accuracy is unverified unless corroborated by saved source evidence.','Description accuracy requires passage review; lexical matches alone cannot confirm it.','Commercial value and access require owner confirmation.'])};
}
