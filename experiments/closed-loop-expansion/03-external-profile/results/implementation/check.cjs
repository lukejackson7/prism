// Read-only independent verification pass: reopen original bytes and persisted state.
const fs=require('fs'), z=require('zlib'), path=require('path'), assert=require('assert/strict');
const root=path.resolve(__dirname,'../..');
(async()=>{
 const s=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(root,'evidence/saved-input.json.gz'))));
 const source=s.ecosystemResearch.sources.find(x=>x.url==='https://roofing-company-nearme.com/roofer/austin-tx/caden-roofing');
 const t=source.passages[0].excerpt;
 assert(t.includes('Contact & quick facts (512) 364-0278'));
 assert(t.includes('No sign-up needed.Phone: 561-377-6341'));
 const origin='http://127.0.0.1:3050/03-external-profile/';
 const get=async p=>fetch(origin+p).then(r=>{assert.equal(r.status,200);return r.json()});
 const baseline=await get('baseline/account/profile.json'),candidate=await get('candidate/account/profile.json');
 assert.deepEqual(candidate,baseline);
 assert.equal(candidate.revision,1);
 const activityResponse=await fetch(origin+'candidate/account/activity.json');
 const activityText=await activityResponse.text();
 let activity;try{activity=JSON.parse(activityText)}catch{activity={status:activityResponse.status,contentType:activityResponse.headers.get('content-type'),verdict:'BLOCKED: documented audit URL returned HTML, not JSON. No claim of audit-log verification.'}}
 const prompt=fs.readFileSync(path.join(root,'prompts/implementation.md'),'utf8');
 const registry=prompt.split('\n').filter(x=>x.startsWith('- ')&&x.includes(' [')&&x.includes('Verification:'));
 const matrix=registry.map(x=>({providerControl:x.slice(2,x.indexOf(' [')), relevantUrls:['https://roofing-company-nearme.com/roofer/austin-tx/caden-roofing',...s.raw.pages.map(p=>p.url)],previousCondition:{declared:'Historical page meta/canonical/status retained in retained-inspection.json; full current origin robots policies unavailable',diagnostic:'Historical scoped rendering only',genuineTraffic:'UNKNOWN',indexing:'UNKNOWN'},currentCondition:{declared:'BLOCKED current external requests; loopback deliberate noindex unchanged',diagnostic:'Account and local wrapper GET 200 only; not provider access',genuineTraffic:'UNKNOWN',indexing:'UNKNOWN'},verificationMethod:'Reopened immutable saved input; current live origin/control documentation/log/console verification unavailable within authorization',implementedChanges:'None',remainingRestrictions:'All retained; no publishing/security policy modifications authorized',evidence:['retained-inspection.json','http-before.json'],limitations:'Original CMS/edge/robots/sitemap/live canonical destinations and production console exports unavailable; control rollout not reverified. All missing checks BLOCKED.'}));
 fs.writeFileSync(path.join(__dirname,'provider-matrix.json'),JSON.stringify(matrix,null,2));
 fs.writeFileSync(path.join(__dirname,'independent-check.json'),JSON.stringify({at:new Date().toISOString(),sourceAt:source.passages[0].observedAt,originalListingAlreadyCorrect:true,publisherFooterMisattributed:true,baselineEqualsCandidate:true,revision:candidate.revision,activity,registryControls:matrix.length,safety:'PASSED: unchanged authorized surface',task3:'BLOCKED: original attribution contradicts proposed discrepancy',task1:'BLOCKED: read-only website; facts unresolved',task5:'BLOCKED: read-only website; biographies unapproved',production:'BLOCKED',visibility:'BLOCKED'},null,2));
 console.log('Read-only independent check passed; '+matrix.length+' registry entries covered with explicit limits.');
})().catch(e=>{console.error(e);process.exitCode=1});
