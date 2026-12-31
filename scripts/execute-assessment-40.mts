import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import http from 'node:http';
import {gunzipSync} from 'node:zlib';
import {chromium} from 'playwright';
import {generateImplementationPrompt} from '../server/src/implementationPrompt.js';
import {checkSite} from './check-assessment-40-site.mts';

const {assessment,raw}=JSON.parse(gunzipSync(fs.readFileSync('server/src/fixtures/assessment-40.json.gz')).toString());
const folder='output/assessment-40-review/execution';fs.mkdirSync(folder,{recursive:true});
const write=(file:string,text:string)=>{fs.mkdirSync(path.dirname(folder+'/'+file),{recursive:true});fs.writeFileSync(folder+'/'+file,text);};
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const about=raw.pages.find((p:any)=>p.url==='https://billtautehomes.com/about/');
const statements=['We’ll work with you to finalize the plans and put together a budget.','As you choose materials, fixtures, and finishes, we’ll show you how each selection affects the price, including what it costs to install.','Once construction begins, Bill personally oversees the work and stays in touch with you directly, so you know who to call when a question comes up.'];
for(const statement of statements)assert.ok(about.text.includes(statement));
write('original-about.txt',about.text);
write('approval.json',JSON.stringify({environment:'local-test-only',authorization:'User authorized isolated implementation testing. This synthetic fixture approval grants no rights to production or public factual claims.',facts:statements.map(statement=>({statement,sourceFile:'original-about.txt',url:about.url})),blocked:['Owner approval and issuer records for green-building claims','Production access and deployment']},null,2));
const shell=(body:string)=>`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex, nofollow"><link rel="canonical" href="/"><title>Bill Taute Homes — local execution test</title><script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","@id":"/#business","name":"Bill Taute Homes"}</script></head><body><header>ISOLATED TEST FIXTURE</header><main>${body}</main></body></html>`;
const baseline=shell('<h1>Custom homes in Austin</h1><section id="custom-home-planning"><h2>Custom homes</h2><a href="/contact/">Contact</a></section>');
write('index.html',baseline);write('baseline.html',baseline);
write('about/index.html',shell(`<h1>About</h1><section id="process"><h2>Process</h2><p>${escape(statements.join(' '))}</p></section>`));
write('contact/index.html',shell('<h1>Custom-home inquiry test</h1><form method="post" action="/test-sink"><label>Project details <input name="details" required></label><button>Submit local test</button></form>'));
write('robots.txt','User-agent: *\nDisallow: /\n');
let baselineFailed=false;try{checkSite(folder);}catch{baselineFailed=true;}assert.ok(baselineFailed,'Checker must reject baseline without the required buyer route');
const brief=generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId:40,revision:1,auditId:1095});
assert.ok(brief.markdown.includes('selection-cost discussion'));
// Execute the brief's bounded process reuse; rating/history/warranty changes remain blocked.
const implemented=shell(`<h1>Custom homes in Austin</h1><section id="custom-home-planning"><h2>Planning your custom home</h2>${statements.map(s=>`<p>${escape(s)}</p>`).join('')}<a href="/about/#process">Read the planning and construction process</a> <a href="/contact/">Discuss your custom-home project</a></section>`);
write('index.html',implemented);
const independent=checkSite(folder);
write('index.html',implemented.replace('put together a budget','guarantee a fixed price'));
let mutationFailed=false;try{checkSite(folder);}catch{mutationFailed=true;}assert.ok(mutationFailed,'Checker must reject unsupported factual changes');write('index.html',implemented);
let submissions=0;
const server=http.createServer((req,res)=>{
 if(req.method==='POST'&&req.url==='/test-sink'){submissions++;res.end('Local test received');return;}
 const target=path.resolve(folder,'.'+decodeURIComponent((req.url??'/').split('?')[0]));
 if(!target.startsWith(path.resolve(folder)+path.sep)&&target!==path.resolve(folder)){res.writeHead(403).end();return;}
 const file=fs.existsSync(target)&&fs.statSync(target).isDirectory()?target+'/index.html':target;
 if(!fs.existsSync(file)){res.writeHead(404).end();return;}
 res.setHeader('Content-Type',file.endsWith('.html')?'text/html':'text/plain');res.end(fs.readFileSync(file));
});
await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
const root=`http://127.0.0.1:${(server.address() as any).port}`;
const browser=await chromium.launch({headless:true});const browserChecks:any[]=[];
try{
 const context=await browser.newContext();await context.route('**/*',route=>route.request().url().startsWith(root+'/')?route.continue():route.abort());
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  const page=await context.newPage();await page.setViewportSize(viewport);await page.goto(root);
  await page.getByRole('heading',{name:'Planning your custom home'}).waitFor();
  assert.ok(await page.getByText(statements[1],{exact:true}).isVisible());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.keyboard.press('Tab');assert.equal(await page.locator(':focus').getAttribute('href'),'/about/#process');
  await page.getByRole('link',{name:'Read the planning and construction process'}).click();assert.ok(page.url().endsWith('/about/#process'));
  await page.goto(root);await page.getByRole('link',{name:'Discuss your custom-home project'}).click();
  await page.getByLabel('Project details').fill('Synthetic local test only');await page.getByRole('button',{name:'Submit local test'}).click();await page.getByText('Local test received').waitFor();
  await page.goto(root);await page.screenshot({path:folder+`/after-${viewport.width}.png`,fullPage:true});await page.close();browserChecks.push({viewport,status:'PASSED'});
 }
 assert.equal(submissions,2);
 const result={independent,browserChecks,baselineRejected:baselineFailed,unsupportedMutationRejected:mutationFailed,localSubmissions:submissions,productionRequests:0,
  taskResults:[{task:'Custom-home purchasing-path consolidation',status:'PASSED',environment:'reconstructed local fixture'},
   {task:'Credential/rating correction',status:'BLOCKED',reason:'Original issuer evidence, owner factual approval and a specific discrepancy are unavailable; no rating or history change made.'}],
  providerEvidence:{declaredPermission:'Intentionally blocked on this isolated fixture',simulatedAccess:'Loopback HTTP and rendered DOM checked',genuineCrawlerTraffic:'BLOCKED: no trusted provider logs',confirmedIndexing:'BLOCKED: local fixture intentionally not indexable'},
  rollback:'Restore baseline.html as index.html; no production files or properties were changed.'};
 write('validation.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}finally{await browser.close();await new Promise<void>(resolve=>server.close(()=>resolve()));}
