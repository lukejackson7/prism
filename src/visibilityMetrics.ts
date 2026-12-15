type Metrics={count?:number;recommendations?:number;mentions?:number;citations?:number;recommendationDenominator?:number;reviewCount?:number;uncertainRecommendations?:number};
export function metricCounts(v:Metrics,kind:'recommendation'|'mention'|'citation'='recommendation'){
  const total=v.count??0,denominator=kind==='recommendation'?(v.recommendationDenominator??Math.max(0,total-(v.reviewCount??v.uncertainRecommendations??0))):total;
  const numerator=kind==='recommendation'?v.recommendations??0:kind==='mention'?v.mentions??0:v.citations??0;
  return {numerator,denominator,total,uncertain:total-(v.recommendationDenominator??Math.max(0,total-(v.reviewCount??v.uncertainRecommendations??0))),rate:denominator?numerator/denominator:null};
}
export function metricText(v:Metrics,kind:'recommendation'|'mention'|'citation'='recommendation'){
  const m=metricCounts(v,kind),verb=kind==='recommendation'?'Recommended':kind==='mention'?'Mentioned':'Cited';
  return `${verb} in ${m.numerator} of ${m.denominator} ${kind==='recommendation'?'classifiable':'completed'} searches (${m.rate===null?'unavailable':Math.round(m.rate*100)+'%'})`;
}
export function observationText(v:Metrics){const m=metricCounts(v);return `${m.total} completed observations; ${m.uncertain} recommendation classifications uncertain.`;}
