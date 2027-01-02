import type {Assessment} from './commercialReport.js';
import {reconcileComparison} from './serviceSemantics.js';
import {businessFactDependency,inScope,commercialQualification,maintenanceOnly,consolidatedWorkload,recommendationRejection,consolidateProjects,consolidateRecommendations} from './recommendationQuality.js';
import {evidenceAdmission} from './evidenceAdmission.js';
import {proactiveSupport} from './holisticStrategy.js';
import {sourcePreparation,optimizationApproach} from './competitiveOptimization.js';

// Saved assessments remain immutable. Revalidate derived commercial claims when
// reading them, so a historical keyword match cannot become current paid scope.
export function validatedAssessment(a:Assessment,targetEvidence:Record<string,any>[] = [],configuration:{contentDevelopment?:boolean}={}):Assessment{
 const findings=(a.findings??[]).map(f=>evidenceAdmission({...f,problem:f.detail,evidence:(f.excerpts??[]).map(excerpt=>({excerpt}))})?{...f,status:'Needs review',detail:'Historical claim withheld from current qualification: original evidence and customer impact require review.',recommendation:'Review original saved evidence before proposing work.',details:[],excerpts:[]}:f);
 const p=a.optimizationPlan;if(!p)return {...a,findings,...(findings.some((f,i)=>f!==a.findings[i])?{plan:'Historical claims require original-evidence review before implementation.',summary:'Corrected historical projection; withheld claims do not establish paid scope.'}:{})};
 // Older plans stored their supporting passages only in report findings.
 // Recover matching saved evidence; never invent a passage to fill that gap.
 const withEvidence=(o:Record<string,any>)=>{
   o={...o,optimizationCategory:optimizationApproach(o)};
   if(o.competitiveFinding)o={...o,confidence:o.competitiveFinding.factualConfidence??'medium'};
   if(businessFactDependency(o))o={...o,planningOnly:businessFactDependency(o)};
   if(o.competitiveFinding&&sourcePreparation(o.competitiveFinding))o={...o,contentDevelopmentRequired:false,planningOnly:/^Content Development/.test(o.planningOnly??'')?undefined:o.planningOnly};
   // Lower-bound duration claims can coexist with a fixed start year. They do
   // not justify a paid factual correction merely because their wording differs.
   const passages=(o.evidence??[]).map((e:Record<string,any>)=>String(e.excerpt??'')).join(' ');
   const starts=[...passages.matchAll(/\bsince\s+((?:19|20)\d{2})\b/gi)].map(m=>Number(m[1]));
   const lowerBounds=[...passages.matchAll(/\b(\d+)\+\s*years?\b/gi)].map(m=>Number(m[1]));
   const year=new Date(a.date).getUTCFullYear();
   if(o.key==='identity-consistency'&&/experience.duration|experience.*(?:vary|inconsisten|conflict)/i.test(o.problem??'')&&starts.length&&new Set(starts).size===1&&lowerBounds.length&&lowerBounds.every(n=>n<=year-starts[0])){
     o={...o,problem:'Compatible experience-duration statements do not establish a factual conflict. Any additional credential or rating formulation requires original issuer and project-scope verification.',
       work:'Retain compatible experience statements. Review any credential or rating wording against original issuer and eligible project records; document exact differences before proposing a public change. No factual correction is established by different formulations alone.',
       planningOnly:'Owner-dependent: original issuer evidence and a specific factual discrepancy are required before correction scope is agreed.'};
   }
   if(o.evidence?.length)return o;
   const f=(a.findings??[]).find(f=>f.key===o.key&&(o.problem===f.detail||o.problem===f.label+': '+f.detail));
   return f?{...o,evidence:(f.excerpts??[]).map((excerpt,i)=>({url:f.urls[i]??f.urls[0],excerpt})),urls:o.urls??f.urls}:o;
 };
 const official=(url:unknown)=>{try{const host=new URL(String(url)).hostname.replace(/^www\./,'');const target=new URL(a.website).hostname.replace(/^www\./,'');return host===target||host.endsWith('.'+target);}catch{return false;}};
 targetEvidence=[...targetEvidence,...(a.findings??[]).flatMap(f=>(f.excerpts??[]).map((excerpt,i)=>({url:f.urls?.[i]??f.urls?.[0],excerpt})))].filter(e=>official(e.url));
 const competitors=(p.competitors??[]).map(c=>({...c,comparisons:(c.comparisons??[]).flatMap((v:Record<string,any>)=>{const reconciled=reconcileComparison(v,targetEvidence);return reconciled&&!evidenceAdmission(reconciled)?[reconciled]:[];})}));
 const eligible=(o:Record<string,any>)=>proactiveSupport(o,targetEvidence.some(e=>typeof e.text==='string')?targetEvidence:p.holisticStrategy?.sourcePages??[])&&(!o.phase2OpportunityId||p.competitiveIntelligence?.opportunities.some(c=>c.id===o.phase2OpportunityId&&c.revision===o.phase2Revision&&c.state==='qualified'&&c.lane==='executable_initial'))&&(!o.comparativeFeature||
   competitors.some(c=>c.comparisons.some((v:Record<string,any>)=>v.feature===o.comparativeFeature&&(v.problem===o.problem||v.missingDetails?.length&&o.missingDetails?.every((d:string)=>v.missingDetails.includes(d))))))&&
   !recommendationRejection(o,{industry:a.industry,pages:targetEvidence.some(e=>typeof e.text==='string')?targetEvidence.filter(e=>typeof e.text==='string'):undefined,ecosystemResearch:a.optimizationPlan?.holisticStrategy?.ecosystemResearch,analysis:{services:(a.services??[]).map(value=>({value}))}});
 const opportunities=(p.opportunities??[]).map(withEvidence).filter(eligible);

 const businessOpportunities=consolidateRecommendations((p.businessOpportunities??opportunities).map(withEvidence).filter(o=>eligible(o)&&!maintenanceOnly(o)&&
   !/hypothes|partially verified/i.test(o.evidenceStatus??'')&&
   (!o.status||['Confirmed issue','Improvement opportunity'].includes(o.status))&&
   !recommendationRejection(o,{industry:a.industry,ecosystemResearch:a.optimizationPlan?.holisticStrategy?.ecosystemResearch,analysis:{services:(a.services??[]).map(value=>({value}))}})),true);
 const removed=opportunities.length!==(p.opportunities??[]).length||businessOpportunities.length!==(p.businessOpportunities??opportunities).length||
   competitors.some((c,i)=>c.comparisons.length!==(p.competitors?.[i].comparisons??[]).length);
 const qualification=commercialQualification(businessOpportunities,a.verification?.commercialEligible===true,configuration);
 const oneDayScope=qualification.workload;
 const recommendedPlan=oneDayScope.recommended.map(o=>o.work).join('\n')||'No supported implementation scope is established. Agree specific evidence-supported work before implementation.';
 const initialProject=p.initialProject?{...p.initialProject,status:oneDayScope.eligible?'Specific proposed scope; access and factual approval required':'No supported executable scope',oneDayScope,required:[oneDayScope.ownerConfirmationRequest],
   deliverables:consolidateProjects(businessOpportunities.filter(o=>inScope(oneDayScope,o)).map((o,i)=>({...o,order:i+1,pages:o.affectedUrls??o.urls??[],required:o.required??[],validation:o.implementationPlan?.validation??[],completion:o.measurement?.completion??o.work})))}:undefined;
 const rejected=[...new Map([...(p.opportunities??[]),...(p.businessOpportunities??[])].map(withEvidence).filter(o=>!eligible(o)).map(o=>[JSON.stringify([o.key,o.problem,o.work]),o])).values()];
 const requalified=removed||!qualification.suitable||p.prospectAssessment?.decision!=='Ready to pitch';
 const discoveryDiagnosis=p.discoveryDiagnosis?{...p.discoveryDiagnosis,websiteEvidence:p.discoveryDiagnosis.websiteEvidence.filter(f=>!evidenceAdmission({...f,problem:f.observation}))}:undefined;
 return {...a,findings,...(requalified?{summary:`${a.business}: corrected evidence projection identifies ${oneDayScope.recommended.length} executable priorities. Rejected historical claims remain diagnostic; visibility outcomes are unproven.`}:{}),...(initialProject?{plan:recommendedPlan}:removed?{plan:businessOpportunities.map(o=>o.work).join('\n')||recommendedPlan}:{ }),optimizationPlan:{...p,valueReview:qualification.valueReview,criticalFindings:businessOpportunities.filter(o=>o.businessPriority===0||o.status==='Confirmed issue'&&o.implementationImpact===1).map(o=>({...o,executionDisposition:o.planningOnly??oneDayScope.deferred.find(d=>d.id===o.id&&d.problem===o.problem)?.reason??'Conditional execution approval required'})),competitors,opportunities,businessOpportunities,initialProject,discoveryDiagnosis,
   ...(p.holisticStrategy?{holisticStrategy:{...p.holisticStrategy,strategy:{...p.holisticStrategy.strategy,initialScope:oneDayScope.recommended,deferred:oneDayScope.deferred}}}:{}),
   rejectedRecommendations:[...new Map([...(p.rejectedRecommendations??[]),...rejected.map(o=>({...o,rejectionReason:recommendationRejection(o,{industry:a.industry,pages:targetEvidence.filter(e=>typeof e.text==='string'),ecosystemResearch:p.holisticStrategy?.ecosystemResearch})||'Comparative evidence no longer supports this claim'}))].map((o:Record<string,any>)=>[JSON.stringify([o.key,o.problem,o.work]),o])).values()],
   ...{priorities:businessOpportunities.filter(o=>inScope(oneDayScope,o)).slice(0,3),confirmedImplementationOpportunities:businessOpportunities},
   ...(p.prospectAssessment?{prospectAssessment:{...p.prospectAssessment,...(requalified?{decision:qualification.suitable?'Ready to pitch':'Research further',explanation:qualification.suitable?'Verified business with an executable high-confidence customer opportunity; confirm buyer value, access and factual approval.':'Confirm a verified business and a material high-confidence executable customer opportunity against original evidence before pitching.',commercialRelevance:{supported:businessOpportunities.length,status:'Revalidated current scope; buyer value requires confirmation'},opportunityQuality:{supported:businessOpportunities.length},opportunityState:businessOpportunities.length?'Scope requires review':'No supported executable opportunity'}:{}),competitiveDisadvantages:{verified:competitors.flatMap(c=>c.comparisons),status:'Revalidated saved comparative evidence'}}}:{}),
 }};
}
