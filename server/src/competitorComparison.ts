// Response IDs identify the same saved question, provider, model and configuration.
// Never infer a shared sample from equal denominators alone.
export type ComparisonObservation={id:number;recommended:number|boolean;reviewRequired?:boolean;recommendationEligible?:boolean};
export const classifiable=(o:ComparisonObservation)=>o.recommendationEligible!==false&&!o.reviewRequired;
export function sharedComparison(target:ComparisonObservation[],peers:{name:string;observations:ComparisonObservation[]}[]){
  const eligible=target.filter(classifiable),targetIds=new Set(eligible.map(o=>o.id));
  const candidates=peers.filter(p=>p.observations.some(o=>targetIds.has(o.id)&&classifiable(o)));
  const sets=candidates.map(p=>new Set(p.observations.filter(classifiable).map(o=>o.id)));
  const ids=candidates.length?eligible.filter(o=>sets.every(s=>s.has(o.id))).map(o=>o.id).sort((a,b)=>a-b):[];
  const shared=new Set(ids);
  const measure=(obs:ComparisonObservation[])=>obs.filter(o=>shared.has(o.id)&&classifiable(o)&&o.recommended).length;
  return {observationIds:ids,denominator:ids.length,recommendations:measure(target),
    peers:candidates.map(p=>({name:p.name,recommendations:measure(p.observations)})),
    exclusions:peers.map(p=>({name:p.name,sharedObservationIds:eligible.filter(o=>p.observations.some(v=>v.id===o.id&&classifiable(v))).map(o=>o.id),
      excludedObservations:target.flatMap(o=>{const peer=p.observations.find(v=>v.id===o.id);const reason=!classifiable(o)?'assessed_business_uncertain_or_ineligible':!peer?'peer_missing_or_ineligible':!classifiable(peer)?'peer_uncertain_or_ineligible':!shared.has(o.id)?'outside_common_sample':'';return reason?[{id:o.id,reason}]:[];})}))};
}
