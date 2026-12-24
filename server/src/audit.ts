import {renderingSuspicious} from './renderValidation.js';
import {commercialPageCategory,commercialPageScore} from './pageSelection.js';
import {assessmentCoverage} from './assessmentCoverage.js';
import {inspectProviderAccessibility,type ProviderAccessibility} from './providerAccessibility.js';
import {consolidateFindings} from '../../src/findings.js';
import * as cheerio from 'cheerio';
import robotsParser from 'robots-parser';
import { renderShell } from './crawlBrowser.js';
import { inspectPage, pageChecks, finding, type Page, type Finding } from './crawlEvidence.js';
import { normalizeWebsite, pinnedRequest, scopedUrl, agentName, type Transport } from './crawlNetwork.js';
export { normalizeWebsite };

type Options = {maxPages?: number; timeout?: number; delay?: number; verification?:boolean; cachedPages?:Page[]};
const bounded = (n: unknown, fallback: number, min: number, max: number) =>
  Number.isFinite(Number(n)) ? Math.min(max, Math.max(min, Math.floor(Number(n)))) : fallback;
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const redirect = (status: number) => [301,302,303,307,308].includes(status);
const message = (error: unknown) => error instanceof Error ? error.message : String(error);
const priority = (url: string) => /\b(service|repair|spring|opener|emergency|pricing|estimate|warranty|solution|location|about|contact|request|book|coverage|areas-we-serve|portfolio|project|case-stud|faq|our-work|team|expertise)/i.test(new URL(url).pathname) ? 0 : 1;

export function auditSite(url: string, options: Options = {}) {
  return crawl(url, options, pinnedRequest, renderShell);
}

