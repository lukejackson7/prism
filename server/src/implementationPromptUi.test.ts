import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import express from 'express';
import {chromium} from 'playwright';
import {createApp} from './app.js';
import {db} from './db.js';

test('assessment UI generates, copies, downloads and restores versioned prompts beneath the PDF button',async t=>{
  if(!fs.existsSync('dist/index.html')){t.skip('Run npm run build before browser verification.');return;}
  const api=createApp(),frontend=express();
  // Serve the production build locally; normalize the isolated test port to the trusted development origin.
  frontend.use((req,res,next)=>{if(req.url.startsWith('/api/')){if(req.headers.origin)req.headers.origin='http://127.0.0.1:5173';api(req,res,next)}else next()});
  frontend.use(express.static(path.resolve('dist')));
  frontend.get('/reports',(_req,res)=>res.sendFile(path.resolve('dist/index.html')));
  const backend=frontend.listen(0,'127.0.0.1');await once(backend,'listening');
  let browser:Awaited<ReturnType<typeof chromium.launch>>|undefined;
  try{
    const a=JSON.parse(fs.readFileSync('server/fixtures/one-way-report.json','utf8'));
    const prospect=Number(db.prepare('INSERT INTO prospects(business_name,website) VALUES(?,?)').run(a.business,a.website).lastInsertRowid);
    const report=Number(db.prepare('INSERT INTO reports(prospect_id,snapshot) VALUES(?,?)').run(prospect,JSON.stringify(a)).lastInsertRowid);
    const root='http://127.0.0.1:'+(backend.address() as AddressInfo).port;
    browser=await chromium.launch({headless:true});
    const context=await browser.newContext({permissions:['clipboard-read','clipboard-write'],acceptDownloads:true});
    const page=await context.newPage(),errors:string[]=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(root+'/reports?prospectId='+prospect+'&reportId='+report,{waitUntil:'domcontentloaded'});
    const generate=page.getByRole('button',{name:'Generate Implementation Prompt',exact:true});
    await generate.waitFor();
    const pdf=await page.getByRole('button',{name:'Download PDF',exact:true}).boundingBox(),button=await generate.boundingBox();
    assert.ok(pdf&&button&&button.y>=pdf.y+pdf.height);
    const generated=page.waitForResponse(r=>r.url().endsWith('/implementation-prompts')&&r.request().method()==='POST');
    await generate.click();
    const generatedResponse=await generated;assert.equal(generatedResponse.status(),200,await generatedResponse.text());
    const output=page.getByRole('textbox',{name:'Generated implementation prompt (Markdown)'});
    try{await output.waitFor({timeout:5000})}catch(e){console.log('Browser errors:',errors,'Visible page:',(await page.locator('body').innerText()).slice(-7000));throw e;}
    const markdown=await output.inputValue();assert.ok(markdown.includes(a.business));
    await page.getByRole('button',{name:'Copy prompt',exact:true}).click();
    await page.getByText('Prompt copied.',{exact:true}).waitFor();
    assert.ok((await page.evaluate(()=>navigator.clipboard.readText())).replace(/\r\n/g,'\n')===markdown,'Clipboard content matches the prompt (Windows normalizes line endings).');
    const downloading=page.waitForEvent('download');
    await page.getByRole('link',{name:'Download Markdown',exact:true}).click();
    const download=await downloading;
    assert.match(download.suggestedFilename(),/implementation-\d+\.md$/);
    assert.equal(fs.readFileSync((await download.path())!,'utf8'),markdown);
    await page.getByRole('button',{name:'Regenerate from current assessment',exact:true}).click();
    await page.getByText('Prompt saved. Identical assessment inputs reuse the existing version.',{exact:true}).waitFor();
    assert.equal((db.prepare('SELECT count(*) count FROM implementation_prompts').get() as any).count,1);
    await page.reload();
    await page.getByRole('button',{name:/Implementation prompt · Template/}).click();
    assert.equal(await output.inputValue(),markdown);
    await page.getByRole('textbox',{name:'Consultant perspective (edits appear in report)'}).fill('Updated consultant note.');
    assert.equal(await generate.isDisabled(),true);
    await page.getByRole('button',{name:'Save draft',exact:true}).click();
    await page.getByText('This prompt uses an earlier assessment revision.',{exact:false}).waitFor();
    await page.getByRole('button',{name:'Regenerate from current assessment',exact:true}).click();
    await page.getByText('Prompt saved. Identical assessment inputs reuse the existing version.',{exact:true}).waitFor();
    assert.match(await output.inputValue(),/revision 2/);
    assert.equal((db.prepare('SELECT count(*) count FROM implementation_prompts').get() as any).count,2);
    await page.getByRole('combobox',{name:'Saved prompt history'}).click();
    await page.getByRole('option',{name:/Assessment revision 1/}).click();
    await page.getByText('This prompt uses an earlier assessment revision.',{exact:false}).waitFor();
    assert.equal(await output.inputValue(),markdown);
    assert.deepEqual(errors,[]);
  }finally{
    await browser?.close();backend.closeAllConnections();
    await new Promise<void>(resolve=>backend.close(()=>resolve()));
  }
});
