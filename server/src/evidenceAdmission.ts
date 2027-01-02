import {validatedResearchInterventions} from './semanticResearch.js';
import {cachedTextTransform} from './textCache.js';
import {canonicalPageKey} from './retrievalEvidence.js';
import {externalOpportunitySupported} from './ecosystemClaims.js';
import {sourcePreparation,competitiveFindingRejection} from './competitiveOptimization.js';
import {interventionClaimRejection} from './interventionClaims.js';
// Validate derived claims against original saved evidence; never mutate source rows.
type Row=Record<string,any>;
const normalizeText=cachedTextTransform((text:string)=>text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim());
const normalize=(v:unknown)=>normalizeText(String(v??''));
const pageKey=canonicalPageKey;
// Explicit attributes describe a checkable claim, independently of its sales wording.
// Paths address original saved fields, never a bounded prompt projection.
export function originalClaimValidation(claim:Row,pages:Row[]=[]):string{
 const page=pages.find(p=>pageKey(p.url)===pageKey(claim.url));
 if(page?.evidenceProjection)return 'Projected evidence cannot establish original saved claim values';
 if(!page||!Array.isArray(claim.path)||!claim.path.length||!['structuredData','text','title','description','phones','contactEmails'].includes(claim.path[0]))return 'Original saved claim location is unavailable';
 let value:any=page;
 for(const part of claim.path){
  if(!['string','number'].includes(typeof part)||['__proto__','constructor','prototype'].includes(String(part))||value==null||!Object.hasOwn(value,part))return 'Original saved claim path is unavailable';
  value=value[part];
 }
 const observed=claim.kind==='count'?Array.isArray(value)?value.length:undefined:value;
 if(!['count','value'].includes(claim.kind)||JSON.stringify(observed)!==JSON.stringify(claim.observed))return 'Claim does not match original saved evidence';
 if(claim.expected===undefined||JSON.stringify(observed)===JSON.stringify(claim.expected))return 'Original evidence does not establish the proposed discrepancy';
 if(claim.expectedApproved!==true||!claim.expectedEvidence?.url||!claim.expectedEvidence?.excerpt)return 'Expected business fact requires separate supporting evidence and factual approval';
 const support=pages.find(p=>pageKey(p.url)===pageKey(claim.expectedEvidence.url));
 if(!support||!normalize(support.text).includes(normalize(claim.expectedEvidence.excerpt))||!normalize(claim.expectedEvidence.excerpt).includes(normalize(claim.expected)))return 'Expected fact is not supported by the original saved passage';
 return '';
}
export function evidenceAdmission(o:Row,context:Row={}){
 // Apply the same prose boundary to ordinary assessment interventions. Keep
 // observed competitor answers and research metadata outside the proposed work.
 const proposal={valueAssessment:o.valueAssessment,evidence:o.evidence,problem:o.problem,work:o.work,why:o.why,commercialRelevance:o.commercialRelevance,materials:o.materials,required:o.required,independentAcceptance:o.independentAcceptance,
  steps:o.implementationPlan?.steps,ownerApprovals:o.implementationPlan?.ownerApprovals,validation:o.implementationPlan?.validation};
 if(!o.competitiveFinding&&(context.url||context.pages?.length||context.ecosystemResearch?.officialPages?.length)){
  const rejection=interventionClaimRejection(proposal,context);if(rejection)return rejection;
 }
 if(o.competitiveFinding){
  const pages=context.pages??context.ecosystemResearch?.officialPages;
  const raw={...context,url:context.url??pages?.[0]?.url,pages};
  const rejection=competitiveFindingRejection(raw,o.competitiveFinding);if(rejection)return rejection;
  const c=o.competitiveFinding;
  if(o.confidence!==(c.factualConfidence??'medium')||JSON.stringify(o.valueAssessment)!==JSON.stringify(c.valueAssessment)||o.work!==c.actions||o.problem!==c.opportunity||o.why!==c.mechanism||o.commercialRelevance!==c.commercialRelevance||o.optimizationCategory!=='competitive'||o.status!=='Improvement opportunity'||o.page!==c.targetUrl||JSON.stringify(o.evidence)!==JSON.stringify(c.evidence)||o.delivery!==c.delivery||o.contentDevelopmentRequired!==(c.content==='new'&&!sourcePreparation(c))||o.offsitePreparation!==(c.delivery==='preparation')||((['owner-dependent','longer-term'].includes(c.delivery)||c.content!=='existing'&&!sourcePreparation(c))&&!o.planningOnly)||!c.permissions.every((v:string)=>o.required?.includes(v))||!c.independentValidation.every((v:string)=>o.independentAcceptance?.includes(v)))return 'Competitive intervention differs from its validated source proposal or execution boundary';
  // The contract above checks external passages against inspected records too.
  return interventionClaimRejection(proposal,raw);
 }
 if(String(o.id??'').startsWith('corroboration:')&&!(context.ecosystemResearch?.admittedSources??context.ecosystemResearch?.sources??[]).some((s:Row)=>s.url===o.supportingResearch?.sourceUrl&&(s.recordRole==='original issuer'||(context.ecosystemResearch?.reviews??[]).some((r:Row)=>r.issuerRecordVerified===true&&r.credentialHolderConfirmed===true&&r.after?.url===s.url))))return 'Credential navigation requires an original issuer record; a review-profile mirror is insufficient';
 if(o.offsitePreparation&&(!(Date.parse(context.ecosystemResearch?.expiresAt)>Date.now())||!validatedResearchInterventions(context,context.ecosystemResearch?.findings).some((f:Row)=>JSON.stringify(f)===JSON.stringify(o.sourcePreparation))||!validatedResearchInterventions(context,[o.sourcePreparation]).length))return 'Off-site preparation lacks exact inspected facts and publisher process';
 if(o.externalIntervention&&!externalOpportunitySupported(o,context.ecosystemResearch))return 'External intervention lacks current independently reviewed original evidence and permissions';
 if(['Pass','Existing strength','Not applicable'].includes(o.status))return '';
 const key=o.key??'';
 const evidence=o.evidence??o.excerpts?.map((excerpt:string)=>({excerpt}))??[];
 const text=evidence.map((e:Row)=>e.excerpt??'').join(' ');
 const description=[o.problem,o.work,o.detail].join(' ');
 if(/(?:missing|absent|empty|unnamed|omitted|lack(?:s|ing)?|no name)/i.test(description)&&/Organization|JSON.LD|schema|structured.data/i.test(description)&&!o.claim)
  return 'A missing retained schema field is not a confirmed production defect; inspect original HTML/schema and establish an explicit original claim before correction';
 if(context.pages&&['services','locations','questions','expertise','projects','cases','clarity','identity-consistency','structured-data'].includes(key)&&evidence.some((e:Row)=>{
   const p=context.pages.find((p:Row)=>pageKey(p.url)===pageKey(e.url));
   if(!p&&String(o.id??'').startsWith('corroboration:')&&e.url===o.supportingResearch?.sourceUrl&&Date.parse(context.ecosystemResearch?.expiresAt)>Date.now()&&
     (context.ecosystemResearch?.admittedSources??context.ecosystemResearch?.sources??[]).some((s:Row)=>s.identity==='matched'&&s.status==='inspected'&&(s.passages??[]).some((passage:Row)=>pageKey(passage.url)===pageKey(e.url)&&normalize(passage.excerpt).includes(normalize(e.excerpt)))))return false;
   if(!p)return true;
   const source=[p.text,p.title,p.description,JSON.stringify(p.structuredData??[])].join(' ');
   return !normalize(e.excerpt)||!normalize(source).includes(normalize(e.excerpt));
 }))return 'Supporting passage is not present in original saved evidence';
 if(o.claim)return originalClaimValidation(o.claim,context.pages);
 if(['structured-data','locations'].includes(key)){
   return 'Structured service or geographic discrepancy requires structured claim attributes and original saved evidence; differing lists and bounded projections do not establish a defect';
 }
 if(key==='identity-consistency'){
   const licenses=[...text.matchAll(/\bTACL[A-Z]*\d+[A-Z]*\b/gi)].map(m=>m[0].toUpperCase());
   if(licenses.length>1&&new Set(licenses).size===1)return 'Identical license identifier does not establish a material identity conflict';
   if(/secondary inbox|also monitored/i.test(text))return 'Distinct labelled contact roles do not establish a conflicting identity';
 }
 return '';
}
