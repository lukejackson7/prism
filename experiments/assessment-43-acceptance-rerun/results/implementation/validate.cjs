const fs=require('fs'),path=require('path'),crypto=require('crypto'),zlib=require('zlib'),assert=require('assert');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),out=__dirname;
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
(async()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'evidence/manifest.json')));
 assert.equal(hash(fs.readFileSync(path.join(root,'evidence/assessment-43.json.gz'))),manifest.sourceSha256);
 const pages=JSON.parse(fs.readFileSync(path.join(root,'evidence/retained-pages.json')));
 const result={date:new Date().toISOString(),changes:[],http:[],browser:[],sources:[]};
 for(const p of manifest.pages){const b=fs.readFileSync(path.join(root,'baseline/site',p.file)),c=fs.readFileSync(path.join(root,'candidate/site',p.file));assert.equal(hash(b),p.baselineSha256);if(!b.equals(c))result.changes.push(p.file);}
 assert.deepEqual(result.changes,['blog/austin-tx-model-homes-landscaping-case-study/index.html']);
 const f=result.changes[0],before=fs.readFileSync(path.join(root,'baseline/site',f),'utf8'),after=fs.readFileSync(path.join(root,'candidate/site',f),'utf8');
 assert.equal(after.replace(/<section id="builder-summary"[\s\S]*?<\/section>/,''),before);
 const article=pages.find(p=>p.url.includes('model-homes'));
 for(const quote of ['Peters has designed the landscaping at more than 20 model homes.','The builders give her a budget and the plot measurements of the house','She uses hydrozoning, positioning plants with similar water, soil, and sun needs together.','then maintain it for two or three years until all the homes in the development are sold.']){assert(article.text.includes(quote));result.sources.push({url:article.url,quote});}
 for(const variant of ['baseline','candidate'])for(const p of manifest.pages){const url='http://127.0.0.1:3044/'+variant+'/'+p.file.replace(/index.html$/,'');const r=await fetch(url);const h=await r.text();assert.equal(r.status,200);assert(h.includes('noindex,nofollow'));const canonical=h.match(/rel="canonical" href="([^"]*)"/);result.http.push({url,status:r.status,headers:Object.fromEntries(r.headers),canonical:canonical?.[1]??null});}
 const browser=await chromium.launch({headless:true});
 for(const size of [{width:1440,height:1000},{width:390,height:844}])for(const variant of ['baseline','candidate']){
 const page=await browser.newPage({viewport:size});let external=[];await page.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:3044/')?route.continue():(external.push(route.request().url()),route.abort()));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:3044/'+variant+'/blog/austin-tx-model-homes-landscaping-case-study/');
 assert(await page.locator('article').innerText());
 if(variant==='candidate'){assert.equal(await page.locator('#builder-summary li').count(),3);assert(await page.locator('#builder-summary').isVisible());}
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert(!overflow);
 if(variant==='candidate')await page.locator('#builder-summary').screenshot({path:path.join(out,'summary-'+size.width+'.png')});
 await page.screenshot({path:path.join(out,variant+'-'+size.width+'.png'),fullPage:false});
 if(variant==='candidate'){await page.locator('#builder-summary a').filter({hasText:'commercial landscaping services'}).click();assert(page.url().includes('/candidate/services'));await page.goBack();await page.locator('#builder-summary a').filter({hasText:'request a consultation'}).click();}else await page.locator('nav a[href$="/request-a-consultation"]').click();
 assert(page.url().includes('request-a-consultation'));assert((await page.locator('article').innerText()).includes('specific needs'));assert.equal(await page.locator('form').count(),0);
 result.browser.push({variant,size,overflow,errors,external,consultation:page.url(),form:'Absent reconstruction; live delivery BLOCKED'});assert.equal(errors.length,0);assert.equal(external.length,0);await page.close();}
 await browser.close();
 const fixture=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(root,'evidence/assessment-43.json.gz'))));
 const rows=fixture.raw.providerAccessibility;
 const controls=[...new Set(rows.map(r=>r.provider+' | '+r.control))];
 const matrix=['# Provider accessibility before and after','', 'Historical rows are preserved in provider-retained.json; they are not current passes. No production requests or policy changes were made. Each row below covers all 15 URLs in evidence/manifest.json, including task 1 case study, task 3 homepage/consultation and retained services/contact destinations.','', '| Provider | Control | Relevant URLs | Previous condition | Current condition | Verification method | Changes | Remaining restrictions | Evidence | Limitations |','|---|---|---|---|---|---|---|---|---|---|---|'];
 for(const key of controls){const rs=rows.filter(r=>r.provider+' | '+r.control===key);const policies=[...new Set(rs.map(r=>r.declaredRobots))].join(', ');matrix.push('| '+key+' | All 15 retained URLs | Historical declared: '+policies+'; diagnostic auditor HTTP only; genuine traffic unverified; indexing unverified | BLOCKED current production permission, diagnostic access, genuine traffic and indexing; local 200/noindex preserved | Offline retained rows + local HTTP | None | Test noindex/nofollow; production unknown | provider-retained.json; validation.json; manifest | No current docs, robots body, logs/IP verification or consoles |');}
 matrix.push('','Google-Extended is a product token, not an HTTP crawler, and does not control Google Search. Search generative AI and Bing/Copilot are publishing controls, not invented crawler identities. Training restrictions and shared draft preference are preserved without penalty. Shared-preference rollout, Bing announced versus effective dates and provider precedence cannot be currently verified offline.','', 'Robots wildcard/specific/merged groups, longest path, ties, queries and redirects: BLOCKED without raw robots/current origin access. Conflicting generic/scoped meta/header, snippet controls, canonical eligibility and sitemap correctness in production: BLOCKED. Local isolation directives remain unchanged. No WAF/CDN, challenges, rate limits, verified-bot exceptions, Search Console/Bing settings, inheritance, IndexNow receipts or genuine traffic can be tested from this fixture.');
 fs.writeFileSync(path.join(out,'PROVIDERS.md'),matrix.join('\n'));
 fs.writeFileSync(path.join(out,'validation.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({changes:result.changes,http:result.http.length,browser:result.browser,providerControls:controls.length},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});


