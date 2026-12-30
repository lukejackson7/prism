import assert from 'node:assert/strict';
import express from 'express';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
process.env.DATABASE_PATH=':memory:';process.env.NODE_ENV='test';
for(const key of Object.keys(process.env))if(/API_KEY$|ACCESS_TOKEN$/.test(key))delete process.env[key];
const {fixture,evidence}=await import('./research-fixture.js');
const {rows}=await import('../server/src/intelligenceStore.js');
const f=await fixture({legacySingleProvider:false,evidenceFor:url=>{
 const e=evidence(url);
 if(url.includes('profiles.example')){e.page.text='Fixture batch10-0. Phone: 512-555-9999';e.page.links=['https://batch10-0.example/'];}
 else e.page.text+='\nPhone: 512-555-1212';
 return e;
}});
let externalCalls=0;
const originalFixtureFetch=globalThis.fetch;
globalThis.fetch=async(input,init)=>{
 const body=JSON.parse(String(init?.body??'{}'));
 if(String(body.input??'').startsWith('Independent public ecosystem source discovery')){
  externalCalls++;
  return Response.json({status:'completed',model:'fixture',usage:{input_tokens:100,output_tokens:100},output:[{type:'web_search_call',status:'completed',action:{sources:[{url:'https://profiles.example/source'}]}},{type:'message',content:[{type:'output_text',text:'Discovery lead only',annotations:[{url:'https://profiles.example/source'}]}]}]});
 }
 return originalFixtureFetch(input,init);
};
f.app.use(express.static('dist'));f.app.get('/{*path}',(_req,res)=>res.sendFile('index.html',{root:process.cwd()+'/dist'}));
const browser=await chromium.launch({headless:true});
mkdirSync('tmp',{recursive:true});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1100}}),errors:string[]=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',async route=>{
  if(!route.request().url().startsWith(f.root))return route.abort();
  const response=await route.fetch({headers:{...route.request().headers(),origin:'','sec-fetch-site':'same-origin'}});
  return route.fulfill({response});
 });
 await page.goto(f.root);
 await page.getByRole('textbox',{name:/^Industry/}).fill('Roofing');
 await page.getByRole('textbox',{name:'Geographic market'}).fill('Austin');
 await page.getByRole('checkbox',{name:'Include expanded ecosystem research',exact:true}).check();
 await page.getByRole('spinbutton',{name:'Authorized research budget ($)',exact:true}).fill('20');
 await page.getByRole('button',{name:'Run research',exact:true}).click();
 await page.getByRole('button',{name:'Review ecosystem estimate',exact:true}).waitFor({timeout:90000});
 const id=await page.evaluate(()=>localStorage.getItem('prism.research.id'));
 let op=await f.wait(id!);assert.equal(op.expandedEcosystem,true);
 await page.reload();
 await page.getByRole('combobox',{name:'Businesses for ecosystem research'}).click();
 // New research preselects assessed businesses; retain just the first business.
 for(const business of op.results.slice(1))await page.getByRole('option',{name:business.business_name,exact:true}).click();
 await page.keyboard.press('Escape');
 const before={analysis:f.calls.analysis,visibility:f.calls.visibility,audits:JSON.stringify(rows('SELECT id,findings FROM audits WHERE prospect_id IS NOT NULL ORDER BY id'))};
 await page.getByRole('button',{name:'Review ecosystem estimate',exact:true}).click();
 await page.getByRole('button',{name:'Authorize ecosystem research within budget',exact:true}).waitFor();assert.equal(externalCalls,0);
 await page.getByRole('button',{name:'Authorize ecosystem research within budget',exact:true}).click();
 await f.wait(id!);await page.reload();
 await page.locator('summary').filter({hasText:/^External research findings and unresolved evidence/}).click();
 await page.locator('summary').filter({hasText:/External evidence: Fixture batch10-0/}).click();
 await page.getByText(/original sources inspected; 1 identity matched/).waitFor();
 assert.ok(externalCalls>=6);assert.equal(f.calls.analysis,before.analysis);assert.equal(f.calls.visibility,before.visibility);
 assert.equal(JSON.stringify(rows('SELECT id,findings FROM audits WHERE prospect_id IS NOT NULL ORDER BY id')),before.audits);
 await page.getByText('Search coverage and costs',{exact:true}).first().click();
 assert.match(await page.locator('main').innerText(),/reported unavailable/);
 await page.getByText('Inspected external sources and unresolved evidence',{exact:true}).first().click();
 await page.getByText('Original source passage 1',{exact:true}).first().click();
 await page.getByText('Verified external findings and factual review',{exact:true}).first().click();
 await page.getByText(/phone: 512-555-9999/).click();
 await page.getByRole('textbox',{name:'Proposer name',exact:true}).fill('Researcher');
 await page.getByRole('textbox',{name:'Independent reviewer name',exact:true}).fill('Separate checker');
 await page.getByRole('textbox',{name:'Customer benefit',exact:true}).fill('Correct phone connects customers to the current inquiry line.');
 await page.getByRole('textbox',{name:'Owner permission reference',exact:true}).fill('Owner permission recorded in fixture');
 await page.getByRole('textbox',{name:'Independent validation plan',exact:true}).fill('Separate checker compares final public record with original passages and owner approved current phone.');
 for(const name of ['Same business entity and contact or credential role confirmed','Current facts verified against original records','Owner permission obtained'])await page.getByRole('checkbox',{name,exact:true}).check();
 await page.getByRole('button',{name:'Save independent factual review',exact:true}).click();
 await page.getByText(/Factual review saved/).waitFor();
 await page.screenshot({path:'tmp/ecosystem-review-desktop.png',fullPage:true});
 const paid=externalCalls;
 await page.getByRole('button',{name:'Review ecosystem estimate',exact:true}).click();
 await page.getByText('Ecosystem estimate: $0.0000 / 0 additional paid searches',{exact:true}).waitFor();assert.equal(externalCalls,paid);
 await page.getByText('Increase authorized research budget',{exact:true}).click();
 await page.getByRole('spinbutton',{name:'Authorized total research budget ($)',exact:true}).fill('21');
 await page.getByRole('button',{name:'Authorize updated total budget',exact:true}).click();
 await page.getByText(/\$21.0000 authorized/).first().waitFor();assert.equal(externalCalls,paid);assert.equal(f.calls.analysis,before.analysis);
 await page.getByRole('link',{name:op.results[0].business_name,exact:true}).click();
 for(const name of ['Overview','AI visibility','Optimization','Sales']){
  await page.getByRole('tab',{name,exact:true}).click();
  if(name==='Optimization'){const remaining=page.getByText('All remaining opportunities',{exact:true});if(await remaining.count())await remaining.click();assert.match(await page.locator('main').innerText(),/Verified phone discrepancy/);}
 }
 await page.getByRole('button',{name:'Generate report',exact:true}).click();
 await page.getByRole('button',{name:'Generate Implementation Prompt',exact:true}).waitFor({timeout:30000});
 const preview=page.frameLocator('iframe[title="Client-facing report preview"]');
 await preview.getByRole('heading',{name:'Verified external record opportunities',exact:true}).waitFor();
 assert.match(await preview.locator('body').innerText(),/512-555-9999/);
 await page.getByRole('button',{name:'Generate Implementation Prompt',exact:true}).click();
 const prompt=page.getByRole('textbox',{name:'Generated implementation prompt (Markdown)',exact:true});await prompt.waitFor();
 assert.match(await prompt.inputValue(),/512-555-9999/);
 await page.getByRole('button',{name:'Generate Testing Prompt',exact:true}).click();
 await page.getByRole('textbox',{name:'Generated testing prompt (Markdown)',exact:true}).waitFor();
 assert.equal(externalCalls,paid);
 // Verify every workspace route loads, and research remains usable on a narrow screen.
 for(const path of ['/businesses','/reports','/clients','/settings','/markets','/discover','/prospects','/auditor','/research-diagnostics']){
  await page.goto(f.root+path);await page.locator('h1').waitFor();await page.waitForLoadState('networkidle');
 }
 await page.goto(f.root);await page.getByRole('button',{name:'Review ecosystem estimate',exact:true}).waitFor();
 await page.setViewportSize({width:390,height:844});
 await page.screenshot({path:'tmp/ecosystem-mobile.png',fullPage:true});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),'Mobile page must fit viewport');
 assert.deepEqual(errors,[]);
 console.log('PASS: New research option, persisted selection, exact quote, dispatch, coverage, costs, original passages, independent review, optimization, report, both prompts, cached quote, budget update, all workspace routes and mobile layout. All providers mocked; no live spend.');
}finally{await browser.close();f.close();}
