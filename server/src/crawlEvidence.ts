import type {RenderValidation} from './renderValidation.js';
import {consolidateFindings} from '../../src/findings.js';
import * as cheerio from 'cheerio';
import { scopedUrl, type CrawlResponse } from './crawlNetwork.js';

const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
const unique = (items: string[]) => [...new Set(items.filter(Boolean))];
export const topics = {
  services: /\b(services?|offerings?|solutions?|installation|replacement|repair)\b/i,
  locations: /\b(service areas?|serving|locations?|areas we serve)\b/i,
  projects: /\b(projects?|portfolios?|our work)\b/i,
  cases: /\bcase stud(?:y|ies)\b/i,
  questions: /\?|\b(?:FAQ|frequently asked questions)\b/i,
  expertise: /\b(certified|certifications?|licensed|accredited|experience|credentials?)\b/i
};

export function inspectPage(url: string, response: CrawlResponse, html: string, rendered: boolean) {
  const $ = cheerio.load(html);
  const tags = (selector: string) => $(selector).map((_, el) => clean($(el).text()).slice(0, 500)).get();
  const meta = (name: string) => $('meta[name]').filter((_, el) => $(el).attr('name')?.toLowerCase() === name)
    .map((_, el) => $(el).attr('content') || '').get().join(', ');
  let base = url;
  try { base = new URL($('base[href]').first().attr('href') || url, url).href; } catch {}
  $('[hidden],[aria-hidden="true"]').remove();
  $('[style]').each((_,el)=>{if(/display\s*:\s*none|visibility\s*:\s*hidden/i.test($(el).attr('style')??''))$(el).remove();});
  const links = new Set<string>();
  const externalLinks = new Set<string>();
  const mail: string[] = [], phone: string[] = [];
  $('a[href]').each((_, el) => {
    const href = $(el).attr('href')!.trim();
    if (/^mailto:/i.test(href)) mail.push(href.slice(7).split('?')[0]);
    else if (/^tel:/i.test(href)) phone.push(href.slice(4));
    else if (links.size < 500) {
      try { links.add(scopedUrl(href, base, url)); } catch {
        try{const target=new URL(href,base);if(/^https?:$/.test(target.protocol)&&!target.username&&!target.password&&externalLinks.size<100)externalLinks.add(target.href);}catch{}
      }
    }
  });
  let canonical = $('link[rel~="canonical" i]').first().attr('href') || '';
  try { if (canonical) canonical = new URL(canonical, base).href; } catch { canonical = ''; }
  const structuredData: Record<string, unknown>[] = [];
  let invalidJsonLd = 0;
  $('script[type="application/ld+json" i]').each((_, el) => {
    try {
      const pending: unknown[] = [JSON.parse($(el).text())];
      while (pending.length && structuredData.length < 100) {
        const value = pending.pop();
        if (!value || typeof value !== 'object') continue;
        if (Array.isArray(value)) { for (const entry of value) pending.push(entry); continue; }
        const node = value as Record<string, unknown>;
        if (typeof node['@type'] === 'string' || Array.isArray(node['@type'])) structuredData.push(node);
        if (Array.isArray(node['@graph'])) pending.push(node['@graph']);
      }
    } catch { invalidJsonLd++; }
  });
  const scriptShell = $('script[src],script[type="module"],#root,#app,#__next').length > 0;
  $('script,style,noscript,template,head > script,[hidden],[aria-hidden="true"]').remove();
  const text = clean($('body').text()).slice(0, 24000);
  const headings = $('h1,h2,h3,h4,h5,h6').map((_, el) => ({level: el.tagName, text: clean($(el).text()).slice(0,500)})).get();
  const excerpts = tags('h1,h2,h3,h4,h5,h6,p,dt,summary,address');
  const signals = Object.fromEntries(Object.entries(topics).map(([key, pattern]) =>
    [key, unique(excerpts.filter(s => pattern.test(s))).slice(0, 8)])) as Record<keyof typeof topics, string[]>;
  const name = structuredData.find(n => /organization|business|corporation|contractor|store|professionalservice/i.test(String(n['@type'])) && typeof n.name === 'string')?.name;
  return {
    url, status: response.status, httpAvailable:response.status===200,sourceCharacters:text.length,renderingValidation:undefined as RenderValidation|undefined, rendered, scriptShell, text, title: tags('title')[0] || '',
    description: meta('description'), robots: meta('robots'), googlebot: meta('googlebot'), bingbot: meta('bingbot'),
    xRobotsTag: Array.isArray(response.headers['x-robots-tag'])?response.headers['x-robots-tag'].join('\n'):String(response.headers['x-robots-tag'] || ''), headings, h1: tags('h1'), canonical,
    structuredData, invalidJsonLd, links: [...links], externalLinks:[...externalLinks], signals,
    companyName: typeof name === 'string' ? name : $('meta[property="og:site_name"]').first().attr('content') || '',
    contactEmails: unique([...mail, ...(text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g) || [])]),
    phones: unique([...phone, ...(text.match(/(?:\+1[ .-]?)?(?:\(\d{3}\)|\b\d{3})[ .-]\d{3}[ .-]\d{4}\b/g) || [])])
  };
}

