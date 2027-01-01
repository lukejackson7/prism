import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {gunzipSync} from 'node:zlib';
process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';
for(const k of Object.keys(process.env))if(/API_KEY|ACCESS_TOKEN|SECRET|PASSWORD/i.test(k))delete process.env[k];
globalThis.fetch=async()=>{throw Error('Acceptance setup is offline; no research requests');};
const {generateImplementationPrompt}=await import('../../server/src/implementationPrompt.js');
const {packageConfiguration}=await import('../../src/implementationConfiguration.js');
const {validateExternalReview,externalOpportunities}=await import('../../server/src/ecosystemClaims.js');
const {optimizationPlan}=await import('../../server/src/optimization.js');
const ecosystemHash=(v:any)=>crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex');
const root=path.resolve('experiments/closed-loop-expansion');
const hash=(x:any)=>crypto.createHash('sha256').update(x).digest('hex');
const esc=(x:any)=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const names=['01-premier-technical-entity','02-strategic-evidence','03-external-profile'];
const summary=[];
for(const name of names){
 const dir=path.join(root,name),bytes=fs.readFileSync(path.join(dir,'evidence/saved-input.json.gz')),saved=JSON.parse(gunzipSync(bytes).toString());
 if(fs.existsSync(path.join(dir,'prompts/implementation.md')))continue;
 for(const part of ['prompts','baseline/site','candidate/site','baseline/deliverables','candidate/deliverables','results'])fs.mkdirSync(path.join(dir,part),{recursive:true});
 const raw=saved.raw;
 let assessment=saved.assessment,configuration:any=packageConfiguration('initial'),review:any;
 if(name==='01-premier-technical-entity'){
  configuration.modules=['technical','entity','structured-data','findings','environment','testing-tools'];
 }else if(name==='02-strategic-evidence'){
  configuration.contentDevelopment=true;
  raw.ecosystemResearch=saved.ecosystemResearch;
  assessment={business:saved.business,website:saved.website,date:saved.auditDate,title:'Saved research-plan acceptance replay',summary:'Unchanged saved research assessment projected into the existing prompt contract.',plan:'',pages:raw.pages.length,technical:raw.score??null,auditDate:saved.auditDate,visibility:null,count:0,samples:[],findings:[],limitations:[saved.provenance,'Issuer originals not present in the retained source set must remain unavailable, not reconstructed from model summaries.'],delivered:[],competitors:[],industry:'Custom home builders',services:(raw.analysis?.services??[]).map((s:any)=>s.value),verification:raw.verification,optimizationPlan:saved.savedPlan};
 }else{
  const e=structuredClone(saved.ecosystemResearch);
  const comparison=e.claims.comparisons.find((c:any)=>c.external.field==='phone'&&c.external.url==='https://roofing-company-nearme.com/roofer/austin-tx/caden-roofing'&&c.external.value==='561-377-6341');
  if(!comparison)throw Error('Saved external discrepancy missing');
  const after=comparison.official.find((c:any)=>c.value==='(512) 364-0278');
  review=validateExternalReview(e,{comparisonId:comparison.id,evidenceHash:ecosystemHash(e.sources),sourceHash:e.sourceHash,beforeClaimId:comparison.external.id,afterClaimId:after.id,proposer:'Saved ecosystem comparison extractor',reviewer:'Acceptance operator: retained-source and local-fixture authorization review',sameEntityAndRole:true,currentFactsVerified:true,ownerApproved:true,separateScopeApproved:true,customerBenefit:'Make the isolated profile inquiry phone match the official retained business contact so a buyer reaches the intended contact route.',permissionReference:'TEST-ONLY-APPROVALS.md: local fixture owner role and separately agreed single-profile correction scope only; NOT current business or publisher approval',validationPlan:'Independent checker reopens both dated retained originals, inspects the actual local profile diff and persisted public contact route, and verifies scope, rollback and fixture-only authority.',accessMode:'authorized account edit',estimatedHours:1});
  e.reviews=[review];raw.ecosystemResearch=e;raw.industry=assessment.industry;
  // Use the existing production synthesis and review contracts, without research or hand-written tasks.
  const plan=optimizationPlan(raw,{observations:(assessment.samples??[]).map((s:any)=>({...s,id:s.responseId,query:s.prompt})),count:assessment.count});
  assessment={...assessment,optimizationPlan:plan};
  fs.writeFileSync(path.join(dir,'evidence/local-review-overlay.json'),JSON.stringify({notice:'Synthetic authorization applies only to the local retained-snapshot fixture. Booleans in the existing review contract do not establish current real-world facts, owner consent, publisher access or authority. Original saved input is unchanged.',review,evidence:e,externalOpportunities:externalOpportunities(raw)},null,2));
  configuration=packageConfiguration('growth');configuration.modules=['findings','entity','external','environment','testing-tools'];
  configuration.recurring={reportingPeriod:'Isolated acceptance fixture period, beginning at setup; not a real client billing period',previousResults:'No prior deliveries inside this new isolated fixture; real engagement history unknown.',completedOptimizations:'Zero edits in the pristine local fixture; no claim about real previous work.',remainingAllowances:{existingPages:4,contentAssets:2,outreachPitches:10,quarterlyResearchAssets:1}};
  const account={fixtureOnly:true,id:'caden-retained-directory',listingUrl:comparison.external.url,name:'Caden Roofing',phone:comparison.external.value,website:assessment.website,description:'',revision:1};
  for(const variant of ['baseline','candidate']){fs.mkdirSync(path.join(dir,variant,'account'),{recursive:true});fs.writeFileSync(path.join(dir,variant,'account/profile.json'),JSON.stringify(account,null,2));fs.writeFileSync(path.join(dir,variant,'account/activity.json'),'[]');}
 }
 const prompt=generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId:saved.reportId,revision:saved.revision,auditId:saved.auditId,configuration});
 fs.writeFileSync(path.join(dir,'prompts/implementation.md'),prompt.markdown);fs.writeFileSync(path.join(dir,'prompts/independent-testing.md'),prompt.testingMarkdown);
 fs.writeFileSync(path.join(dir,'evidence/generator-input.json'),JSON.stringify({assessment,analysis:raw.analysis,pages:raw.pages,reportId:saved.reportId,revision:saved.revision,auditId:saved.auditId,configuration},null,2));
 const manifest:any={createdAt:new Date().toISOString(),scenario:name,sourceSha256:hash(bytes),templateVersion:prompt.templateVersion,mode:prompt.mode,configuration:prompt.configuration,promptSourceHash:prompt.sourceHash,implementationSha256:hash(prompt.markdown),testingSha256:hash(prompt.testingMarkdown),limitations:'Retained extracted text/metadata/schema objects in synthetic wrapper. Not original HTML/CSS/CMS or real profile account. No new defects or missing claims injected.',pages:[]};
 const seen=new Set();
 for(const p of raw.pages){
  const u=new URL(p.url);const file=path.join(u.pathname.replace(/^\//,''),'index.html').replaceAll('\\','/');
  if(seen.has(file)){manifest.pages.push({url:p.url,aliasOf:file});continue;}seen.add(file);
  const links=(p.links??[]).filter((l:any)=>{try{return new URL(l).hostname===new URL(assessment.website).hostname&&raw.pages.some((q:any)=>new URL(q.url).pathname===new URL(l).pathname)}catch{return false;}});
  const schema=(p.structuredData??[]).map((s:any)=>`<script type="application/ld+json">${JSON.stringify(s).replaceAll('<','\\u003c')}</script>`).join('');
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(p.title)}</title><meta name="description" content="${esc(p.description)}"><link rel="canonical" href="${esc(p.canonical)}">${schema}<style>body{font:18px/1.6 system-ui;max-width:70rem;margin:auto;padding:1rem;overflow-wrap:anywhere}aside{border:2px solid;padding:1rem}nav a{display:inline-block;margin:.4rem}article{white-space:pre-wrap}</style></head><body><aside>ISOLATED ACCEPTANCE TEST — retained-evidence reconstruction, not production. Original layout, forms and integrations unavailable. JSON-LD serializes only retained projected schema objects.</aside><nav aria-label="Retained internal destinations">${links.map((l:any)=>`<a href="${esc(new URL(l).pathname)}">${esc(new URL(l).pathname)}</a>`).join('')}</nav><main><h1>${esc(p.h1?.[0]||p.title)}</h1><article data-retained-text>${esc(p.text)}</article></main></body></html>`;
  for(const variant of ['baseline','candidate']){const target=path.join(dir,variant,'site',file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,html);}
  manifest.pages.push({url:p.url,file,baselineSha256:hash(html),retainedTextSha256:hash(p.text),retainedSchemaSha256:hash(JSON.stringify(p.structuredData??[]))});
 }
 fs.writeFileSync(path.join(dir,'evidence/manifest.json'),JSON.stringify(manifest,null,2));
 summary.push({scenario:name,business:assessment.business,mode:prompt.mode,source:saved.provenance??`Saved assessment ${saved.reportId} revision ${saved.revision}, audit ${saved.auditId}`,templateVersion:prompt.templateVersion,contentDevelopment:prompt.configuration.contentDevelopment,scope:prompt.markdown.slice(prompt.markdown.indexOf('## Consolidated'),prompt.markdown.indexOf('## Shared acceptance'))});
}
if(summary.length===names.length)fs.writeFileSync(path.join(root,'selection-generated.json'),JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary.map(s=>({...s,scope:s.scope.slice(0,800)})),null,2));
