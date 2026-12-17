type Row=Record<string,any>;

// Presentation state is separate from the persisted worker checkpoint.
export function completionStatus(op:Row,counts:Row,tasks:Row[],searches:Row[],running:boolean){
  const unfinished=tasks.filter(t=>['failed','review','running','planned'].includes(t.state));
  const budget= /research budget|insufficient budget/i.test(op.error||'')||unfinished.some(t=>/research budget/i.test(t.error||''));
  const provider=unfinished.some(t=>t.diagnostics?.completionUncertain||['provider_timeout','invalid_credentials','access_denied','insufficient_credits','spend_limit','usage_limit','provider_configuration','unsupported_model'].includes(t.diagnostics?.category))||searches.some(s=>['interrupted','pending'].includes(s.status));
  const finished=['complete','partially_complete','discovery_empty'].includes(op.phase);
  const processing=unfinished.filter(t=>!/^targeted:|^verification:|^extraction:|^competition:|^competitor-source:|^public-source:/.test(t.key));
  const goalMet=counts.verified>=counts.requested&&counts.measured>=counts.verified&&!searches.some(s=>['planned','pending','failed','interrupted'].includes(s.status))&&!processing.some(t=>t.businessId&&(op.results??[]).some((r:Row)=>r.id===t.businessId&&r.confirmed&&!(t.key.startsWith('analysis:')&&r.analysis&&!r.error&&!r.calculationFailed)));
  const state=running||op.phase==='queued'?'running':finished&&goalMet?'succeeded':provider||op.phase==='interrupted'?'provider_interrupted':finished?(budget||counts.verified<counts.requested||counts.measured<counts.verified||processing.some(t=>!t.businessId||op.results?.some((r:Row)=>r.id===t.businessId&&r.confirmed))?'finished_unresolved':'succeeded'):budget?'budget_paused':'awaiting_action';
  const labels:Row={running:'Research actively running',succeeded:'Research finished successfully',finished_unresolved:'Research finished with unresolved businesses',budget_paused:'Research paused by insufficient budget',provider_interrupted:'Research interrupted by provider failure',awaiting_action:'Research awaiting authorization or review'};
  const excluded=(op.results??[]).filter((r:Row)=>!r.confirmed).map((r:Row)=>({id:r.id,name:r.business_name,reasons:r.verification?.reasons??[r.error||'Evidence unavailable']}));
  return {state,label:labels[state],finished:['succeeded','finished_unresolved'].includes(state),requiresIntervention:['provider_interrupted','awaiting_action','budget_paused'].includes(state),
    summary:{qualified:counts.verified,requested:counts.requested,measured:counts.measured,excluded,
      committed:op.committed,estimatedExpenditure:op.estimatedExpenditure,outstandingReservations:op.outstandingReservations,remainingBudget:op.remainingBudget,
      shortfall:Math.max(0,(counts.requested??0)-(counts.verified??0)),
      reason:goalMet?'The requested qualified businesses were researched and measured. Additional excluded candidates are listed separately.':budget?'The remaining authorization cannot cover additional appropriate work.':op.discoveryStopped?'Bounded discovery or recovery options were exhausted.':excluded.length?'Some candidates lack sufficient identity, service or coverage evidence.':counts.measured<counts.verified?'Some verified prospects lack eligible successful observations.':undefined},
    incompleteAssessments:(op.results??[]).filter((r:Row)=>r.confirmed&&(r.error||r.calculationFailed||r.optimizationPlan?.prospectAssessment?.evidenceCompleteness?.status==='Incomplete research')).map((r:Row)=>({id:r.id,name:r.business_name,reason:r.error||'Some sampled assessment dimensions remain incomplete.'})),
    tasks:unfinished.map(t=>({key:t.key,businessId:t.businessId,reason:t.error||t.diagnostics?.message||'Saved evidence requires review.',
      recovery:t.diagnostics?.completionUncertain?'Review uncertain provider completion and billing before authorizing a replacement.':/^crawl|^competitor-source/.test(t.key)?'Retry the website crawl; existing successful evidence is retained.':/verification|targeted|extraction|competition/.test(t.key)?'Review missing or conflicting evidence manually; recover saved evidence first.':'Recover saved local results first; review a fresh estimate before requesting new provider work.',
      additionalCost:/discovery|analysis|measurement/.test(t.key)&&!/^crawl/.test(t.key),manualReview:!!t.diagnostics?.completionUncertain,
      category:t.diagnostics?.completionUncertain?'billing_uncertain':/verification|targeted|competition|extraction|crawl|source/.test(t.key)?'evidence_limitation':'processing_failure'})),
    recovery:[
      {kind:'saved_evidence',additionalCost:false,action:'Recover saved evidence and recompute findings locally. Successful saved provider requests are reused.'},
      {kind:'website',additionalCost:false,action:'Retry unavailable websites individually. Crawling is free; new AI analysis of changed evidence may cost extra.'},
      {kind:'manual_review',additionalCost:false,businessIds:op.results?.filter((r:Row)=>!r.confirmed||r.error).map((r:Row)=>r.id)??[],action:'Review missing identity, service and geographic evidence and conflicts. Unresolved verification is not proof that a business is unsuitable.'},
      {kind:'provider_request',additionalCost:true,action:'New discovery, AI analysis or replacement measurement requests may incur costs and must fit the saved authorization. Uncertain requests keep their reservations; do not repeat them without review.'}
    ]};
}
