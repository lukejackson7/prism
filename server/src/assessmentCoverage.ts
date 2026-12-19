import type {AssessmentCoverage} from './commercialReport.js';

export const technicalKeys = new Set(['http','title','headings','schema','identity','indexability']);
const diagnosticKeys=new Set([...technicalKeys,'meta','contacts','canonical','sitemap','sitemap-accuracy','invalid-schema','structured-data','accessibility','internal-links']);

// Count page observations, not consolidated category headings. Saved scoring remains authoritative.
export function assessmentCoverage(raw:Record<string,any>):AssessmentCoverage {
  const observations=(raw.findings??[]).flatMap((f:any)=>f.details?.length?f.details:[f]);
  const technical=observations.filter((f:any)=>technicalKeys.has(f.key));
  const conclusive=technical.filter((f:any)=>['Pass','Confirmed issue'].includes(f.status));
  return {
    passed:raw.scoring?.passed??conclusive.filter((f:any)=>f.status==='Pass').length,
    evaluated:raw.scoring?.evaluated??conclusive.length,
    technicalUnresolved:technical.filter((f:any)=>['Needs review','Not tested'].includes(f.status)).length,
    checksObserved:observations.length,
    unresolved:observations.filter((f:any)=>f.status==='Needs review').length,
    notTested:observations.filter((f:any)=>f.status==='Not tested').length,
    notApplicable:observations.filter((f:any)=>f.status==='Not applicable').length,
    contentFindings:(raw.findings??[]).filter((f:any)=>!diagnosticKeys.has(f.key)&&!String(f.key??'').startsWith('robots-')&&['Confirmed issue','Improvement opportunity'].includes(f.status)).length,
    pages:raw.pages?.length??0
  };
}
