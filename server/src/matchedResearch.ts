import {independentCompletion} from './completionIdentity.js';
type Row=Record<string,any>;
const config=(v:unknown)=>{try{return JSON.stringify(typeof v==='string'?JSON.parse(v):v);}catch{return String(v??'');}};
const conditionKey=(r:Row)=>JSON.stringify([r.provider,r.model,r.channel,r.version_id??r.versionId,r.query,r.service,r.location,r.intent,config(r.configuration)]);
export function freezeMeasurement(runs:Row[],design:Row):Row&{version:1;conditions:Row[];implementationStatus:string;limitation:string}{
  const conditions=runs.filter(r=>r.includeAsBaseline!==false&&r.status==='confirmed'&&r.eligibility?.eligible===true&&r.model&&r.model!=='Undisclosed'&&r.channel&&r.configuration&&r.query)
    .map(r=>({responseId:r.id,market_id:r.market_id,campaign_id:r.campaign_id,version_id:r.version_id,provider:r.provider,model:r.model,channel:r.channel,
      query:r.query,service:r.service,location:r.location,intent:r.intent,requested_model:r.requested_model??null,configuration:r.configuration,eligibility:structuredClone(r.eligibility),observedAt:r.requested_at,
      answer:r.answer,citations:r.citations??[],classification:r.classification??null,recommended:r.recommended??null,mentioned:r.mentioned??null,cited:r.cited??null,reviewRequired:r.reviewRequired??false,
      eligibilitySnapshotBasis:r.eligibilitySnapshotBasis??'Supplied evidence snapshot',factualAccuracy:r.factualAccuracy??'unreviewed'}));
  return {version:1 as const,createdAt:new Date().toISOString(),...design,conditions,attempts:runs.map(r=>({responseId:r.id,status:r.status,eligibility:r.eligibility,model:r.model,channel:r.channel,requestedAt:r.requested_at})),
    implementationStatus:independentCompletion(design)?'independently_recorded':'not_independently_recorded',
    paidAuthorization:'Separate existing estimate and explicit approval required; no automatic dispatch',limitation:'Completion does not demonstrate improvement. Preserve null/adverse outcomes, missingness and provider/source drift.'};
}
export function compareFrozenMeasurement(plan:ReturnType<typeof freezeMeasurement>,observations:Row[]){
  const comparisons=plan.conditions.map(before=>{
    const candidates:Row[]=observations.map(r=>({...r,provider:String(r.provider).replace(/^API \/ /,''),channel:r.channel??''}));
    const after=candidates.filter(r=>conditionKey(r)===conditionKey(before)&&r.id!==before.responseId&&r.eligibility?.eligible===true&&(!r.status||r.status==='confirmed')&&
      Date.parse(r.observedAt??r.requested_at)>Date.parse(before.observedAt)&&(!plan.liveAt||Date.parse(r.observedAt??r.requested_at)>=Date.parse(plan.liveAt)));
    const measured=after.filter(r=>!r.reviewRequired&&r.recommendationEligible!==false);
    return {baselineResponseId:before.responseId,question:before.query,provider:before.provider,model:before.model,channel:before.channel,
      before,after,completed:after.length,denominator:measured.length,recommendations:measured.filter(r=>r.recommended||['direct_recommendation','shortlist_inclusion'].includes(r.classification)).length,direct:measured.filter(r=>r.classification==='direct_recommendation').length,
      shortlist:measured.filter(r=>r.classification==='shortlist_inclusion').length,businessLinkedCitations:after.filter(r=>r.cited).length,
      factualAccuracy:after.map(r=>({responseId:r.id,state:r.factualAccuracy??'unreviewed'})),
      sourceChanges:after.map(r=>({responseId:r.id,added:(r.citations??[]).filter((u:string)=>!before.citations.includes(u)),removed:before.citations.filter((u:string)=>!(r.citations??[]).includes(u))})),
      outcome:measured.length?'Observed matched outcomes; causal effect unestablished':'No eligible matched follow-up'};
  });
  return {comparisons,implementationStatus:independentCompletion(plan)?'independently_recorded':'not_independently_recorded',visibilityImprovement:'unestablished',limitation:plan.limitation};
}
