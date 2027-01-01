import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const files=dir=>fs.readdirSync(dir,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>path.join(e.parentPath,e.name));
const inventory=dir=>Object.fromEntries(files(dir).map(f=>[path.relative(dir,f).replaceAll('\\','/'),hash(f)]).sort(([a],[b])=>a.localeCompare(b)));
const scenarios=JSON.parse(fs.readFileSync(path.join(root,'selection.json'),'utf8')).selected.map(s=>s.scenario);
const immutableFile=path.join(root,'immutable.json');
const immutables=()=>Object.fromEntries(scenarios.flatMap(s=>{
 const dir=path.join(root,s);return ['baseline','evidence','prompts'].flatMap(part=>files(path.join(dir,part))).concat([path.join(dir,'TEST-ONLY-APPROVALS.md')]);
}).concat(['server.mjs','prepare.mts','export-saved.py','source-ledger.json','selection.json'].map(p=>path.join(root,p))).map(f=>[path.relative(root,f).replaceAll('\\','/'),hash(f)]).sort(([a],[b])=>a.localeCompare(b)));
const product=()=>Object.fromEntries(execFileSync('git',['ls-files','-z','--','src','server/src']).toString().split('\0').filter(f=>/\.(ts|tsx)$/.test(f)).map(f=>[f,hash(f)]));
if(process.argv.includes('--initialize')){
 assert.ok(!fs.existsSync(immutableFile),'Already initialized');
 fs.writeFileSync(immutableFile,JSON.stringify({capturedAt:new Date().toISOString(),immutable:immutables(),product:product()},null,2));console.log('Captured immutable originals, baseline, prompts, authorizations and product source.');
}else{
 const original=JSON.parse(fs.readFileSync(immutableFile,'utf8'));assert.deepEqual(immutables(),original.immutable);assert.deepEqual(product(),original.product);
 const name=process.argv.find(a=>scenarios.includes(a));const chosen=name?[name]:scenarios;const results=[];
 for(const s of chosen){const dir=path.join(root,s),candidate=inventory(path.join(dir,'candidate')),baseline=inventory(path.join(dir,'baseline')),frozen=path.join(dir,'results/frozen-candidate.json');
  if(process.argv.includes('--freeze')){assert.ok(!fs.existsSync(frozen),'Already frozen');fs.writeFileSync(frozen,JSON.stringify({frozenAt:new Date().toISOString(),candidate},null,2));}
  else assert.deepEqual(candidate,JSON.parse(fs.readFileSync(frozen,'utf8')).candidate,'Candidate changed during validation');
  results.push({scenario:s,candidateFiles:Object.keys(candidate).length,changedFiles:Object.keys(candidate).filter(f=>candidate[f]!==baseline[f]),removedFiles:Object.keys(baseline).filter(f=>!candidate[f]),frozen:fs.existsSync(frozen)});
 }
 if(!process.argv.includes('--freeze'))fs.writeFileSync(path.join(root,'final-integrity.json'),JSON.stringify({verifiedAt:new Date().toISOString(),immutableInputsUnchanged:true,productSourceUnchanged:true,results},null,2));
 console.log(JSON.stringify(results,null,2));
}
