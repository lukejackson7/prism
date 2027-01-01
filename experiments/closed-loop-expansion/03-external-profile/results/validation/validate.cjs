const fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../..'),out=__dirname;
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const files=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(d,e.name)):[path.relative(root,path.join(d,e.name)).replaceAll('\\','/')]);
(async()=>{
const bytes=fs.readFileSync(path.join(root,'evidence/saved-input.json.gz')),s=JSON.parse(zlib.gunzipSync(bytes));
const url='https://roofing-company-nearme.com/roofer/austin-tx/caden-roofing';
const src=s.ecosystemResearch.sources.find(x=>x.url===url),official=s.ecosystemResearch.officialPages.find(x=>x.url==='https://cadenroofing.com/');
const source={savedHash:hash(bytes),auditDate:s.auditDate,directory:src,official,overlayReview:read('evidence/local-review-overlay.json').review};
fs.writeFileSync(path.join(out,'original-source.json'),JSON.stringify(source,null,2));
const a=files(path.join(root,'baseline')),b=files(path.join(root,'candidate'));
const rel=new Set([...a.map(x=>x.slice(9)),...b.map(x=>x.slice(10))]);
const diff=[...rel].map(f=>{const p=path.join(root,'baseline',f),q=path.join(root,'candidate',f);return {file:f,baseline:fs.existsSync(p)?hash(fs.readFileSync(p)):null,candidate:fs.existsSync(q)?hash(fs.readFileSync(q)):null}});
const frozen=read('results/frozen-candidate.json');
const result={at:new Date().toISOString(),diff,changed:diff.filter(x=>x.baseline!==x.candidate),frozenMatches:Object.entries(frozen.candidate).map(([file,h])=>({file,match:hash(fs.readFileSync(path.join(root,'candidate',file)))===h})),baseline:read('baseline/account/profile.json'),candidate:read('candidate/account/profile.json'),activity:read('candidate/account/activity.json'),http:[],render:[]};
for(const branch of ['baseline','candidate'])for(const dest of ['account/','account/edit','account/profile.json','account/activity.json','site/']){
 const u=`http://127.0.0.1:3050/03-external-profile/${branch}/${dest}`;
 try {const r=await fetch(u);const body=await r.text();result.http.push({url:u,status:r.status,headers:Object.fromEntries(r.headers),body});}catch(e){result.http.push({url:u,error:String(e)})}
}
let browser;try{browser=await chromium.launch({headless:true});for(const width of [1440,390])for(const branch of ['baseline','candidate']){
const page=await browser.newPage({viewport:{width,height:900}});await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
await page.goto(`http://127.0.0.1:3050/03-external-profile/${branch}/account/`);
result.render.push({width,branch,...await page.evaluate(()=>({text:document.body.innerText,links:[...document.querySelectorAll('a')].map(x=>({text:x.textContent,href:x.getAttribute('href')})),overflow:document.documentElement.scrollWidth>innerWidth}))});
await page.keyboard.press('Tab');result.render.at(-1).firstTab=await page.evaluate(()=>({tag:document.activeElement.tagName,text:document.activeElement.textContent,href:document.activeElement.getAttribute('href')}));
await page.screenshot({path:path.join(out,`${branch}-${width}.png`),fullPage:true});await page.close();}
}catch(e){result.browserError=String(e)}finally{if(browser)await browser.close()}
const prompt=fs.readFileSync(path.join(root,'prompts/independent-testing.md'),'utf8');
result.providers=prompt.split('\n').filter(l=>l.startsWith('- ')&&l.includes('Verification:')).map(l=>({providerControl:l.slice(2,l.indexOf(' [')),relevantUrls:[url,...s.ecosystemResearch.officialPages.map(p=>p.url)],previous:{declared:'Retained page metadata only; origin robots merge/path rules unavailable',diagnostic:'Retained observations; not current provider test',genuineTraffic:'UNKNOWN',indexing:'UNKNOWN'},current:{declared:'BLOCKED current origin access; fixture noindex preserved',diagnostic:'Local GET/render only',genuineTraffic:'UNKNOWN',indexing:'UNKNOWN'},method:'Original retained source and byte-equal diff; no live provider requests',changes:'None',restrictions:'Isolation retained; production publishing/security preferences unknown',evidence:'original-source.json, checks.json',limitations:'Offline test; no trusted logs, console exports or provider verification; current rollout not reverified'}));
fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify({changed:result.changed,frozenMatch:result.frozenMatches.every(x=>x.match),http:result.http.map(x=>({url:x.url,status:x.status,error:x.error,type:x.headers?.['content-type']})),render:result.render,browserError:result.browserError,providerCount:result.providers.length},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
