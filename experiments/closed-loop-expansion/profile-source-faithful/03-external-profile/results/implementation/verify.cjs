const fs=require('fs'),path=require('path'),crypto=require('crypto'),zlib=require('zlib'),assert=require('assert');
const root=path.resolve(__dirname,'../..'), out=__dirname;
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const write=(n,v)=>fs.writeFileSync(path.join(out,n),typeof v==='string'?v:JSON.stringify(v,null,2));
(async()=>{
const original=fs.readFileSync(path.join(root,'evidence/saved-input.json.gz'));const j=JSON.parse(zlib.gunzipSync(original));
const listing=j.ecosystemResearch.sources.find(x=>x.url==='https://roofing-company-nearme.com/roofer/austin-tx/caden-roofing');
const home=j.ecosystemResearch.officialPages.find(x=>x.url==='https://cadenroofing.com/');
write('source-passages.json',{listing,home,otherSelectedPages:j.ecosystemResearch.officialPages.filter(x=>['/about/','/dripping-springs/','/residential-roofing/roof-repair/','/about/warranty/'].some(p=>x.url==='https://cadenroofing.com'+p)),auditDate:j.auditDate,coverage:j.raw.coverage,verification:j.raw.verification});
let texts=listing.passages.map(x=>x.excerpt||'').join('\n');assert(texts.includes('Contact & quick facts (512) 364-0278'));assert(texts.includes('Roofing Company Near MeAn independent directory'));assert(texts.includes('Phone: 561-377-6341'));assert(home.text.includes('(512) 364-0278'));
const prefix='http://127.0.0.1:3051/03-external-profile/';const snapshots={};
for(const variant of ['baseline','candidate']) for(const resource of ['account/','account/edit','account/profile.json','account/activity.json','site/']){
 const r=await fetch(prefix+variant+'/'+resource);const body=await r.text();snapshots[variant+'/'+resource]={status:r.status,headers:Object.fromEntries(r.headers),sha256:hash(body)};write(variant+'-'+resource.replaceAll('/','_')+'.txt',body);
}
let before=JSON.parse(fs.readFileSync(path.join(out,'candidate-account_profile.json.txt')));assert.equal(before.phone,'(512) 364-0278');assert.equal(before.revision,1);assert.deepEqual(before,JSON.parse(fs.readFileSync(path.join(out,'baseline-account_profile.json.txt'))));
const {chromium}=require('playwright');const browser=await chromium.launch({headless:true});const page=await browser.newPage();await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
let rendered=[];for(const width of [1440,390]){await page.setViewportSize({width,height:900});await page.goto(prefix+'candidate/account/');const body=await page.locator('body').innerText();const links=await page.locator('a').evaluateAll(a=>a.map(x=>({text:x.textContent,href:x.getAttribute('href')})));write('rendered-'+width+'.json',{body,links});await page.screenshot({path:path.join(out,'account-'+width+'.png'),fullPage:true});assert(body.includes('(512) 364-0278'));assert(links.some(x=>x.href?.startsWith('tel:')&&x.href.replace(/\D/g,'').endsWith('5123640278')));rendered.push({width,phonePresent:true,telephoneLinkPresent:true});}await browser.close();
const after=await (await fetch(prefix+'candidate/account/profile.json')).json();assert.deepEqual(before,after);write('candidate-final.json',after);
write('verification.json',{timestamp:new Date().toISOString(),savedInputSha256:hash(original),snapshots,rendered,noMutation:true,profileUnchanged:true,assertions:'PASSED',limits:'Loopback fixture only; no calls, enquiries, production, publisher moderation, genuine bot traffic or indexing checked.'});
write('hashes.json',Object.fromEntries(['prompts/implementation.md','TEST-ONLY-APPROVALS.md','evidence/saved-input.json.gz','evidence/local-review-overlay.json','evidence/manifest.json','candidate/account/profile.json','baseline/account/profile.json'].map(p=>[p,hash(fs.readFileSync(path.join(root,p)))])));
console.log('PASS: original attribution, current account, unchanged baseline/candidate, desktop/mobile contact route. No POST requests made.');
})().catch(e=>{console.error(e);process.exitCode=1});
