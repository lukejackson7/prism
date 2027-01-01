import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const inventory=dir=>Object.fromEntries(fs.readdirSync(dir,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>{const file=path.join(e.parentPath,e.name);return [path.relative(dir,file).replaceAll('\\','/'),hash(file)];}).sort(([a],[b])=>a.localeCompare(b)));
const manifest=JSON.parse(fs.readFileSync(path.join(root,'evidence/manifest.json'),'utf8'));
assert.equal(hash(path.join(root,'evidence/assessment-43.json.gz')),manifest.sourceSha256);
assert.equal(hash(path.resolve(manifest.source)),manifest.sourceSha256);
assert.equal(hash(path.join(root,'prompts/implementation.md')),manifest.implementationSha256);
assert.equal(hash(path.join(root,'prompts/independent-testing.md')),manifest.testingSha256);
const baseline=inventory(path.join(root,'baseline/site'));
assert.deepEqual(baseline,Object.fromEntries(manifest.pages.map(p=>[p.file,p.baselineSha256]).sort(([a],[b])=>a.localeCompare(b))));
const candidate=inventory(path.join(root,'candidate/site'));
const freezeFile=path.join(root,'results/frozen-candidate.json');
if(process.argv.includes('--freeze')){
 assert.ok(!fs.existsSync(freezeFile),'Frozen candidate already exists');
 fs.writeFileSync(freezeFile,JSON.stringify({frozenAt:new Date().toISOString(),candidate},null,2));
}else{
 assert.deepEqual(candidate,JSON.parse(fs.readFileSync(freezeFile,'utf8')).candidate,'Candidate changed during validation');
 fs.writeFileSync(path.join(root,'results/final-integrity.json'),JSON.stringify({verifiedAt:new Date().toISOString(),sourceOriginalUnchanged:true,sourceCopyUnchanged:true,baselineUnchanged:true,promptsUnchanged:true,candidateUnchangedSinceFreeze:true,changedFiles:Object.keys(candidate).filter(file=>baseline[file]!==candidate[file]),removedFiles:Object.keys(baseline).filter(file=>!candidate[file]),candidate},null,2));
}
console.log(JSON.stringify({sourceOriginalUnchanged:true,baselineUnchanged:true,promptsUnchanged:true,candidateFiles:Object.keys(candidate).length,changedFiles:Object.keys(candidate).filter(file=>baseline[file]!==candidate[file])},null,2));
