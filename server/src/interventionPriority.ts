type Row=Record<string,any>;

/** Ordinal decision factors, not a visibility prediction or an authority score.
 * Destination and ease of editing never stand in for commercial value. Admission,
 * factual approval and workload limits remain separate gates. */
export function interventionPriority(o:Row){
 const evidence=Array.isArray(o.evidence)?o.evidence:Array.isArray(o.support)?o.support:[];
 const supported=evidence.some((e:Row)=>e.url&&e.excerpt)&&o.confidence==='high'&&!/hypothes|partially verified/i.test(o.evidenceStatus??'');
 const maintenance=o.businessPriority===3||o.implementationImpact===4;
 const blocker=supported&&(o.businessPriority===0||o.status==='Confirmed issue'&&o.implementationImpact===1);
 const question=o.supportingResearch?.question??o.researchReferences?.question??o.competitiveFinding?.buyerQuestion;
 const commercial=!!question||!!(o.externalReview??o.externalVerification)?.customerBenefit||(o.relatedQuestions??[]).some((q:Row)=>q.recommendationEligible===true&&!q.uncertain);
 const mechanism=typeof (o.why??o.benefit)==='string'&&(o.why??o.benefit).trim().length>30;
 // Source utility can distinguish substantial evidence work from a cosmetic
 // entity edit. Count only an admitted, buyer-specific proposal; words about
 // citations alone are not support and never imply a measured visibility gain.
 const sourceUtility=supported&&commercial&&mechanism&&!!o.competitiveFinding&&
  ((o.competitiveFinding.externalClaims??[]).length>0||(o.competitiveFinding.requiredOriginals??[]).length>0||
   /measurement|test conditions|documented (?:project|method)|completed.work/i.test(evidence.map((e:Row)=>e.excerpt).join(' ')));
 const feasible=!o.planningOnly&&o.difficulty!=='High';
 return {order:[maintenance?1:0,blocker?0:1,supported?0:1,commercial?0:1,mechanism?0:1,sourceUtility?0:1,feasible?0:1],
  evidence:supported?'High-confidence cited support; current facts still require verification':'Evidence incomplete or provisional',
  commercialRelevance:commercial?'Specific purchasing question or reviewed customer benefit':'Specific buyer relevance remains unestablished',
  plausibleImpact:mechanism?'Mechanism described; visibility effect unproven':'Mechanism requires investigation',
  sourceUtility:sourceUtility?'Attributable evidence supports a specific buyer comparison and potential citation or recommendation use; impact unmeasured':'No additional source contribution established',
  feasibility:feasible?'Candidate for bounded delivery; actual access and approvals required':'Dependencies or complexity require separate scope',
  permissions:o.required??[],
  rationale:blocker?'Supported material identity, discovery or inquiry blocker takes precedence':maintenance?'Maintenance cannot displace commercially supported interventions':'Compare evidence, purchasing relevance, plausible mechanism and feasibility across all destinations'};
}

export function compareInterventions(a:Row,b:Row){
 const x=interventionPriority(a).order,y=interventionPriority(b).order;
 for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]-y[i];
 return 0; // Stable input order for genuinely tied evidence; no website/effort bias.
}
