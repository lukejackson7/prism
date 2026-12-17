import {sampleMetrics,type Sample} from './commercialReport.js';

export function matchedMeasurements(base:Sample[],current:Sample[]) {
  const key=(s:Sample)=>JSON.stringify([s.provider,s.model,s.configuration,s.prompt,s.source,s.recommendationEligible!==false]);
  return [...new Set(base.filter(s=>s.configuration&&s.model&&s.model!=='Undisclosed'&&s.prompt).map(key))].flatMap(k=>{
    const before=base.filter(s=>key(s)===k);
    const after=current.filter(s=>key(s)===k&&Number.isFinite(Date.parse(s.date))&&before.every(b=>Number.isFinite(Date.parse(b.date))&&Date.parse(b.date)<Date.parse(s.date)));
    return after.length?[{prompt:before[0].prompt,provider:before[0].provider,model:before[0].model,before:sampleMetrics(before),after:sampleMetrics(after),samplesBefore:before,samplesAfter:after}]:[];
  });
}
