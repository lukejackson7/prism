import type {Assessment} from './commercialReport.js';
import {supportedComparison,validatedComparison} from './serviceSemantics.js';
import {inScope,maintenanceOnly,consolidatedWorkload,recommendationRejection} from './recommendationQuality.js';

// Saved assessments remain immutable. Revalidate derived commercial claims when
// reading them, so a historical keyword match cannot become current paid scope.
export function validatedAssessment(a:Assessment):Assessment{
 const p=a.optimizationPlan;if(!p)return a;
 const competitors=(p.competitors??[]).map(c=>({...c,comparisons:(c.comparisons??[]).filter(supportedComparison).map(validatedComparison)}));
 const eligible=(o:Record<string,any>)=>!o.comparativeFeature||
   competitors.some(c=>c.comparisons.some((v:Record<string,any>)=>v.feature===o.comparativeFeature&&v.problem===o.problem))&&
   !recommendationRejection(o,{industry:a.industry,analysis:{services:(a.services??[]).map(value=>({value}))}});
 const opportunities=(p.opportunities??[]).filter(eligible);

 const businessOpportunities=(p.businessOpportunities??opportunities).filter(o=>eligible(o)&&(!p.initialProject||(!maintenanceOnly(o)&&
   !/hypothes|partially verified/i.test(o.evidenceStatus??'')&&
   (!o.status||['Confirmed issue','Improvement opportunity'].includes(o.status))&&
   !recommendationRejection(o,{industry:a.industry,analysis:{services:(a.services??[]).map(value=>({value}))}}))));
 const removed=opportunities.length!==(p.opportunities??[]).length||businessOpportunities.length!==(p.businessOpportunities??opportunities).length||
   competitors.some((c,i)=>c.comparisons.length!==(p.competitors?.[i].comparisons??[]).length);
 const oneDayScope=consolidatedWorkload(businessOpportunities);
 const recommendedPlan=oneDayScope.recommended.map(o=>o.work).join('\n')||'No supported implementation scope is established. Agree specific evidence-supported work before implementation.';
 const initialProject=p.initialProject?{...p.initialProject,oneDayScope,required:[oneDayScope.ownerConfirmationRequest],
   deliverables:businessOpportunities.filter(o=>inScope(oneDayScope,o)).map((o,i)=>({...o,order:i+1,pages:o.affectedUrls??o.urls??[],required:o.required??[],validation:o.implementationPlan?.validation??[],completion:o.measurement?.completion??o.work}))}:undefined;
 return {...a,...(initialProject?{plan:recommendedPlan}:removed?{plan:businessOpportunities.map(o=>o.work).join('\n')||recommendedPlan}:{ }),optimizationPlan:{...p,competitors,opportunities,businessOpportunities,initialProject,
   ...{priorities:businessOpportunities.filter(o=>inScope(oneDayScope,o)).slice(0,3),confirmedImplementationOpportunities:businessOpportunities},
   ...(p.prospectAssessment?{prospectAssessment:{...p.prospectAssessment,...(!oneDayScope.eligible&&p.prospectAssessment.decision==='Ready to pitch'?{decision:'Research further'}:{}),competitiveDisadvantages:{verified:competitors.flatMap(c=>c.comparisons),status:'Revalidated saved comparative evidence'}}}:{}),
 }};
}
