type Metrics={count?:number;recommendations?:number;mentions?:number;citations?:number;informationalCount?:number;recommendationDenominator?:number;reviewCount?:number;uncertainRecommendations?:number};
export function metricCounts(v:Metrics,kind:'recommendation'|'mention'|'citation'='recommendation'){
  const total=v.count??0,denominator=kind==='recommendation'?(v.recommendationDenominator??Math.max(0,total-(v.reviewCount??v.uncertainRecommendations??0))):total;
  const numerator=kind==='recommendation'?v.recommendations??0:kind==='mention'?v.mentions??0:v.citations??0;
  return {numerator,denominator,total,uncertain:v.reviewCount??v.uncertainRecommendations??Math.max(0,total-(v.informationalCount??0)-(v.recommendationDenominator??total)),rate:denominator?numerator/denominator:null};
}
export function metricText(v:Metrics,kind:'recommendation'|'mention'|'citation'='recommendation'){
  const m=metricCounts(v,kind),verb=kind==='recommendation'?'Recommended':kind==='mention'?'Mentioned':'Cited';
  return `${m.rate===null?'Unavailable':Math.round(m.rate*100)+'%'} ${verb.toLowerCase()} (${m.numerator} of ${m.denominator} ${kind==='recommendation'?'classifiable':'completed'} searches)`;
}
export function observationText(v:Metrics){const m=metricCounts(v);return `${m.total} completed observations; ${m.uncertain} recommendation classifications uncertain.${v.informationalCount?` ${v.informationalCount} informational questions excluded from recommendation rates.`:''}`;}

export function providerAssessmentLabel(coverage:{historical?:boolean;partial?:boolean;byProvider?:unknown[]}){
  if(coverage.historical)return 'Historical assessment';
  const count=coverage.byProvider?.length??0;
  const word=({1:'single',2:'two',3:'three'} as Record<number,string>)[count]??String(count);
  return `${coverage.partial?'Partial':'Complete'} ${word}-provider assessment`;
}
