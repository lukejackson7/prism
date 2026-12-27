import {reportProviderLogos} from './reportProviders.js';
import {diagnosisHtml,type DiscoveryDiagnosis} from './retrievalEvidence.js';
import type {competitiveOpportunities} from './competitiveOpportunities.js';
import {opportunitiesHtml} from './opportunityPresentation.js';
import {validatedAssessment} from './assessmentAccuracy.js';
import type {measurementCoverage} from './measurementPlan.js';
import {clientReportHtml} from './clientReports.js';
import {metricText,observationText,providerAssessmentLabel} from '../../src/visibilityMetrics.js';
import {consolidateFindings,findingGroups,statusRank} from '../../src/findings.js';
import { chromium } from 'playwright';

export type ReportSettings = {brand:string;consultant:string;contact:string;website:string;initialPrice:number;monthlyPrice:number};
export type AssessmentCoverage = {passed:number;evaluated:number;technicalUnresolved:number;checksObserved:number;contentFindings:number;unresolved:number;notTested:number;notApplicable:number;pages:number;pageCap?:number};
export type Observation = {
  key?:string; details?:Record<string,any>[]; label: string; detail: string; status: string; severity: string;
  recommendation: string; urls: string[]; excerpts: string[];
};
export type Sample = {
  eligibility?:Record<string,any>;service?:string;location?:string;intent?:string;versionId?:number;
  responseId?:number; provider: string; model: string; prompt: string; configuration: string;
  mentioned: boolean; recommended: boolean; cited: boolean; reviewRequired?:boolean; classification?:string; recommendationEligible?:boolean;
  excerpt: string; urls: string[]; source: string; date: string;
};
export type Assessment = {
  derivedFromReportId?:number;uncertainReviewRequired?:boolean;
  comparisonSample?:ReturnType<typeof import('./competitorComparison.js').sharedComparison>;
  competitorDiagnostics?:Record<string,any>;
  industry?:string;services?:string[];
  consultantSummary?:string; consultantPlan?:string; verification?:Record<string,any>;
  campaignId?:number;measurementCoverage?:ReturnType<typeof measurementCoverage>;
  optimizationPlan?:{holisticStrategy?:ReturnType<typeof import('./holisticStrategy.js').holisticStrategy> & {strategy?:Record<string,any>};competitiveIntelligence?:ReturnType<typeof competitiveOpportunities>;rejectedRecommendations?:Record<string,any>[];discoveryDiagnosis?:DiscoveryDiagnosis;competitors?:Record<string,any>[];maintenance?:Record<string,any>[];opportunities:Record<string,any>[];businessOpportunities?:Record<string,any>[];prospectAssessment?:Record<string,any>;initialProject?:Record<string,any>;monthlyStrategy?:Record<string,any>;monitoringPilot?:Record<string,any>;evidenceGaps?:string[]};
  format?:'executive'|'proposal'|'monthly'|'comprehensive'; settings?:ReportSettings; coverage?:AssessmentCoverage; baseline?:{date:string;samples:Sample[];competitorMetrics?:Assessment['competitorMetrics']}; consultant?:string; period?:string; history?:string[];
  business: string; website: string; date: string; title: string; summary: string;
  plan: string; pages: number; technical: number | null; auditDate: string;
  visibility: number | null; count: number; samples: Sample[];
  findings: Observation[]; limitations: string[]; delivered: string[]; competitors:string[]; competitorMetrics?:{name:string;count:number;recommendations:number;recommendationDenominator?:number;comparableRecommendations?:boolean}[];
};
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, ch =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]!));
export function publicUrl(s: unknown) {
  try {
    const u = new URL(String(s));
    return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : '';
  } catch { return ''; }
}
const list = (items: string[]) => '<ul>' + items.map(s => '<li>'+esc(s)+'</li>').join('')+'</ul>';
function implementationHtml(a:Assessment){
  return (a.optimizationPlan?.initialProject?.deliverables??a.optimizationPlan?.businessOpportunities??a.optimizationPlan?.opportunities??[]) .map((o:Record<string,any>)=>`<article><h3>${esc(o.problem)}</h3><p>${esc(o.status)} | ${esc(o.priority)} priority | ${esc(o.confidence)} confidence | ${esc(o.difficulty)} difficulty</p><p>${esc(o.why)}</p><p><b>Exact work:</b> ${esc(o.work)}</p><p><b>Required:</b> ${esc((o.required??[]).join('; '))}</p><a href="${esc(publicUrl(o.page))}">${esc(o.page)}</a>${list((o.evidence??[]).map((e:Record<string,any>)=>e.excerpt))}${(o.materials??[]).map((m:Record<string,any>)=>'<p><b>Proposed '+esc(m.kind)+'</b></p><p>'+esc(m.content)+'</p>').join('')}</article>`).join('');
}
function serviceStrategyHtml(a:Assessment){
  const p=a.optimizationPlan,project=p?.initialProject,monthly=p?.monthlyStrategy;
  if(!project||!monthly)return '';
  return `<h2>Commercial assessment</h2><p>${esc(p?.prospectAssessment?.decision)}. ${esc(p?.prospectAssessment?.explanation)}</p><p>Confidence: ${esc(p?.prospectAssessment?.confidence)}</p>
    <h2>Initial project scope</h2><p>${esc(project.status)}</p>${list(project.deliverables.map((d:Record<string,any>)=>`${d.order}. ${d.work} Required: ${d.required.join('; ')}. Completion: ${d.completion}`))}<p>${esc(project.completion)}</p>
    ${p?.monitoringPilot?`<h2>Optional recurring monitoring pilot</h2><p>${esc(p.monitoringPilot.status)}. ${esc(p.monitoringPilot.justification)}</p><p>${esc(p.monitoringPilot.duration)}. ${esc(p.monitoringPilot.budget)}</p>${list(p.monitoringPilot.deliverables)}<p>${esc(p.monitoringPilot.successCriteria)} ${esc(p.monitoringPilot.limitation)}</p>`:''}
    <h2>Ongoing evidence-led optimization</h2><p>${esc(monthly.status)}. ${esc(monthly.cadence)}.</p>${list(monthly.activities.map((m:Record<string,any>)=>m.work+': '+m.output))}<p>${esc(monthly.limitation)}</p>
    <h2>Evidence still needed</h2>${list(p?.evidenceGaps??[])}`;
}
export function sampleMetrics(samples:Sample[]){
  const eligible=samples.filter(s=>s.recommendationEligible!==false);
  return {count:samples.length,recommendations:eligible.filter(s=>s.recommended&&!s.reviewRequired).length,recommendationDenominator:eligible.filter(s=>!s.reviewRequired).length,uncertainRecommendations:eligible.filter(s=>s.reviewRequired).length,informationalCount:samples.length-eligible.length,mentions:samples.filter(s=>s.mentioned).length,citations:samples.filter(s=>s.cited).length};
}
function outcomeText(samples:Sample[]){
  const count=(kind:string)=>samples.filter(s=>s.classification===kind&&!s.reviewRequired).length;
  return `All completed answers: ${count('direct_recommendation')} direct recommendations; ${count('shortlist_inclusion')} shortlist appearances; ${count('neutral_mention')} neutral mentions; ${samples.filter(s=>s.cited).length} website citations. Uncertain recommendations are excluded from confident outcome counts.`;
}
export function reportHtml(a: Assessment) {
  a=validatedAssessment(a);
  if(a.format && a.format!=='comprehensive') return clientReportHtml(a);
  const groups = new Map<string, Sample[]>();
  for (const s of a.samples) {
    const key = [s.provider,s.model,s.source].filter(Boolean).join(' / ');
    groups.set(key,[...(groups.get(key) ?? []),s]);
  }
  const consolidated=consolidateFindings(a.findings);
  const findings=findingGroups.map((g,i)=>{
    const items=consolidated.filter(f=>statusRank(f.status)===i);
    return `<details${g.expanded?' open':''}><summary style="color:${g.color}">${esc(g.label)} (${items.length})</summary>${items.map(f=>`<article><h3>${esc(f.label)}</h3><small style="color:${g.color}">${esc(f.status)} / ${f.pageCount} affected pages</small><p>${esc(f.detail)}</p><p>${esc(f.recommendation)}</p><details><summary>Evidence and page statuses</summary>${f.details.map((d:Record<string,any>)=>`<p>${esc(d.status)} / ${esc(d.detail)}</p>${(d.urls||[]).map((u:string)=>`<div><a href="${esc(publicUrl(u))}">${esc(u)}</a></div>`).join('')}${list(d.excerpts||(d.evidence||[]).map((e:Record<string,any>)=>e.url+' / '+e.excerpt))}`).join('')}</details></article>`).join('')}</details>`;
  }).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>AI Search Visibility Assessment</title>
    <style>@page{size:Letter;margin:19mm 18mm 21mm}*{box-sizing:border-box}body{font:10.5pt/1.48 Arial,sans-serif;color:#24384c;max-width:740px;margin:auto;overflow-wrap:anywhere}
    header{border-top:6px solid #163a56;border-bottom:1px solid #9aaabb;padding:16px 0}small{color:#46617a;font-weight:bold;text-transform:uppercase;letter-spacing:.07em}
    h1{font-size:27pt;line-height:1.12;margin:14px 0}h2{font-size:15pt;margin:22px 0 8px;color:#183750;break-after:avoid}h3{margin:3px 0;font-size:12pt}p{white-space:pre-line;margin:6px 0}
    @media print{details::details-content{display:block}details>*{display:block}}article,tr{break-inside:avoid}article{padding:12px 0;border-top:1px solid #d2dbe2}a{color:#215677;font-size:9pt}li{margin-bottom:4px}
    table{width:100%;border-collapse:collapse}th,td{padding:5px;text-align:left;border-bottom:1px solid #cad6de}th{background:#eef3f6}</style>
    <header><small>AI Search Visibility Assessment &nbsp; / &nbsp; ${esc(a.date.slice(0,10))}</small><h1>${esc(a.business)}</h1><b>${esc(a.business)}</b> · ${esc(a.website)}${reportProviderLogos(a)}</header>
    <p>${esc(a.summary)}</p>
    <h2>Assessment measures</h2><p>Technical readiness index: ${a.technical ?? 'Unavailable'} · ${a.pages} pages observed${a.auditDate ? ' · '+esc(a.auditDate) : ''}</p>
    <p>AI recommendation frequency: ${sampleMetrics(a.samples).recommendationDenominator?Math.round(100*sampleMetrics(a.samples).recommendations/sampleMetrics(a.samples).recommendationDenominator)+'%':'Unavailable'} · ${a.count} completed observations${a.count>0 && a.count<10 ? ' · Preliminary sample' : ''}</p>
    <p>${esc(metricText(sampleMetrics(a.samples)))}. ${esc(observationText(sampleMetrics(a.samples)))} ${esc(metricText(sampleMetrics(a.samples),'mention'))}. ${esc(metricText(sampleMetrics(a.samples),'citation'))}.</p>
    <p>${a.measurementCoverage?providerAssessmentLabel(a.measurementCoverage)+'; '+a.measurementCoverage.valid+'/'+a.measurementCoverage.planned+' classifiable observations.':'Historical assessment; original provider scope retained.'}</p>
    <p>${esc(outcomeText(a.samples))}</p>
    ${groups.size ? '<table><thead><tr><th>Provider / model / channel</th><th>Mentions</th><th>Recommendations</th><th>Citations</th></tr></thead><tbody>'+Array.from(groups,([k,g])=>{const m=sampleMetrics(g);return '<tr><td>'+esc(k)+'</td><td>'+m.mentions+'/'+m.count+'</td><td>'+(m.recommendationDenominator?Math.round(100*m.recommendations/m.recommendationDenominator)+'%':'Unavailable')+' ('+m.recommendations+'/'+m.recommendationDenominator+')</td><td>'+m.citations+'/'+m.count+'</td></tr>';}).join('')+'</tbody></table><h2>Customer-intent queries</h2>'+list([...new Set(a.samples.map(s=>s.prompt))]) : ''}
    ${a.count ? '<h2>Search evidence</h2>'+a.samples.map(s=>'<article><small>'+esc(s.source)+' · '+esc(s.provider)+' · '+esc(s.date)+'</small><h3>'+esc(s.prompt)+'</h3><p>'+esc(s.excerpt || 'No verified business mention recorded.')+'</p>'+s.urls.map(u=>'<div><a href="'+esc(publicUrl(u))+'">'+esc(u)+'</a></div>').join('')+'</article>').join('')+'<h2>Competitor observations</h2>'+(a.competitors.length ? list(a.competitors) : '<p>No eligible peer comparisons available.</p>') : ''}
    <h2>Website evidence and priorities</h2>${findings || '<p>No website findings available.</p>'}
    ${opportunitiesHtml(a.optimizationPlan?.competitiveIntelligence)}${diagnosisHtml(a.optimizationPlan?.discoveryDiagnosis)}<h2>Proposed implementation plan</h2><p>${esc(a.plan)}</p>${implementationHtml(a)}${serviceStrategyHtml(a)}
    ${a.delivered.length ? '<h2>Recorded deliverables</h2>'+list(a.delivered) : ''}
    ${a.period?'<h2>Reporting period</h2><p>'+esc(a.period)+'</p><h2>Comparable baseline observations</h2>'+list(a.history??['No comparable historical observations available.']):''}
    <h2>Methodology and limitations</h2><p>Assessment indices summarize sampled observations; they are not rankings. Website accessibility alone cannot establish indexing. Search responses vary by query, provider, configuration and date. Search-enabled API testing does not directly measure every consumer-facing AI product. No rankings or recommendations are guaranteed.</p>${list(a.limitations)}<p>${esc(a.consultant)}</p></html>`;
}
export function priorityFindings(findings:Observation[]) {
  const severity:Record<string,number>={critical:5,high:4,medium:3,low:2,info:1};
  const practical=(f:Record<string,any>)=>/access|blocked|crawl|contact|service|title|heading/i.test(f.label)?2:/schema|structured|description/i.test(f.label)?1:0;
  return consolidateFindings(findings).filter(f=>/^(confirmed( issue)?|improvement opportunity)$/i.test(f.status)&&f.recommendation&&f.urls.some(publicUrl))
    .sort((a,b)=>statusRank(a.status)-statusRank(b.status)||(severity[b.severity.toLowerCase()]??0)-(severity[a.severity.toLowerCase()]??0)||Number(b.excerpts.length>0)-Number(a.excerpts.length>0)||practical(b)-practical(a)||a.label.localeCompare(b.label)) as Observation[];
}
export function businessFinding(f:Observation){
  const label=f.label.toLowerCase();
  if(/robots|crawl|blocked/.test(label))return {title:'Help search services access your website',why:'Access restrictions can prevent search services from reading useful business information.',work:'Review access rules and remove unintended restrictions while preserving private areas.'};
  if(/schema|structured|json.ld/.test(label))return {title:'Make business details easier for search services to understand',why:'Clear, consistent business and service information helps search systems interpret the website.',work:'Add and validate business details in structured data, matching the visible website content.'};
  if(/title|description|heading/.test(label))return {title:'Clarify the purpose of each page',why:'Descriptive page headings and search summaries help customers understand the services offered.',work:'Write clear service and location titles, headings and descriptions for affected pages.'};
  if(/contact|address|phone|identity/.test(label))return {title:'Make business and contact information clear',why:'Customers need consistent business details and an easy way to make an enquiry.',work:'Verify and publish consistent business identity, service area and contact details.'};
  return {title:f.label,why:f.detail,work:f.recommendation};
}
export async function renderPdf(assessment: Assessment,options:{draft?:boolean}={}) {
  const browser = await chromium.launch({headless:true, executablePath:process.env.PRISM_CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({javaScriptEnabled:false, offline:true});
    let html=reportHtml(assessment).replace(/<details(?: open)?>/g,'<details open>');
    if(options.draft)html=html.replace('</header>','</header><p style="margin:6px 0;padding:4px 0;color:#444;font-size:9pt;font-weight:bold">DRAFT - Not approved for client delivery</p>');
    await page.setContent(html);
    return await page.pdf({preferCSSPageSize:true, printBackground:true, displayHeaderFooter:true,
      headerTemplate:'<span></span>', footerTemplate:'<div style="font:9px Arial;width:100%;margin:0 18mm;color:#60605b">'+(options.draft?'DRAFT - Not approved':'AI Search Visibility Assessment')+' &nbsp; | &nbsp; <span class="pageNumber"></span> / <span class="totalPages"></span></div>'});
  } finally { await browser.close(); }
}
