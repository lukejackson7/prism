export const visibilityProviders = ['openai','claude','gemini'] as const;
export type VisibilityProvider = typeof visibilityProviders[number];
export type MeasurementPlan = {version:2;providers:VisibilityProvider[];questionCount:number};
export const newMeasurementPlan = ():MeasurementPlan => ({version:2,providers:[...visibilityProviders],questionCount:6});
type Measured = {provider:string;versionId?:number;query:string;recommended:number;reviewRequired:boolean;recommendationEligible?:boolean};
// One latest attempt per provider/question is a sample, regardless of retries.
export function measurementCoverage(observations:Measured[],plan?:MeasurementPlan){
  const providers=plan?.providers??[...new Set(observations.map(o=>o.provider.replace(/^API \/ /,'')))];
  const byProvider=providers.map(provider=>{
    const obs=observations.filter(o=>o.provider.replace(/^API \/ /,'')===provider&&o.recommendationEligible!==false);
    const valid=obs.filter(o=>!o.reviewRequired),recommended=valid.filter(o=>o.recommended).length;
    return {provider,planned:plan?.questionCount??obs.length,valid:valid.length,recommended,percentage:valid.length?100*recommended/valid.length:null};
  });
  const planned=byProvider.reduce((n,p)=>n+p.planned,0),valid=byProvider.reduce((n,p)=>n+p.valid,0);
  return {methodology:'Search-enabled API testing; consumer-facing products may differ.',version:plan?.version??1,historical:!plan,planned,valid,percentage:valid?100*byProvider.reduce((n,p)=>n+p.recommended,0)/valid:null,coverage:planned?valid/planned:0,partial:!!plan&&valid<planned,byProvider};
}
