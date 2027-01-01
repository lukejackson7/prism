const fs=require('fs'), path=require('path'), zlib=require('zlib'), crypto=require('crypto'), assert=require('assert');
const root=path.resolve(__dirname,'../..'), out=__dirname;
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const original=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,'evidence/saved-input.json.gz'))));
const manifest=JSON.parse(read('evidence/manifest.json'));
const selected=['index.html','about-us/index.html','services/index.html'];
const parse=h=>[...h.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(x=>JSON.parse(x[1]));
const audit={observedAt:new Date().toISOString(),checks:[],changes:[],sources:[],providerCoverage:original.raw.providerAccessibility,rawLimitations:original.raw.limitations};
assert.equal(sha(read('prompts/implementation.md')),manifest.implementationSha256);
assert.equal(sha(read('prompts/independent-testing.md')),manifest.testingSha256);
for(const p of manifest.pages){
 const b=read('baseline/site/'+p.file), c=read('candidate/site/'+p.file);
 assert.equal(sha(b),p.baselineSha256);
 if(selected.includes(p.file)){
  const orig=original.raw.pages.find(x=>x.url===p.url);
  assert(orig.text.includes('Premier West Homes'));
  const before=parse(b), after=parse(c), org=before.find(x=>x['@type']==='Organization');
  assert.equal(org.name,'');
  const expected=structuredClone(before); expected.find(x=>x['@type']==='Organization').name='Premier West Homes';
  assert.deepStrictEqual(after,expected);
  assert.equal(c,b.replace('"name":"","url":"https://premierwesthomes.com/"','"name":"Premier West Homes","url":"https://premierwesthomes.com/"'));
  audit.changes.push({url:p.url,file:p.file,beforeSha256:sha(b),afterSha256:sha(c),change:'Organization.name: empty -> Premier West Homes'});
  audit.sources.push({url:p.url,path:'raw.pages['+original.raw.pages.indexOf(orig)+']',auditDate:original.auditDate,title:orig.title,identityPassage:orig.text.match(/At Premier West Homes[^.]*\./)?.[0],historyPassages:orig.signals?.expertise,organization:orig.structuredData.find(x=>x['@type']==='Organization'),indexDirectives:orig.sourceIndexDirectives});
 }else assert.equal(c,b);
 audit.checks.push({file:p.file,baselineHash:'PASSED',candidateScope:'PASSED'});
}
audit.frozenHashes=Object.fromEntries(['evidence/saved-input.json.gz','evidence/generator-input.json','evidence/manifest.json','prompts/implementation.md','prompts/independent-testing.md','TEST-ONLY-APPROVALS.md'].map(p=>[p,sha(fs.readFileSync(path.join(root,p)))]));
fs.writeFileSync(path.join(out,'static-evidence.json'),JSON.stringify(audit,null,2));
(async()=>{
 const {chromium}=require('playwright'); const browser=await chromium.launch({headless:true}); const records=[];
 try{for(const variant of ['baseline','candidate']) for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  for(const file of selected){
   const suffix=file==='index.html'?'':file.replace('index.html','');
   const response=await page.goto('http://127.0.0.1:3050/01-premier-technical-entity/'+variant+'/site/'+suffix);
   assert.equal(response.status(),200);
   const state=await page.evaluate(()=>({text:document.querySelector('article').textContent,robots:document.querySelector('meta[name=robots]').content,canonical:document.querySelector('link[rel=canonical]').href,schema:[...document.querySelectorAll('script[type="application/ld+json"]')].map(s=>JSON.parse(s.textContent)),links:[...document.querySelectorAll('nav a')].map(a=>a.getAttribute('href')),forms:document.forms.length,overflow:document.documentElement.scrollWidth>innerWidth}));
   assert.equal(state.robots,'noindex,nofollow');assert.equal(state.forms,0);assert.equal(state.overflow,false);
   const org=state.schema.find(x=>x['@type']==='Organization');assert.equal(org.name,variant==='candidate'?'Premier West Homes':'');
   await page.screenshot({path:path.join(out,variant+'-'+width+'-'+(suffix.replaceAll('/','')||'home')+'.png'),fullPage:true});
   records.push({variant,width,file,status:response.status(),headers:await response.allHeaders(),...state});
  }await page.close();
 }
 for(const b of records.filter(r=>r.variant==='baseline')){const c=records.find(r=>r.variant==='candidate'&&r.file===b.file&&r.width===b.width);assert.equal(b.text,c.text);assert.deepStrictEqual(b.links.map(x=>x.replace('/baseline/','/VARIANT/')),c.links.map(x=>x.replace('/candidate/','/VARIANT/')));assert.equal(b.canonical,c.canonical);}
 fs.writeFileSync(path.join(out,'browser-evidence.json'),JSON.stringify(records,null,2));
 console.log('PASSED: frozen prompt/baseline hashes, exact three-name-only patch, all other pages unchanged, 12 desktop/mobile rendered page checks.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});


