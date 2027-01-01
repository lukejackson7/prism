import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';
globalThis.fetch=async()=>{throw Error('Offline acceptance verification forbids new research');};
const {generateImplementationPrompt}=await import('../../server/src/implementationPrompt.js');
const root='experiments/closed-loop-expansion';
for(const row of JSON.parse(fs.readFileSync(root+'/selection.json','utf8')).selected){
 const dir=path.join(root,row.scenario),input=JSON.parse(fs.readFileSync(dir+'/evidence/generator-input.json','utf8'));
 const p=generateImplementationPrompt(input);
 assert.equal(p.markdown,fs.readFileSync(dir+'/prompts/implementation.md','utf8'),row.scenario+' implementation');
 assert.equal(p.testingMarkdown,fs.readFileSync(dir+'/prompts/independent-testing.md','utf8'),row.scenario+' independent testing');
 console.log(row.scenario+': both prompts byte-identical to unchanged generator output');
}
for(const name of ['implementation','independent-testing'])assert.deepEqual(fs.readFileSync(root+'/03-external-profile/prompts/'+name+'.md'),fs.readFileSync(root+'/profile-source-faithful/03-external-profile/prompts/'+name+'.md'));
console.log('Source-faithful repeat prompts match the first external run byte-for-byte.');
