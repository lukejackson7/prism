import assert from 'node:assert/strict';
import express from 'express';
import {mkdirSync} from 'node:fs';
import {chromium} from 'playwright';
process.env.DATABASE_PATH=':memory:';process.env.NODE_ENV='test';
for(const key of Object.keys(process.env))if(/API_KEY$|PRISM_DIAGNOSTICS_GITHUB_TOKEN/.test(key))delete process.env[key];
const {fixture}=await import('./research-fixture.js');
const {replayPhase2}=await import('../server/src/phase2Replay.js');
const f=await fixture();
f.app.use(express.static('dist'));f.app.get('/{*path}',(_req,res)=>res.sendFile('index.html',{root:process.cwd()+'/dist'}));
const browser=await chromium.launch({headless:true});
try{
  const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:20,approved:true});
  const op=await f.wait(start.id),business=op.results[0];
  const blue=replayPhase2().businesses.find((b:any)=>b.auditId===643)!;
  const errors:string[]=[],page=await browser.newPage({viewport:{width:1366,height:1000}});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>{if(r.url().startsWith(f.root))errors.push(r.url()+' '+r.failure()?.errorText);});
  page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(f.root))errors.push(r.status()+' '+r.url());});
  // Inject the committed Blue Premier projection into one mocked research card
  // to exercise the actual OperatorHome integration without live research.
  await page.route('**/*',async route=>{
    if(!route.request().url().startsWith(f.root))return route.abort();
    // Match the configured test origin while the isolated server listens on
    // an ephemeral port. Production origin enforcement remains unchanged.
    const headers={...route.request().headers(),origin:'','sec-fetch-site':'same-origin'};
    const response=await route.fetch({headers});
    if(new URL(route.request().url()).pathname==='/api/research/'+op.id){
      const body=await response.json();
      if(body.results?.[0])body.results[0].optimizationPlan.competitiveIntelligence=blue.engine;
      return route.fulfill({response,json:body});
    }
    return route.fulfill({response});
  });
  await page.addInitScript(id=>localStorage.setItem('prism.research.id',id),op.id);
  await page.goto(f.root+'/?business='+business.id);
  try{await page.getByRole('tab',{name:'Optimization',exact:true}).click({timeout:10000});}
  catch(error){console.log('Browser errors:',errors);console.log('Rendered fixture state:',(await page.content()).slice(0,2200));throw error;}
  await page.getByRole('heading',{name:'Competitive purchasing opportunities',exact:true}).waitFor();
  assert.equal(await page.getByText(blue.engine.topThree[0].question,{exact:true}).count(),1);
  const details=page.locator('details').filter({has:page.getByText('Evidence, scope and measurement',{exact:true})});
  assert.equal(await details.evaluate(e=>(e as HTMLDetailsElement).open),false);
  await details.locator(':scope > summary').click();
  const text=await details.innerText();
  for(const term of ['Hill Country Pools','Permissions:','Workload:','Independent completion:','Future visibility measurement:','Existing customer evidence and counterevidence'])assert.ok(text.includes(term),term);
  assert.ok(await details.locator('a[href="https://hillcountrypoolsaustin.com/services/pool-equipment-repair/"]').count());
  mkdirSync('tmp/phase2',{recursive:true});
  await page.screenshot({path:'tmp/phase2/desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Mobile layout must not overflow horizontally');
  await page.screenshot({path:'tmp/phase2/mobile.png',fullPage:true});
  assert.deepEqual(errors,[]);
  console.log('PASS: actual Optimization tab renders archived opportunities, exact sources, counterevidence, scope and independent measurement on desktop/mobile. All external traffic blocked; provider requests mocked.');
}finally{await browser.close();f.close();}
