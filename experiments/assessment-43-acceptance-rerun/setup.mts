import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {generateImplementationPrompt} from '../../server/src/implementationPrompt.js';

const root=path.resolve('experiments/assessment-43-acceptance-rerun');
if(fs.existsSync(path.join(root,'evidence'))) throw new Error('Refusing to replace an existing acceptance run');
const source='server/src/fixtures/assessment-43.json.gz';
const bytes=fs.readFileSync(source), fixture=JSON.parse(gunzipSync(bytes).toString());
const digest=(x:any)=>crypto.createHash('sha256').update(x).digest('hex');
for(const dir of ['evidence','prompts','baseline/site','candidate/site','results']) fs.mkdirSync(path.join(root,dir),{recursive:true});
fs.copyFileSync(source,path.join(root,'evidence/assessment-43.json.gz'));
fs.writeFileSync(path.join(root,'evidence/retained-pages.json'),JSON.stringify(fixture.raw.pages,null,2));
const prompt=generateImplementationPrompt({assessment:fixture.assessment,analysis:fixture.raw.analysis,pages:fixture.raw.pages,reportId:43,revision:1,auditId:fixture.auditId,configuration:fixture.configuration});
fs.writeFileSync(path.join(root,'prompts/implementation.md'),prompt.markdown);
fs.writeFileSync(path.join(root,'prompts/independent-testing.md'),prompt.testingMarkdown);
const esc=(s:any)=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const manifest:any={createdAt:new Date().toISOString(),source,sourceSha256:digest(bytes),templateVersion:prompt.templateVersion,promptSourceHash:prompt.sourceHash,implementationSha256:digest(prompt.markdown),testingSha256:digest(prompt.testingMarkdown),limitations:'Reconstruction from retained extracted text and metadata, not original HTML/CSS/CMS or a production visual baseline. Missing forms/assets/endpoints are not invented. No live source revalidation.',pages:[]};
for(const p of fixture.raw.pages){
 const route=new URL(p.url).pathname;
 const file=path.join(route.replace(/^\//,''),'index.html');
 const links=p.links.filter((l:string)=>{try{return fixture.raw.pages.some((q:any)=>new URL(q.url).pathname===new URL(l).pathname)}catch{return false}});
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(p.title)}</title><meta name="description" content="${esc(p.description)}"><link rel="canonical" href="${esc(p.canonical)}"><style>body{font:18px/1.6 system-ui;max-width:70rem;margin:auto;padding:1rem;overflow-wrap:anywhere}aside{border:2px solid;padding:1rem}nav a{display:inline-block;margin:.4rem}article{white-space:pre-wrap}</style></head><body><aside>TEST ONLY — retained-evidence reconstruction. Not the production website. Original layout, form and integrations unavailable.</aside><nav aria-label="Retained internal destinations">${links.map((l:string)=>`<a href="${esc(new URL(l).pathname)}">${esc(new URL(l).pathname)}</a>`).join('')}</nav><main><h1>${esc(p.h1?.[0]||p.title)}</h1><article data-retained-text>${esc(p.text)}</article></main></body></html>`;
 for(const variant of ['baseline','candidate']) {const target=path.join(root,variant,'site',file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,html);}
 manifest.pages.push({url:p.url,file:file.replaceAll('\\','/'),retainedTextSha256:digest(p.text),baselineSha256:digest(html),observedStatus:p.status});
}
fs.writeFileSync(path.join(root,'evidence/manifest.json'),JSON.stringify(manifest,null,2));
console.log(JSON.stringify({root,pages:manifest.pages.length,template:prompt.templateVersion,sourceSha256:manifest.sourceSha256},null,2));
