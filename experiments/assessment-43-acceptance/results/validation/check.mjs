import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
const root=path.resolve('experiments/assessment-43-acceptance'), out=path.join(root,'results/validation');
const result={startedAt:new Date().toISOString(),files:[],sources:[],http:[],browser:[]};
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=JSON.parse(fs.readFileSync(path.join(root,'evidence/manifest.json')));
const compressed=fs.readFileSync(path.join(root,'evidence/assessment-43.json.gz'));
result.sourceHash={actual:hash(compressed),expected:manifest.sourceSha256};
const original=JSON.parse(zlib.gunzipSync(compressed)), retained=JSON.parse(fs.readFileSync(path.join(root,'evidence/retained-pages.json')));
for(const p of manifest.pages){
 const b=fs.readFileSync(path.join(root,'baseline/site',p.file)),c=fs.readFileSync(path.join(root,'candidate/site',p.file));
 result.files.push({file:p.file,baselineHash:hash(b),expectedBaselineHash:p.baselineSha256,candidateHash:hash(c),changed:!b.equals(c)});
 const originalPage=original.raw.pages.find(x=>x.url===p.url),r=retained.find(x=>x.url===p.url);
 result.sources.push({url:p.url,originalRetainedMatch:originalPage?.text===r.text,retainedHash:hash(r.text),expected:p.retainedTextSha256});
 for(const variant of ['baseline','candidate']){
  const u=`http://127.0.0.1:3043/${variant}/${p.file.replace(/index.html$/,'')}`,res=await fetch(u),html=await res.text();
  result.http.push({variant,file:p.file,url:u,status:res.status,noindex:res.headers.get('x-robots-tag'),canonical:html.match(/rel="canonical" href="([^"]+)/)?.[1],robots:html.match(/name="robots" content="([^"]+)/)?.[1]});
 }
}
try{execFileSync('git',['diff','--no-index','--',path.join(root,'baseline/site'),path.join(root,'candidate/site')],{encoding:'utf8'});}catch(e){fs.writeFileSync(path.join(out,'full.diff'),e.stdout);}
const casePage=original.raw.pages.find(x=>x.url.includes('model-homes-landscaping-case-study'));
fs.writeFileSync(path.join(out,'original-case-source.json'),JSON.stringify(casePage,null,2));
fs.writeFileSync(path.join(out,'provider-original.json'),JSON.stringify(original.raw.providerAccessibility,null,2));
const browser=await chromium.launch({headless:true});
const paths=['','blog/austin-tx-model-homes-landscaping-case-study/','request-a-consultation/'];
for(const width of [1440,390])for(const variant of ['baseline','candidate'])for(const p of paths){
 const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),errors=[],external=[];
 await context.route('**/*',route=>{if(new URL(route.request().url()).hostname!=='127.0.0.1'){external.push(route.request().url());return route.abort();}return route.continue();});
 page.on('pageerror',e=>errors.push(e.message));
 const url=`http://127.0.0.1:3043/${variant}/${p}`;
 await page.goto(url);const name=`${variant}-${width}-${p.startsWith('blog')?'case':p?'consultation':'home'}`;
 await page.screenshot({path:path.join(out,name+'.png'),fullPage:true});
 const data=await page.evaluate(()=>({title:document.title,text:document.querySelector('main').innerText,summary:document.querySelector('#builder-summary')?.parentElement.innerText,overflow:document.documentElement.scrollWidth>innerWidth,headings:[...document.querySelectorAll('h1,h2')].map(e=>e.textContent),forms:document.forms.length,jsonld:[...document.querySelectorAll('script[type="application/ld+json"]')].map(e=>{try{return JSON.parse(e.textContent)}catch{return 'INVALID'}}),links:[...document.querySelectorAll('a')].map(e=>({text:e.textContent,href:e.href}))}));
 const linkStatuses=[];for(const l of data.links)if(l.href.startsWith('http://127.0.0.1:3043/'))linkStatuses.push({...l,status:(await fetch(l.href)).status});
 await page.keyboard.press('Tab');const keyboard=await page.evaluate(()=>({tag:document.activeElement.tagName,href:document.activeElement.getAttribute('href'),outline:getComputedStyle(document.activeElement).outlineStyle}));
 let buyer=null;if(p.startsWith('blog')){const link=variant==='candidate'?page.locator('section a').filter({hasText:'request a consultation'}):page.locator('nav a[href$="/request-a-consultation"]');await link.click();buyer={destination:page.url(),heading:await page.locator('h1').innerText(),forms:await page.locator('form').count()};}
 result.browser.push({name,url,width,...data,linkStatuses,keyboard,buyer,errors,external});await context.close();
}
await browser.close();result.endedAt=new Date().toISOString();fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({start:result.startedAt,end:result.endedAt,changed:result.files.filter(x=>x.changed),sourceMatch:result.sources.every(x=>x.originalRetainedMatch&&x.retainedHash===x.expected),browserRuns:result.browser.length,overflows:result.browser.filter(x=>x.overflow).map(x=>x.name),broken:result.browser.flatMap(x=>x.linkStatuses.filter(l=>l.status!==200)),errors:result.browser.flatMap(x=>x.errors)},null,2));
