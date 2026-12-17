import {renderingVerdict} from './renderValidation.js';
import * as cheerio from 'cheerio';
import { chromium } from 'playwright';
import { agentName, byteLimit, type CrawlResponse } from './crawlNetwork.js';

type Resource = CrawlResponse & { url: string };
export async function renderShell(pageData: Resource, deadline: number, read: (url: string) => Promise<Resource>) {
  const remaining = () => {
    const ms = deadline - Date.now();
    if (ms <= 0) throw new Error('Browser render timed out');
    return ms;
  };
  const cached = new Map<string, {body:string;contentType:string}>();
  const $ = cheerio.load(pageData.body);
  const origin = new URL(pageData.url).origin;
  const base = new URL($('base[href]').first().attr('href') || pageData.url, pageData.url);
  const scripts = new Set($('script[src],link[rel=stylesheet][href]').map((_, el) => $(el).attr('src')||$(el).attr('href')).get());
  for (const src of [...scripts].slice(0, 12)) {
    remaining();
    const url = new URL(src, base);
    if (url.origin !== origin) continue;
    const resource = await read(url.href);
    if (resource.status === 200 && resource.url === url.href && /(?:java|ecma)script|text\/css/i.test(String(resource.headers['content-type'])))
      cached.set(url.href, {body:resource.body,contentType:String(resource.headers['content-type'])});
  }
  const browser = await chromium.launch({
    timeout: remaining(), chromiumSandbox: true,
    args: ['--disable-background-networking', '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
      '--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=http://127.0.0.1:0', '--proxy-bypass-list=<-loopback>']
  });
  const close = () => browser.close().catch(() => {});
  const guard = setTimeout(() => { void close(); }, Math.max(1, deadline - Date.now()));
  try {
    const context = await browser.newContext({offline: true, serviceWorkers: 'block', acceptDownloads: false, userAgent: agentName});
    await context.routeWebSocket('**/*', socket => socket.close());
    const page = await context.newPage();
    let served = false,blockedResources=0;const errors:string[]=[];
    page.on('pageerror',error=>{if(errors.length<8)errors.push(error.message.slice(0,300));});
    const policy = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; worker-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'self'; sandbox allow-scripts allow-same-origin";
    await context.route('**/*', async route => {
      const req = route.request();
      if (!served && req.isNavigationRequest() && req.url() === pageData.url && req.frame() === page.mainFrame()) {
        served = true;
        const existing = pageData.headers['content-security-policy'];
        return route.fulfill({contentType: 'text/html', body: pageData.body, headers: {
          'content-security-policy': [existing, policy].filter(Boolean).join(', ')
        }});
      }
      if (['script','stylesheet'].includes(req.resourceType()) && cached.has(req.url()))
        return route.fulfill(cached.get(req.url())!);
      if(['script','stylesheet','document','fetch','xhr'].includes(req.resourceType()))blockedResources++;
      return route.abort();
    });
    await page.goto(pageData.url, {waitUntil: 'domcontentloaded', timeout: remaining()});
    await page.waitForFunction(() => (document.body?.innerText.trim().length ?? 0) >= 60, undefined,
      {timeout: Math.min(1500, remaining())}).catch(() => {});
    const text = await page.evaluate((limit) => {
      const html = document.documentElement.outerHTML;
      return html.length <= limit ? html : '';
    }, byteLimit);
    if (!text || Buffer.byteLength(text) > byteLimit) throw new Error('Rendered response exceeds limit');
    // String evaluation avoids transpiler helper references inside browser context.
    const visible=await page.evaluate(`(() => {
      const visibleText=(el)=>{if(el.getBoundingClientRect().height<=0)return false;for(let ancestor=el;ancestor;ancestor=ancestor.parentElement){const style=getComputedStyle(ancestor);if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0||style.contentVisibility==='hidden')return false;}return true;};
      const main=document.querySelector('main,[role=main],article');
      const visible=[],content=[];
      if(document.body){const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let node;
        while(node=walker.nextNode()){const parent=node.parentElement,value=node.textContent?.trim();if(!parent||!value||parent.closest('script,style,noscript,template')||!visibleText(parent))continue;visible.push(value);if((!main||main.contains(parent))&&!parent.closest('nav,header,footer,aside'))content.push(value);}}
      const text=visible.join(' ');
      return {visibleCharacters:text.length,mainCharacters:content.join(' ').length,exposedMarkup:/<\\/?(?:html|body|div|main|h1)\\b/i.test(text)};
    })()`) as {visibleCharacters:number;mainCharacters:number;exposedMarkup:boolean};
    return {html:text,validation:renderingVerdict({...visible,errors,blockedResources})};
  } finally { clearTimeout(guard); await close(); }
}