export type Page = ReturnType<typeof inspectPage> & {
  sourceIndexDirectives?:Pick<ReturnType<typeof inspectPage>,'robots'|'googlebot'|'bingbot'|'xRobotsTag'|'canonical'>;
};
export type Status = 'Pass' | 'Confirmed issue' | 'Improvement opportunity' | 'Needs review' | 'Not applicable' | 'Not tested';
export type Evidence = {url: string; excerpt: string; observedAt: string; confidence: 'high' | 'medium'};
export type Finding = {key: string; label: string; status: Status; severity: 'medium'|'info'; detail: string;
  recommendation: string; urls: string[]; evidence: Evidence[]};

export function finding(key: string, label: string, status: Status, evidence: Evidence[], recommendation: string): Finding {
  return {key, label, status, evidence, severity: status === 'Confirmed issue' ? 'medium' : 'info',
    detail: evidence[0].excerpt, urls: unique(evidence.map(e => e.url)), recommendation};
}

export function pageChecks(p: Page, observedAt: string) {
  const checks: Finding[] = [];
  const add = (key: string, label: string, status: Status, excerpt: string, recommendation: string) =>
    checks.push(finding(key, label, status, [{url: p.url, observedAt, excerpt: excerpt.slice(0,600),
      confidence: status === 'Needs review' ? 'medium' : 'high'}], recommendation));
  add('http','HTTP availability','Pass', 'HTTP ' + p.status, '');
  add('title','Page title', p.title ? 'Pass' : 'Confirmed issue', p.title || 'No nonempty title in inspected HTML.', 'Provide a descriptive page title.');
  add('headings','Heading structure', p.h1.length && p.h1[0] ? 'Pass' : 'Needs review', p.h1.join(' | ') || 'No nonempty H1 in inspected HTML.', 'Review the main heading and section hierarchy.');
  add('meta','Meta description',p.description ? 'Pass' : 'Needs review',p.description || 'No meta description observed.', 'Review the page summary for search snippets.');
  add('schema','Typed JSON-LD entities',p.structuredData.length ? 'Pass' : 'Needs review',
    p.structuredData.map(n => String(n['@type'])).join(', ') || 'No parseable typed JSON-LD entity observed.', 'Verify that machine-readable details accurately describe the business.');
  add('identity','Public business identity',p.companyName ? 'Pass' : 'Needs review',p.companyName || 'No business name identified in organization markup or site-name metadata.', 'Confirm business identity against the visible page.');
  add('contacts','Public contact details',p.contactEmails.length || p.phones.length ? 'Pass' : 'Needs review',
    [...p.contactEmails,...p.phones].join(', ') || 'No public email or phone detected on this page.', 'Verify public contact details on the contact page.');
  add('canonical','Canonical URL',p.canonical ? 'Pass' : 'Needs review', p.canonical || 'No resolved canonical URL observed.', 'Review the preferred URL for this page.');
  const directives = [p.robots,p.xRobotsTag,p.googlebot,p.bingbot].filter(Boolean).join(' | ');
  add('indexability','Indexing directives', /\b(noindex|none)\b/i.test(directives) ? 'Needs review' : 'Pass',
    directives || 'No explicit indexing restriction observed in inspected meta tags or response headers.', 'Confirm that indexing directives match publication intent.');
  for (const key of Object.keys(topics) as (keyof typeof topics)[]) {
    const signals = p.signals[key];
    add(key, {services:'Service offerings',locations:'Service locations',projects:'Project documentation',cases:'Case studies',
      questions:'Customer questions',expertise:'Business expertise'}[key], signals.some(s=>s.length>=60) ? 'Pass' : 'Needs review',
      signals[0] || 'No matching passage observed on this page. Absence on a sampled page does not establish a business deficiency.',
      signals.some(s=>s.length>=60) ? '' : 'Analyze saved website content to assess relevance and usefulness. Optional content is not a requirement.');
  }
  if(p.invalidJsonLd) add('invalid-schema','Invalid structured data','Confirmed issue',p.invalidJsonLd+' JSON-LD block(s) could not be parsed.','Correct the JSON syntax in the affected JSON-LD blocks and validate against the visible page.');
  add('internal-links','Internal navigation',p.links.length?'Pass':'Needs review',p.links.length+' same-site links observed.','Review whether visitors can reach relevant service and contact pages.');
  return checks;
}

// Upgrade saved crawl evidence without refetching pages or losing robots/sitemap checks.
export function refreshedFindings(raw:Record<string,any>,observedAt=new Date().toISOString()){
  if(raw.analysis)return consolidateFindings(raw.findings??[]);
  const pages=(raw.pages??[]).filter((p:Page)=>p.signals&&p.h1&&p.structuredData&&p.links);
  if(!pages.length)return consolidateFindings(raw.findings??[]);
  const checks=pages.flatMap((p:Page)=>pageChecks(p,observedAt)),keys=new Set(checks.map((f:Finding)=>f.key));
  return consolidateFindings([...(raw.findings??[]).filter((f:Finding)=>!keys.has(f.key)),...checks]);
}
