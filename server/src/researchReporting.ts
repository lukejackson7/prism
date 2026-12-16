type Row=Record<string,any>;

// Presentation state is separate from the persisted worker checkpoint.
export function completionStatus(op:Row,counts:Row,tasks:Row[],searches:Row[],running:boolean){
  const unfinished=tasks.filter(t=>['failed','review','running','planned'].includes(t.state));
  const budget= /research budget|insufficient budget/i.test(op.error||'')||unfinished.some(t=>/research budget/i.test(t.error||''));
  const provider=unfinished.some(t=>t.diagnostics?.category&& !['empty_results','success','pending'].includes(t.diagnostics.category))||searches.some(s=>['failed','interrupted','incomplete','unconfirmed'].includes(s.status));
  const finished=['complete','partially_complete','discovery_empty'].includes(op.phase);
  const state=running||op.phase==='queued'?'running':budget?'budget_paused':provider||op.phase==='interrupted'?'provider_interrupted':finished?(counts.unresolved||counts.discovered<counts.requested||counts.measured<counts.verified||unfinished.length?'finished_unresolved':'succeeded'):'awaiting_action';
  const labels:Row={running:'Research actively running',succeeded:'Research finished successfully',finished_unresolved:'Research finished with unresolved businesses',budget_paused:'Research paused by insufficient budget',provider_interrupted:'Research interrupted by provider failure',awaiting_action:'Research awaiting authorization or review'};
  return {state,label:labels[state],finished:['succeeded','finished_unresolved'].includes(state),
    tasks:unfinished.map(t=>({key:t.key,businessId:t.businessId,reason:t.error||t.diagnostics?.message||'Saved evidence requires review.',
      recovery:t.diagnostics?.completionUncertain?'Review uncertain provider completion and billing before authorizing a replacement.':/^crawl|^competitor-source/.test(t.key)?'Retry the website crawl; existing successful evidence is retained.':/verification|targeted|extraction|competition/.test(t.key)?'Review missing or conflicting evidence manually; recover saved evidence first.':'Recover saved local results first; review a fresh estimate before requesting new provider work.',
      additionalCost:/discovery|analysis|measurement|targeted/.test(t.key)&&!/^crawl/.test(t.key),manualReview:true})),
    recovery:[
      {kind:'saved_evidence',additionalCost:false,action:'Recover saved evidence and recompute findings locally. Successful saved provider requests are reused.'},
      {kind:'website',additionalCost:false,action:'Retry unavailable websites individually. Crawling is free; new AI analysis of changed evidence may cost extra.'},
      {kind:'manual_review',additionalCost:false,businessIds:op.results?.filter((r:Row)=>!r.confirmed||r.error).map((r:Row)=>r.id)??[],action:'Review missing identity, service and geographic evidence and conflicts. Unresolved verification is not proof that a business is unsuitable.'},
      {kind:'provider_request',additionalCost:true,action:'New discovery, AI analysis or replacement measurement requests may incur costs and must fit the saved authorization. Uncertain requests keep their reservations; do not repeat them without review.'}
    ]};
}