export async function crawl(raw: string, options: Options, transport: Transport, render: (page:Parameters<typeof renderShell>[0],deadline:number,read:Parameters<typeof renderShell>[2])=>Promise<string|Awaited<ReturnType<typeof renderShell>>> = renderShell) {
  const root = normalizeWebsite(raw);
  const maxPages = bounded(options.maxPages ?? process.env.CRAWL_MAX_PAGES, 10, 1, 15);
  const timeout = bounded(options.timeout ?? process.env.CRAWL_TIMEOUT_MS, 12000, 100, 30000);
  const delay = bounded(options.delay ?? process.env.CRAWL_DELAY_MS, 350, 0, 10000);
  const requestLimit = 12 + maxPages * 4;
  const deadline = Date.now() + 90000;
  let requests = 0, lastRequest = 0, minDelay = delay, renders = 0;
  const pages:Page[]=options.cachedPages?[...options.cachedPages]:[];
  const findings: Finding[] = pages.flatMap(p=>pageChecks(p,new Date().toISOString())), failures: string[] = [];
  const observedAt = new Date().toISOString();
  const providerAccessibility:ProviderAccessibility[]=[];
  const evidence = (url: string, excerpt: string) => ({url, excerpt, observedAt, confidence: 'high' as const});
  async function fetchOne(url: string) {
    if (++requests > requestLimit) throw new Error('Request limit reached');
    const wait = Math.max(0, lastRequest + minDelay - Date.now());
    if (Date.now() + wait >= deadline) throw new Error('Crawl deadline reached');
    if (wait) await pause(wait);
    lastRequest = Date.now();
    return transport(url, Math.min(timeout, Math.max(1, deadline - lastRequest)));
  }

  async function loadRules(origin: string) {
    const policyUrl = origin + '/robots.txt';
    let url = policyUrl;
    for (let i = 0; i <= 4; i++) {
      const r = await fetchOne(url);
      if (redirect(r.status) && r.headers.location) {
        url = scopedUrl(r.headers.location, url, root);
        if (new URL(url).pathname !== '/robots.txt') throw new Error('Unsupported robots.txt redirect');
        continue;
      }
      const absent = r.status === 404 || r.status === 410;
      if (!absent && (r.status !== 200 || /^\s*</.test(r.body))) throw new Error('Unable to verify robots.txt (HTTP ' + r.status + ')');
      const rules = robotsParser(policyUrl, absent ? '' : r.body);
      minDelay = Math.max(minDelay, (rules.getCrawlDelay(agentName) || 0) * 1000);
      return {rules, available: !absent, lines: r.body.split(/\r?\n/), url, status: r.status};
    }
    throw new Error('Robots redirect limit reached');
  }
  const policies = new Map<string, ReturnType<typeof loadRules>>();
  function policy(url: string) {
    const origin = new URL(url).origin;
    if (!policies.has(origin)) policies.set(origin, loadRules(origin));
    return policies.get(origin)!;
  }
  async function recordProviderAccess(url:string,page?:Page,failure?:string){
    const robots=await policy(url).catch(()=>undefined);
    const rows=inspectProviderAccessibility(url,robots,page,failure,observedAt);
    providerAccessibility.push(...rows);
    for(const row of rows){
      findings.push(finding((row.robotsEvidence?'robots-':'provider-')+row.control,row.control+' declared policy',row.status,
        [evidence(robots?.url||url,`${row.declaredRobots} for ${url}; ${row.robotsEvidence?.rule||'No matching rule observed'}. ${row.robotsBehavior}`),
          evidence(url,`${row.limitations} Indexing eligibility: ${row.indexingEligibility}; canonical: ${row.canonical||'not observed'}. ${row.directives?'Observed directives: '+row.directives+'. ':''}${failure||''}`)],
        row.status==='Not applicable'?'Publishing policy is excluded from technical readiness; preserve intentional restrictions.':
          'Reconcile search and retrieval access with owner intent. Verify genuine traffic and indexing separately; require authorization for policy or security changes.'));
    }
  }
  async function read(start: string, visited?: Set<string>) {
    let url = scopedUrl(start, root, root);
    for (let i = 0; i <= 4; i++) {
      if (visited?.has(url)) throw new Error('Previously attempted URL');
      visited?.add(url);
      if ((await policy(url)).rules.isAllowed(url, agentName) === false) throw new Error('Disallowed by robots.txt');
      const response = await fetchOne(url);
      if (!redirect(response.status)) return {...response, url};
      if (!response.headers.location) throw new Error('Missing redirect destination');
      url = scopedUrl(response.headers.location, url, root);
    }
    throw new Error('Redirect limit reached');
  }

  const targets=options.verification?['/services','/service-areas','/locations','/contact','/about'].map(path=>new URL(path,root).href):[];
  for(const page of pages)await recordProviderAccess(page.url,page);
  const queue = new Set([root,...targets,...pages.flatMap(p=>p.links).filter(url=>priority(url)===0)]), visited = new Set<string>(pages.map(p=>p.url));
  const pageSelection:{url:string;category:string;state:string;reason:string}[]=[];
  let candidates = 0;
  while (queue.size && pages.length < maxPages && candidates++ < maxPages * 4 && requests < requestLimit && Date.now() < deadline) {
    const url = [...queue].sort((a,b) => commercialPageScore(a,pages) - commercialPageScore(b,pages)||a.localeCompare(b))[0];
    queue.delete(url);
    if (visited.has(url)) continue;
    if(commercialPageCategory(url)==='equipment'&&pages.filter(p=>commercialPageCategory(p.url)==='equipment').length>=2){
      pageSelection.push({url,category:'equipment',state:'not assessed',reason:'Two equipment/brand pages already sampled; preserve representative commercial coverage.'});continue;
    }
    pageSelection.push({url,category:commercialPageCategory(url),state:'selected',reason:'Category coverage within the existing page/request/deadline budget; fetched content is recorded separately.'});
    try {
      const r = await read(url, visited);
      if (r.status !== 200 || !/^(text\/html|application\/xhtml\+xml)\b/i.test(String(r.headers['content-type'])))
        throw new Error('Expected HTML page, received HTTP ' + r.status + ' ' + (r.headers['content-type'] || ''));
      let p:Page = inspectPage(r.url, r, r.body, false);
      if (/captcha|access denied|verify (?:that )?you are human|checking your browser|just a moment/i.test(p.title + ' ' + p.text.slice(0,180)) && p.text.length < 1500)
        throw new Error('Access challenge detected');
      if (renderingSuspicious(r.body,p.text)) {
        const sourceCharacters=p.text.length;
        try{
          if (++renders > 2) throw new Error('Targeted browser validation cap reached');
          const result = await render(r, Math.min(deadline, Date.now() + timeout), read);
          const html=typeof result==='string'?result:result.html;
          const rendered=inspectPage(r.url,r,html,true);
          rendered.sourceCharacters=sourceCharacters;
          if(typeof result!=='string'){
            rendered.renderingValidation=result.validation;
            const v=result.validation;
            findings.push(finding('visual-rendering','Visible main content',v.status==='passed'?'Pass':v.status==='failed'?'Confirmed issue':'Needs review',
              [evidence(r.url,`HTTP ${r.status}; extractable source ${sourceCharacters} characters; browser visible ${v.visibleCharacters}; main content ${v.mainCharacters}; exposed markup ${v.exposedMarkup}; status ${v.status}. ${v.scope} ${v.errors.join('; ')}`)],
              v.status==='passed'?'':'Priority 1: reproduce this exact URL in a normal browser; inspect console errors, failed scripts/styles and computed visibility of the main content. Restore readable service and contact content, then verify desktop/mobile rendering, main heading, contact links and HTTP status. Save before/after evidence. Cause and impact on AI visibility are unproven.'));
          }else if(rendered.text.length<60&&!rendered.h1.some(Boolean))throw new Error('No substantive rendered content');
          p={...rendered,sourceIndexDirectives:{robots:p.robots,googlebot:p.googlebot,bingbot:p.bingbot,xRobotsTag:p.xRobotsTag,canonical:p.canonical}};
        }catch(error){
          findings.push(finding('visual-rendering','Visible main content','Needs review',[evidence(r.url,`HTTP ${r.status}; extractable source ${sourceCharacters} characters; browser validation unavailable: ${message(error)}`)],'Priority 1: open the exact URL in a normal browser, inspect console/network failures and verify visible main service content. Retest after repair; do not infer a plugin cause or AI visibility impact.'));
        }
      }
      if (!p.text) findings.push(finding('source-content','Extractable source content','Confirmed issue',[evidence(r.url,'HTTP 200 with no extractable main text.')],'Publish readable service content and verify this exact URL in a normal browser.'));
      pages.push(p);
      pageSelection[pageSelection.length-1].state=p.rendered?'fetched; rendered extraction':'fetched; raw extraction';
      findings.push(...pageChecks(p, observedAt));
      for (const link of p.links) {
        if (queue.size < 1000 && !visited.has(link) && !/\.(?:pdf|png|svg|jpg|jpeg|gif|webp|zip|xml|css|js|mp4)$/i.test(new URL(link).pathname)) queue.add(link);
      }
      await recordProviderAccess(r.url,p);
    } catch (error) { pageSelection[pageSelection.length-1].state='fetch failed; not assessed';failures.push(url + ' — ' + message(error)); await recordProviderAccess(url,undefined,message(error)); }
  }
  if (!pages.length) throw new Error('No successfully crawled pages. ' + failures.join(' | '));
  const first = pages[0];
  const robots = await policy(first.url);
  const maps = robots.rules.getSitemaps();
  const candidatesXml = [...new Set([...maps.slice(0, 2), new URL('/sitemap.xml', first.url).href])];
  let sitemapAvailable = false;
  for (const map of candidatesXml) {
    try {
      const r = await read(map);
      const xml = cheerio.load(r.body, {xmlMode: true});
      const element = xml.root().children().first();
      const selector = element.is('urlset') ? 'url' : element.is('sitemapindex') ? 'sitemap' : '';
      const loc = selector && element.children(selector).children('loc').first().text().trim();
      sitemapAvailable = r.status === 200 && !!loc && URL.canParse(loc) && /^https?:$/.test(new URL(loc).protocol);
      findings.push(finding('sitemap','XML sitemap',sitemapAvailable ? 'Pass' : 'Needs review',
        [evidence(r.url, 'HTTP ' + r.status + ' — ' + (loc || 'No recognized sitemap entries observed.'))], 'Verify the published sitemap and listed URLs.'));
      if(sitemapAvailable){
        const entries=element.children('url').children('loc').map((_,el)=>xml(el).text().trim()).get();
        const sampled=pages.filter(p=>entries.includes(p.url));
        const conflicts=sampled.filter(p=>(p.canonical&&p.canonical!==p.url)||/\b(noindex|none)\b/i.test([p.robots,p.googlebot,p.bingbot,p.xRobotsTag].join(' ')));
        findings.push(finding('sitemap-accuracy','XML sitemap accuracy',conflicts.length?'Needs review':'Not tested',
          [evidence(r.url,`${entries.length} URL entries; ${sampled.length} overlap inspected pages; ${conflicts.length} potential canonical/directive conflicts. Child sitemaps, unvisited entries, omissions and lastmod accuracy are not verified.`)],
          'Validate intended canonical, index-eligible successful URLs and truthful lastmod; inspect child sitemaps and missing commercial URLs within scope.'));
      }
      if (sitemapAvailable) break;
    } catch (e) { findings.push(finding('sitemap','XML sitemap','Not tested',[evidence(map,message(e))],'Verify sitemap availability manually.')); }
  }
  // Each successful page receives equal weight. Only conclusive checks enter the denominator.
  const scoringKeys = new Set(['http','title','headings','schema','identity','indexability']);
  const scored = findings.filter(f => scoringKeys.has(f.key) && (f.status === 'Pass' || f.status === 'Confirmed issue'));
  const passed = scored.filter(f => f.status === 'Pass').length;
  const score = Math.round(100 * passed / scored.length);
  return {url: root, score, pages, pageSelection:[...pageSelection,...[...queue].filter(url=>!visited.has(url)).map(url=>({url,category:commercialPageCategory(url),state:'not assessed',reason:'Not selected within existing crawl bounds; no page content or deficiency inferred.'}))],providerAccessibility, findings:consolidateFindings(findings), robotsAvailable: robots.available, sitemapAvailable,
    coverage: assessmentCoverage({pages,findings}),
    scoring: {passed, evaluated: scored.length, method:'Percentage of conclusive technical checks passed across inspected pages.'},
    identity: {companyName: pages.find(p => p.companyName)?.companyName || '',
      contactEmails: [...new Set(pages.flatMap(p => p.contactEmails))], phones: [...new Set(pages.flatMap(p => p.phones))],
      evidence:pages.map(p=>({url:p.url,companyName:p.companyName,emails:p.contactEmails,phones:p.phones,services:p.signals.services,locations:p.signals.locations}))},
    limitations: ['Inspected ' + pages.length + ' HTML page(s), page cap ' + maxPages + ', request cap ' + requestLimit + '.',
      'Robots policies describe declared access. Index inclusion, AI rankings and actual bot responses were not measured.',
      'Content signals require manual verification. Browser rendering permits cached same-origin scripts only.',
      ...failures]};
}
