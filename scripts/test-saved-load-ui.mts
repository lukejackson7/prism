import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {once} from 'node:events';
import express from 'express';
import {chromium} from 'playwright';
process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';process.env.PORT='4197';
for(const key of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(key))delete process.env[key];
const {fixture}=await import('./research-fixture.js');
const {db}=await import('../server/src/db.js');
const f=await fixture();
const op=await f.wait((await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:4,approved:true})).id);
const paid=JSON.stringify(f.calls),first=op.results[0],second=op.results[1];
f.app.use(express.static('dist'));f.app.get('/{*page}',(_req,res)=>res.sendFile(path.resolve('dist/index.html')));
const port=Number(process.env.PORT);const ui=f.app.listen(port,'127.0.0.1');await once(ui,'listening');const root='http://127.0.0.1:'+port;
const out='tmp/saved-load-ui';mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.PRISM_CHROMIUM_PATH||undefined});
try{
 const page=await browser.newPage();page.setDefaultTimeout(30000);
 const errors:string[]=[],requests:string[]=[];page.on('pageerror',e=>errors.push(e.message));
 let releaseSummary!:()=>void,releaseFirst!:()=>void,delaySummary=true;
 const summaryGate=new Promise<void>(resolve=>{releaseSummary=resolve;}),firstGate=new Promise<void>(resolve=>{releaseFirst=resolve;});
 await page.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(!request.url().startsWith(root)){await route.abort();return;}
  if(url.pathname==='/api/research/'+op.id&&request.method()==='GET'){
   requests.push(url.pathname+url.search);
   if(url.searchParams.get('view')==='summary'&&!url.searchParams.has('businessId')&&delaySummary){delaySummary=false;await summaryGate;}
   if(url.searchParams.get('businessId')===String(first.id))await firstGate;
  }
  try{await route.continue();}catch{/* Expected when navigating away from an aborted assessment. */}
 });
 await page.addInitScript(id=>localStorage.setItem('prism.research.id',id),op.id);
 await page.goto(root+'/');
 await page.getByTestId('saved-research-loading').waitFor().catch(async error=>{await page.screenshot({path:out+'/failure.png',fullPage:true});writeFileSync(out+'/failure.json',JSON.stringify({errors,requests,text:await page.locator('body').innerText()},null,2));throw error;});
 await page.getByRole('combobox',{name:'Saved research'}).waitFor();
 await page.screenshot({path:out+'/summary-loading.png',fullPage:true});
 releaseSummary();
 const beforeFirst=requests.length;
 await page.getByRole('link',{name:first.business_name,exact:true}).click();
 await page.getByRole('progressbar',{name:'Loading business assessment'}).waitFor();
 assert.ok(requests.slice(beforeFirst).length===1&&new URL(requests.at(-1)!,root).searchParams.get('businessId')===String(first.id),'Opening a new business must request its assessment directly without waiting for another table request');
 await page.screenshot({path:out+'/business-loading.png',fullPage:true});
 await page.getByRole('button',{name:'Back to results',exact:true}).click();
 await page.getByRole('link',{name:second.business_name,exact:true}).click();
 await page.getByRole('heading',{name:second.business_name,exact:true}).waitFor();
 releaseFirst();await page.waitForTimeout(100);
 assert.equal(await page.getByRole('heading',{name:first.business_name,exact:true}).count(),0,'Late first-business results cannot replace the current assessment');
 const secondRequests=()=>requests.filter(url=>new URL(url,root).searchParams.get('businessId')===String(second.id)).length;
 assert.equal(secondRequests(),1);
 await page.getByRole('button',{name:'Back to results',exact:true}).click();
 await page.getByRole('link',{name:second.business_name,exact:true}).click();
 await page.getByRole('heading',{name:second.business_name,exact:true}).waitFor();
 await page.waitForTimeout(100);assert.equal(secondRequests(),1,'Returning to unchanged evidence reuses the opened assessment');
 await page.screenshot({path:out+'/business-loaded.png',fullPage:true});
 const audit=db.prepare('SELECT findings FROM audits WHERE id=?').get(second.auditId) as any;
 db.prepare('UPDATE audits SET findings=? WHERE id=?').run(JSON.stringify({...JSON.parse(audit.findings),limitations:['Updated saved evidence during navigation test']}),second.auditId);
 await page.getByRole('button',{name:'Back to results',exact:true}).click();
 await page.getByRole('link',{name:second.business_name,exact:true}).click();
 await page.getByRole('heading',{name:second.business_name,exact:true}).waitFor();
 assert.equal(secondRequests(),2,'Changed evidence requires revalidation');
 await page.reload();await page.getByRole('heading',{name:second.business_name,exact:true}).waitFor();
 assert.equal(JSON.stringify(f.calls),paid,'Saved loading never dispatches new research');
 assert.deepEqual(errors,[]);
 writeFileSync(out+'/results.json',JSON.stringify({operationId:op.id,staleResultsIgnored:true,returnNavigationCached:true,changedEvidenceRevalidated:true,paidRequestsUnchanged:true,requests},null,2));
 console.log('Saved research loading, cancellation, cache reuse, invalidation and reload passed.');
}finally{await browser.close();ui.close();ui.closeAllConnections();f.close();}
