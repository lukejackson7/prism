import { chromium } from 'playwright';

export type Observation = {
  label: string; detail: string; status: string; severity: string;
  recommendation: string; urls: string[]; excerpts: string[];
};
export type Sample = {
  provider: string; model: string; prompt: string; configuration: string;
  mentioned: boolean; recommended: boolean; cited: boolean;
  excerpt: string; urls: string[]; source: string; date: string;
};
export type Assessment = {
  format?:'executive'|'comprehensive'; consultant?:string; period?:string; history?:string[];
  business: string; website: string; date: string; title: string; summary: string;
  plan: string; pages: number; technical: number | null; auditDate: string;
  visibility: number | null; count: number; samples: Sample[];
  findings: Observation[]; limitations: string[]; delivered: string[]; competitors:string[];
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
export function reportHtml(a: Assessment) {
  if(a.format==='executive') return executiveHtml(a);
  const groups = new Map<string, Sample[]>();
  for (const s of a.samples) {
    const key = [s.provider,s.model,s.source].filter(Boolean).join(' / ');
    groups.set(key,[...(groups.get(key) ?? []),s]);
  }
  const findings = a.findings.map(f => `<article><small>${esc(f.severity)} · ${esc(f.status)}</small>
    <h3>${esc(f.label)}</h3><p>${esc(f.detail)}</p>${f.excerpts.length ? list(f.excerpts) : ''}
    ${f.urls.map(u=>`<div><a href="${esc(publicUrl(u))}">${esc(u)}</a></div>`).join('')}
    ${f.recommendation ? '<p><b>Next step</b> '+esc(f.recommendation)+'</p>' : ''}</article>`).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${esc(a.title)}</title>
    <style>@page{size:Letter;margin:19mm 18mm 21mm}*{box-sizing:border-box}body{font:10.5pt/1.48 Arial,sans-serif;color:#24384c;max-width:740px;margin:auto;overflow-wrap:anywhere}
    header{border-top:6px solid #163a56;border-bottom:1px solid #9aaabb;padding:16px 0}small{color:#46617a;font-weight:bold;text-transform:uppercase;letter-spacing:.07em}
    h1{font-size:27pt;line-height:1.12;margin:14px 0}h2{font-size:15pt;margin:22px 0 8px;color:#183750;break-after:avoid}h3{margin:3px 0;font-size:12pt}p{white-space:pre-line;margin:6px 0}
    article,tr{break-inside:avoid}article{padding:12px 0;border-top:1px solid #d2dbe2}a{color:#215677;font-size:9pt}li{margin-bottom:4px}
    table{width:100%;border-collapse:collapse}th,td{padding:5px;text-align:left;border-bottom:1px solid #cad6de}th{background:#eef3f6}</style>
    <header><small>PRISM &nbsp; / &nbsp; ${esc(a.date.slice(0,10))}</small><h1>${esc(a.title)}</h1><b>${esc(a.business)}</b> · ${esc(a.website)}</header>
    <h2>Executive summary</h2><p>${esc(a.summary)}</p>
    <h2>Assessment measures</h2><p>Technical readiness index: ${a.technical ?? 'Unavailable'} · ${a.pages} pages observed${a.auditDate ? ' · '+esc(a.auditDate) : ''}</p>
    <p>AI visibility index: ${a.visibility ?? 'Unavailable'} · ${a.count} eligible responses${a.count>0 && a.count<10 ? ' · Preliminary sample' : ''}</p>
    ${groups.size ? '<table><thead><tr><th>Provider / model / channel</th><th>Mentions</th><th>Recommendations</th><th>Citations</th></tr></thead><tbody>'+Array.from(groups,([k,g])=>'<tr><td>'+esc(k)+'</td>'+(['mentioned','recommended','cited'] as const).map(f=>'<td>'+g.filter(s=>s[f]).length+'/'+g.length+'</td>').join('')+'</tr>').join('')+'</tbody></table><h2>Customer-intent queries</h2>'+list([...new Set(a.samples.map(s=>s.prompt))]) : ''}
    ${a.count ? '<h2>Search evidence</h2>'+a.samples.map(s=>'<article><small>'+esc(s.source)+' · '+esc(s.provider)+' · '+esc(s.date)+'</small><h3>'+esc(s.prompt)+'</h3><p>'+esc(s.excerpt || 'No verified business mention recorded.')+'</p>'+s.urls.map(u=>'<div><a href="'+esc(publicUrl(u))+'">'+esc(u)+'</a></div>').join('')+'</article>').join('')+'<h2>Competitor observations</h2>'+(a.competitors.length ? list(a.competitors) : '<p>No eligible peer comparisons available.</p>') : ''}
    <h2>Website evidence and priorities</h2>${findings || '<p>No website findings available.</p>'}
    <h2>Proposed implementation plan</h2><p>${esc(a.plan)}</p>
    ${a.delivered.length ? '<h2>Recorded deliverables</h2>'+list(a.delivered) : ''}
    ${a.period?'<h2>Reporting period</h2><p>'+esc(a.period)+'</p><h2>Comparable baseline observations</h2>'+list(a.history??['No comparable historical observations available.']):''}
    <h2>Methodology and limitations</h2><p>Prism proprietary assessment indices summarize sampled observations; they are not rankings. Website accessibility alone cannot establish indexing. Search responses vary by query, provider, configuration and date. API measurements can differ from consumer product results. No rankings or recommendations are guaranteed.</p>${list(a.limitations)}<p>${esc(a.consultant)}</p></html>`;
}
function executiveHtml(a:Assessment) {
  const cut=(s:string,n:number)=>s.length>n?s.slice(0,n-3)+'...':s;
  const groups=new Map<string,Sample[]>();
  for(const s of a.samples){const k=s.source+' / '+s.provider;groups.set(k,[...(groups.get(k)??[]),s]);}
  const rate=(g:Sample[],k:'mentioned'|'recommended'|'cited')=>g.filter(s=>s[k]).length+'/'+g.length+' ('+Math.round(100*g.filter(s=>s[k]).length/g.length)+'%)';
  const priorities=a.findings.filter(f=>f.recommendation).slice(0,3);
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${esc(a.title)}</title><style>
    @page{size:Letter;margin:16mm 17mm 19mm}*{box-sizing:border-box}body{margin:0;color:#24384c;font:9.5pt/1.3 Arial,sans-serif;overflow-wrap:anywhere}
    header{border-top:7px solid #163a56;padding:10px 0;border-bottom:1px solid #cdd8e1}small{color:#486579;letter-spacing:.08em}h1{font-size:22pt;line-height:1.1;margin:10px 0}h2{font-size:12pt;color:#163a56;margin:11px 0 6px}h3{font-size:11pt;margin:4px 0}p{margin:6px 0;white-space:pre-line}section{break-before:page}article,tr{break-inside:avoid}article{border-left:3px solid #7f9eae;padding:3px 9px;margin:7px 0}table{width:100%;border-collapse:collapse;font-size:9pt}td,th{text-align:left;border-bottom:1px solid #d8e1e8;padding:4px 3px}.cards{display:flex;gap:12px;margin:12px 0}.card{background:#eef3f6;padding:9px;flex:1}.score{font-size:21pt;color:#163a56;font-weight:bold}a{color:#215677;font-size:8pt}li{margin:4px 0}</style>
    <header><small>PRISM / EXECUTIVE ASSESSMENT / ${esc(a.date.slice(0,10))}</small><h1>${esc(cut(a.business,110))}</h1><p>${esc(cut(a.website,140))}</p></header>
    <p>${esc(cut(a.summary,450))}</p><div class="cards"><div class="card">Technical readiness<div class="score">${a.technical??'N/A'}</div>${a.pages} pages observed</div><div class="card">Observed AI visibility<div class="score">${a.visibility??'N/A'}</div>${a.count} eligible responses${a.count>0&&a.count<10?' / preliminary':''}</div></div>
    <h2>Provider observations</h2>${groups.size?'<table><tr><th>Channel / provider</th><th>Mention rate</th><th>Recommendation rate</th><th>Citation rate</th></tr>'+[...groups].slice(0,12).map(([k,g])=>'<tr><td>'+esc(k)+'</td><td>'+rate(g,'mentioned')+'</td><td>'+rate(g,'recommended')+'</td><td>'+rate(g,'cited')+'</td></tr>').join('')+'</table>':'<p>AI search visibility has not been measured.</p>'}
    <h2>Comparable competitor observations</h2>${a.competitors.length?list(a.competitors.slice(0,3).map(s=>cut(s,150))):'<p>No eligible competitor observations available.</p>'}
    <h2>Assessment coverage</h2><p>Website: ${a.pages} sampled pages${a.auditDate?' / '+esc(a.auditDate.slice(0,10)):''}. Search: ${new Set(a.samples.map(s=>s.prompt)).size} distinct queries. API and consumer measurements are separate samples.</p>
    <section><small>PRISM / PRIORITIES AND NEXT STEPS</small><h2>Three most important actionable findings</h2>${priorities.length?priorities.map(f=>'<article><h3>'+esc(cut(f.label,120))+'</h3><p>'+esc(cut(f.detail,180))+'</p><p><b>Improve:</b> '+esc(cut(f.recommendation,180))+'</p>'+(f.urls[0]?'<a href="'+esc(publicUrl(f.urls[0]))+'">'+esc(cut(f.urls[0],100))+'</a>':'')+'</article>').join(''):'<p>No confirmed actionable website findings available. Agree on further evidence gathering.</p>'}
    <h2>Recommended next steps</h2><p>${esc(cut(a.plan,a.period?220:350))}</p>
    ${a.period?'<h2>Work completed / '+esc(a.period)+'</h2>'+list(a.delivered.slice(0,2).map(s=>cut(s,120)))+'<p>'+esc(cut((a.history??[]).join('\n')||'No comparable baseline observations available.',240))+'</p>':''}
    <h2>Methodology and limitations</h2><p>Prism proprietary indices summarize sampled evidence, not rankings: visibility weights recommendations 50%, mentions 30%, citations 20%. Only relevant completed search observations are eligible. Small samples are preliminary; provider availability is not scored as zero. Website accessibility does not prove indexing. Results vary by prompt, provider, model and date. No AI rankings or recommendations are guaranteed.</p><p>${esc(cut(a.limitations.join(' '),250))}</p>
    <h2>Consultant contact</h2><p>${esc(cut(a.consultant||'Contact your consultant for implementation scope and next steps.',300))}</p></section></html>`;
}
export async function renderPdf(assessment: Assessment) {
  const browser = await chromium.launch({headless:true, executablePath:process.env.PRISM_CHROMIUM_PATH || undefined});
  try {
    const page = await browser.newPage({javaScriptEnabled:false, offline:true});
    await page.setContent(reportHtml(assessment));
    return await page.pdf({preferCSSPageSize:true, printBackground:true, displayHeaderFooter:true,
      headerTemplate:'<span></span>', footerTemplate:'<div style="font:9px Arial;width:100%;margin:0 18mm;color:#41546a">PRISM &nbsp; · &nbsp; Assessment &nbsp; | &nbsp; <span class="pageNumber"></span> / <span class="totalPages"></span></div>'});
  } finally { await browser.close(); }
}
