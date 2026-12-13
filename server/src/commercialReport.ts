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
    <style>@page{size:A4;margin:19mm 18mm 21mm}*{box-sizing:border-box}body{font:10.5pt/1.48 Arial,sans-serif;color:#24384c;max-width:740px;margin:auto;overflow-wrap:anywhere}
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
    <h2>Methodology and limitations</h2><p>Prism assessment indices summarize sampled observations. Website accessibility alone cannot establish indexing. Search responses vary by query, provider, configuration and date. API measurements can differ from consumer product results.</p>${list(a.limitations)}</html>`;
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
