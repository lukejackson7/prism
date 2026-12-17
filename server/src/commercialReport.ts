import {metricText,observationText} from '../../src/visibilityMetrics.js';
import {consolidateFindings,findingGroups,statusRank} from '../../src/findings.js';
import { chromium } from 'playwright';

export type Observation = {
  key?:string; details?:Record<string,any>[]; label: string; detail: string; status: string; severity: string;
  recommendation: string; urls: string[]; excerpts: string[];
};
export type Sample = {
  provider: string; model: string; prompt: string; configuration: string;
  mentioned: boolean; recommended: boolean; cited: boolean; reviewRequired?:boolean; classification?:string; recommendationEligible?:boolean;
  excerpt: string; urls: string[]; source: string; date: string;
};
export type Assessment = {
  verification?:Record<string,any>;
  campaignId?:number;
  optimizationPlan?:{opportunities:Record<string,any>[];businessOpportunities?:Record<string,any>[];prospectAssessment?:Record<string,any>;initialProject?:Record<string,any>;monthlyStrategy?:Record<string,any>;monitoringPilot?:Record<string,any>;evidenceGaps?:string[]};
  format?:'executive'|'comprehensive'; consultant?:string; period?:string; history?:string[];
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
  return (a.optimizationPlan?.businessOpportunities??a.optimizationPlan?.opportunities??[]).slice(0,3).map(o=>`<article><h3>${esc(o.problem)}</h3><p>${esc(o.status)} | ${esc(o.priority)} priority | ${esc(o.confidence)} confidence | ${esc(o.difficulty)} difficulty</p><p>${esc(o.why)}</p><p><b>Exact work:</b> ${esc(o.work)}</p><p><b>Required:</b> ${esc((o.required??[]).join('; '))}</p><a href="${esc(publicUrl(o.page))}">${esc(o.page)}</a>${list((o.evidence??[]).map((e:Record<string,any>)=>e.excerpt))}${(o.materials??[]).map((m:Record<string,any>)=>'<p><b>Proposed '+esc(m.kind)+'</b></p><p>'+esc(m.content)+'</p>').join('')}</article>`).join('');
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
  if(a.format==='executive') return executiveHtml(a);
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
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${esc(a.title)}</title>
    <style>@page{size:Letter;margin:19mm 18mm 21mm}*{box-sizing:border-box}body{font:10.5pt/1.48 Arial,sans-serif;color:#24384c;max-width:740px;margin:auto;overflow-wrap:anywhere}
    header{border-top:6px solid #163a56;border-bottom:1px solid #9aaabb;padding:16px 0}small{color:#46617a;font-weight:bold;text-transform:uppercase;letter-spacing:.07em}
    h1{font-size:27pt;line-height:1.12;margin:14px 0}h2{font-size:15pt;margin:22px 0 8px;color:#183750;break-after:avoid}h3{margin:3px 0;font-size:12pt}p{white-space:pre-line;margin:6px 0}
    @media print{details::details-content{display:block}details>*{display:block}}article,tr{break-inside:avoid}article{padding:12px 0;border-top:1px solid #d2dbe2}a{color:#215677;font-size:9pt}li{margin-bottom:4px}
    table{width:100%;border-collapse:collapse}th,td{padding:5px;text-align:left;border-bottom:1px solid #cad6de}th{background:#eef3f6}</style>
    <header><small>PRISM &nbsp; / &nbsp; ${esc(a.date.slice(0,10))}</small><h1>${esc(a.title)}</h1><b>${esc(a.business)}</b> · ${esc(a.website)}</header>
    <h2>Executive summary</h2><p>${esc(a.summary)}</p>
    <h2>Assessment measures</h2><p>Technical readiness index: ${a.technical ?? 'Unavailable'} · ${a.pages} pages observed${a.auditDate ? ' · '+esc(a.auditDate) : ''}</p>
    <p>AI visibility index: ${a.visibility ?? 'Unavailable'} · ${a.count} completed observations${a.count>0 && a.count<10 ? ' · Preliminary sample' : ''}</p>
    <p>${esc(metricText(sampleMetrics(a.samples)))}. ${esc(observationText(sampleMetrics(a.samples)))} ${esc(metricText(sampleMetrics(a.samples),'mention'))}. ${esc(metricText(sampleMetrics(a.samples),'citation'))}.</p>
    <p>${esc(outcomeText(a.samples))}</p>
    ${groups.size ? '<table><thead><tr><th>Provider / model / channel</th><th>Mentions</th><th>Recommendations</th><th>Citations</th></tr></thead><tbody>'+Array.from(groups,([k,g])=>{const m=sampleMetrics(g);return '<tr><td>'+esc(k)+'</td><td>'+m.mentions+'/'+m.count+'</td><td>'+m.recommendations+'/'+m.recommendationDenominator+'</td><td>'+m.citations+'/'+m.count+'</td></tr>';}).join('')+'</tbody></table><h2>Customer-intent queries</h2>'+list([...new Set(a.samples.map(s=>s.prompt))]) : ''}
    ${a.count ? '<h2>Search evidence</h2>'+a.samples.map(s=>'<article><small>'+esc(s.source)+' · '+esc(s.provider)+' · '+esc(s.date)+'</small><h3>'+esc(s.prompt)+'</h3><p>'+esc(s.excerpt || 'No verified business mention recorded.')+'</p>'+s.urls.map(u=>'<div><a href="'+esc(publicUrl(u))+'">'+esc(u)+'</a></div>').join('')+'</article>').join('')+'<h2>Competitor observations</h2>'+(a.competitors.length ? list(a.competitors) : '<p>No eligible peer comparisons available.</p>') : ''}
    <h2>Website evidence and priorities</h2>${findings || '<p>No website findings available.</p>'}
    <h2>Proposed implementation plan</h2><p>${esc(a.plan)}</p>${implementationHtml(a)}${serviceStrategyHtml(a)}
    ${a.delivered.length ? '<h2>Recorded deliverables</h2>'+list(a.delivered) : ''}
    ${a.period?'<h2>Reporting period</h2><p>'+esc(a.period)+'</p><h2>Comparable baseline observations</h2>'+list(a.history??['No comparable historical observations available.']):''}
    <h2>Methodology and limitations</h2><p>Prism proprietary assessment indices summarize sampled observations; they are not rankings. Website accessibility alone cannot establish indexing. Search responses vary by query, provider, configuration and date. API measurements can differ from consumer product results. No rankings or recommendations are guaranteed.</p>${list(a.limitations)}<p>${esc(a.consultant)}</p></html>`;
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
function executiveHtml(a:Assessment) {
  const distinct=priorityFindings(a.findings),priorities=distinct.slice(0,3), n=a.samples.length;
  const metrics=sampleMetrics(a.samples),recommended=metrics.recommendations,denominator=metrics.recommendationDenominator;
  const pct=(value:number,total:number)=>total?Math.round(100*value/total):0;
  const host=(()=>{try{return new URL(a.website).hostname.replace(/^www\./,'');}catch{return a.business;}})();
  const peers=(a.competitorMetrics??[]).filter(c=>c.count===n&&n>0&&(c.recommendationDenominator??c.count)===denominator&&c.comparableRecommendations!==false).sort((x,y)=>y.recommendations-x.recommendations||x.name.localeCompare(y.name)).slice(0,3);
  const bars=[{name:a.business,count:n,recommendations:recommended,recommendationDenominator:denominator},...peers];
  const cards=(items:Observation[],offset=0)=>items.map((f,i)=>{const o=a.optimizationPlan?.opportunities.find(o=>o.page===f.urls[0]&&o.problem.startsWith(f.label+':'));const b=o?{title:f.label,why:o.why,work:o.work}:businessFinding(f);return '<article><h3>'+esc((i+offset+1)+'. '+b.title)+'</h3><p>'+esc(b.why)+'</p><p><b>Proposed work:</b> '+esc(b.work)+'</p><a class="caption" href="'+esc(publicUrl(f.urls[0]))+'">Supported website evidence | '+esc(f.severity)+' priority</a></article>';}).join('');
  const leadPriority=!n&&priorities.length>1;

  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${esc(a.title)}</title><style>
    @page{size:Letter;margin:17mm 18mm 19mm}*{box-sizing:border-box}body{margin:0;background:white;color:#334155;font:11pt/1.5 Arial,sans-serif}
    header{border-top:7px solid #132c49;padding:17px 0 14px;border-bottom:1px solid #d9e2ec}small,.eyebrow{font-size:8.5pt;color:#64748b;letter-spacing:.1em;text-transform:uppercase}h1{font-size:27pt;line-height:1.15;color:#132c49;margin:12px 0 10px}h2{font-size:14pt;color:#132c49;margin:22px 0 9px;break-after:avoid}h3{font-size:12pt;color:#132c49;margin:0 0 6px}p{margin:7px 0;white-space:pre-line;overflow-wrap:anywhere}a{color:#24577d;text-decoration:none}.metrics{display:flex;gap:16px;margin:22px 0}.metric{flex:1;background:#f1f5f9;padding:17px;border-radius:5px}.value{font-size:29pt;color:#132c49;line-height:1.3;font-weight:700}.caption{font-size:9pt;color:#64748b}.bar-row{margin:12px 0;break-inside:avoid}.bar-label{display:flex;justify-content:space-between;gap:15px;font-size:10pt}.track{height:10px;background:#e5ebf1;border-radius:3px;margin-top:5px}.fill{height:10px;background:#365d80;border-radius:3px}.second{break-before:page;padding-top:8px}article{break-inside:avoid;padding:13px 0;border-bottom:1px solid #d9e2ec}article p{font-size:10.5pt}.method{font-size:9pt;color:#64748b}.contact{border-top:2px solid #132c49;padding-top:9px;margin-top:18px}section{break-inside:auto}ul{padding-left:20px}li{margin:4px 0}@media screen{html{background:#e8edf2}body{max-width:816px;margin:24px auto;padding:64px 68px;box-shadow:0 4px 24px #132c4915}.second{border-top:1px solid #d9e2ec;margin-top:35px;padding-top:28px}}
    </style><header><small>PRISM / ${n?'Executive AI search assessment':'Website assessment - visibility not measured'}</small><h1>${esc(a.business)}</h1><a href="${esc(publicUrl(a.website))}">${esc(host)}</a><p class="caption">Assessed ${esc(a.date.slice(0,10))}</p></header>
    <h2>Executive summary</h2><p>${esc(a.summary)}</p>
    <div class="metrics"><div class="metric"><span class="eyebrow">Website readiness</span><div class="value">${a.technical==null?'Unavailable':a.technical+'<span style="font-size:13pt"> / 100</span>'}</div><div class="caption">${a.pages} pages assessed${a.auditDate?' | '+esc(a.auditDate.slice(0,10)):''}</div></div><div class="metric"><span class="eyebrow">AI recommendation rate</span><div class="value">${n?(denominator?pct(recommended,denominator)+'%':metrics.informationalCount===n?'Informational only':'Uncertain'):'Not measured'}</div><div class="caption">${n?recommended+' recommendations / '+denominator+' classifiable searches'+(n<10?' | preliminary sample':''):'AI search visibility has not been measured.'}</div></div></div>
    ${n?'<p>'+esc(metricText(metrics))+'. '+esc(observationText(metrics))+' '+esc(metricText(metrics,'mention'))+'. '+esc(metricText(metrics,'citation'))+'.</p>':''}
    ${n?'<p>'+esc(outcomeText(a.samples))+'</p>':''}
    ${n?`<h2>Comparable competitor observations</h2>${peers.length?bars.map(c=>`<div class="bar-row"><div class="bar-label"><span>${esc(c.name)}</span><b>${pct(c.recommendations,c.recommendationDenominator??c.count)}% (${c.recommendations}/${c.recommendationDenominator??c.count})</b></div><div class="track"><div class="fill" style="width:${pct(c.recommendations,c.recommendationDenominator??c.count)}%"></div></div></div>`).join(''):'<p>No competitors with the same eligible and classifiable response sample are available for comparison.</p>'}<p class="caption">Comparison uses the same customer questions and classifiable responses; recommendation denominators are shown for each business. ${n} completed observations; ${new Set(a.samples.map(s=>s.prompt)).size} distinct questions. Visibility index ${a.visibility??'unavailable'}/100 is a secondary proprietary summary.</p>`:'<h2>Website assessment only</h2><p>This assessment covers the sampled website pages. Confirm services and location, then approve a search measurement to assess AI recommendations.</p>'}
    <h2>Website assessment</h2><p>${priorities.length?'Top '+priorities.length+' of '+distinct.length+' evidence-supported priorities follow. Review scope before implementation.':'No verified improvement priorities with supporting website sources were established. Review uncertain findings before proposing implementation.'}</p><p class="caption">The readiness index summarizes website checks; it does not establish search indexing or AI recommendations. Detailed evidence and uncertain findings remain in the comprehensive assessment.</p>
    ${leadPriority?'<h2>First implementation priority</h2>'+cards(priorities.slice(0,1)):''}
    <section class="${priorities.length?'second':'closing'}"><small>PRISM / Implementation priorities</small><h2>${leadPriority?'Further supported opportunities':'Highest-priority supported opportunities'}</h2>${priorities.length?cards(leadPriority?priorities.slice(1):priorities,leadPriority?1:0):'<p>Further verification is required before recommending implementation work.</p>'}

    <h2>Proposed implementation</h2><p>${esc(a.plan)}</p>${implementationHtml(a)}${serviceStrategyHtml(a)}
    ${a.period?'<p class="caption">Reporting period: '+esc(a.period)+'</p>':''}
    <h2>Methodology and limitations</h2><p class="method">Website findings reflect sampled public pages. Only completed searches matching confirmed services and location contribute to recommendation rates; unsuccessful or ineligible requests are excluded. API responses can differ from consumer products and vary by question, model and date. Small samples are preliminary. No rankings, recommendations or revenue increases are guaranteed.</p><div class="contact"><b>Consultant contact</b><p>${esc(a.consultant||'Consultant contact not supplied. Add contact information before sharing this assessment.')}</p></div></section></html>`;
}
export async function renderPdf(assessment: Assessment) {
  const browser = await chromium.launch({headless:true, executablePath:process.env.PRISM_CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({javaScriptEnabled:false, offline:true});
    await page.setContent(reportHtml(assessment).replace(/<details(?: open)?>/g,'<details open>'));
    return await page.pdf({preferCSSPageSize:true, printBackground:true, displayHeaderFooter:true,
      headerTemplate:'<span></span>', footerTemplate:'<div style="font:9px Arial;width:100%;margin:0 18mm;color:#41546a">PRISM &nbsp; · &nbsp; Assessment &nbsp; | &nbsp; <span class="pageNumber"></span> / <span class="totalPages"></span></div>'});
  } finally { await browser.close(); }
}
