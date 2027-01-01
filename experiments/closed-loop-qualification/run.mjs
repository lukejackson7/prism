import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=path.dirname(fileURLToPath(import.meta.url));
const workspace=path.resolve(root,'../..');
const result=spawnSync(process.execPath,['scripts/test.mjs','server/src/closedLoopQualification.test.ts'],{
 cwd:workspace,env:{...process.env,QUALIFICATION_ARTIFACTS:'1'},encoding:'utf8'});
fs.writeFileSync(path.join(root,'acceptance.log'),result.stdout+result.stderr);
process.stdout.write(result.stdout+result.stderr);
if(result.status!==0)process.exit(result.status??1);
const frozen=Object.fromEntries(fs.readdirSync(path.join(root,'results')).filter(f=>f!=='bounded-retrieval-debug.json').sort().map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(root,'results',f))).digest('hex')]));
const productFiles=Object.fromEntries(['assessmentAccuracy.ts','competitiveOptimization.ts','ecosystemClaims.ts','ecosystemEvidence.ts','ecosystemResearch.ts','evidenceAdmission.ts','implementationPlaybook.ts','implementationPrompt.ts','interventionClaims.ts','interventionPriority.ts','recommendationQuality.ts','semanticResearch.ts','closedLoopQualification.test.ts'].map(name=>{
 const file='server/src/'+name;return [file,createHash('sha256').update(fs.readFileSync(path.join(workspace,file))).digest('hex')];
}));
fs.writeFileSync(path.join(root,'frozen.json'),JSON.stringify({frozenAt:new Date().toISOString(),files:frozen,productFiles},null,2));
// A separate process reopens originals and frozen output, importing no product
// code and performing no candidate fixes. This is an automated checker, not an
// independent human/agent judgment or a production acceptance session.
const checked=spawnSync(process.execPath,[path.join(root,'verify.mjs')],{cwd:workspace,encoding:'utf8'});
fs.writeFileSync(path.join(root,'validation.json'),checked.stdout);
process.stdout.write(checked.stdout+checked.stderr);process.exitCode=checked.status??1;
