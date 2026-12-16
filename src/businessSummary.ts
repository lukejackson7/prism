type Row=Record<string,any>;
export function verificationReasonText(reason:string){return ({
  identity_missing:'Business identity not established',identity_ambiguous:'Business identity uncertain',identity_evidence_rejected:'Identity claim lacks source support',
  service_missing:'Services not established',service_evidence_rejected:'Service claim lacks source support',service_confidence_insufficient:'Service evidence needs confirmation',industry_relevance_unresolved:'Relevant service scope unclear',
  geographic_evidence_missing:'Explicit service coverage not found',geographic_confidence_insufficient:'Service coverage needs confirmation',geographic_match_failed:'Observed coverage does not establish the requested market',
  material_identity_conflict:'Conflicting business identities',material_scope_conflict:'Conflicting service or coverage evidence',incomplete_analysis:'Website assessment incomplete',targeted_verification_no_new_evidence:'Targeted verification found no new supporting evidence'
} as Record<string,string>)[reason]||'Verification needs review';}
export function verificationLabel(r:Row){
  if(r.auditStatus==='failed')return 'Website inaccessible';
  const v=r.verification;
  if(!r.analysis||v?.reasons?.includes('incomplete_analysis')&&!v?.commercialEligible)return 'Assessment incomplete';
  if(v?.identity!=='verified'||v?.officialWebsite!=='supported')return 'Business identity unclear';
  if(v?.serviceRelevance!=='supported')return 'Relevant services unclear';
  if(v?.geographicRelevance!=='verified')return 'Service coverage unclear';
  return 'Business scope needs review';
}
export function visibilitySummary(r:Row){
  const v=r.visibility,n=v.recommendations??0,d=v.recommendationDenominator??Math.max(0,v.count-(v.reviewCount??0));
  if(!v.count)return {label:'Not measured',detail:!r.confirmed?verificationLabel(r):r.measurement?.explanation||'No completed searches match the verified services and location.'};
  if(!d)return {label:'Recommendation uncertain',detail:`All ${v.count} completed searches need classification review.`};
  return {label:n?`Recommended ${n} of ${d}`:`Not recommended in ${d} searches`,detail:[v.reviewCount?`${v.reviewCount} ${v.reviewCount===1?'classification':'classifications'} uncertain`:null,r.measurement?.failed?`${r.measurement.failed} searches unsuccessful`:null,r.measurement?.planned>r.measurement?.completed?`${r.measurement.completed} of ${r.measurement.planned} searches completed`:null].filter(Boolean).join(' / ')};
}
export function businessSummary(r:Row){
  const plan=r.optimizationPlan,opportunities:Row[]=plan.businessOpportunities??plan.opportunities,lead=opportunities[0];
  const v=r.visibility,peers=v.competitors??[],leader=[...peers].filter((p:Row)=>p.comparableRecommendations!==false).sort((a:Row,b:Row)=>b.recommendations-a.recommendations)[0];
  return {discovered:r.analysis?.identity?`${r.analysis.identity.value}. ${r.services.length?`Supported services: ${r.services.join(', ')}.`:'Relevant services need more evidence.'} ${r.verification?.commercialEligible?'Service coverage is supported for '+r.location+'.':verificationLabel(r)+'.'}`:'The website assessment has not established the business identity and scope yet.',
    improvement:v.count?`${visibilitySummary(r).label}. ${leader?`${leader.name} received ${leader.recommendations} recommendations across ${leader.recommendationDenominator} comparable classifiable answers. `:''}${lead?`${opportunities.length} supported customer-facing improvements need review.`:'The saved evidence does not establish a customer-facing content project.'}`:r.error||`${verificationLabel(r)}. Visibility comparisons are unavailable.`,
    offer:plan.prospectAssessment?.explanation||'A commercial assessment is unavailable for this saved result.'};
}
