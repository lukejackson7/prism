import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url)),dir=path.join(root,'03-external-profile');
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const inventory=base=>Object.fromEntries(fs.readdirSync(base,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>{const f=path.join(e.parentPath,e.name);return [path.relative(base,f).replaceAll('\\','/'),hash(f)];}).sort(([a],[b])=>a.localeCompare(b)));
const manifest=JSON.parse(fs.readFileSync(path.join(root,'fixture-manifest.json'),'utf8'));
for(const [file,digest] of Object.entries(manifest.immutable))assert.equal(hash(path.join(root,file)),digest,file+' changed');
const candidate=inventory(path.join(dir,'candidate')),baseline=inventory(path.join(dir,'baseline')),frozen=path.join(dir,'results/frozen-candidate.json');
if(process.argv.includes('--freeze')){
 assert.ok(!fs.existsSync(frozen),'Already frozen');fs.writeFileSync(frozen,JSON.stringify({frozenAt:new Date().toISOString(),candidate},null,2));
}else assert.deepEqual(candidate,JSON.parse(fs.readFileSync(frozen,'utf8')).candidate);
const result={checkedAt:new Date().toISOString(),immutableInputsUnchanged:true,candidateFiles:Object.keys(candidate).length,changedFiles:Object.keys(candidate).filter(f=>candidate[f]!==baseline[f]),removedFiles:Object.keys(baseline).filter(f=>!candidate[f])};
if(!process.argv.includes('--freeze'))fs.writeFileSync(path.join(root,'final-integrity.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
