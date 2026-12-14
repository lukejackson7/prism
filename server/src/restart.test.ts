import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
test('real process restart retains SQLite authorization and never repeats dispatched requests with uncertain completion',()=>{
  const folder=mkdtempSync(path.join(tmpdir(),'prism-restart-'));
  try{
    const env={...process.env,DATABASE_PATH:path.join(folder,'isolated.sqlite'),OPENAI_API_KEY:'fixture-never-live',NODE_ENV:'test'};
    const run=(mode:string)=>spawnSync(process.execPath,['--import','tsx','server/src/restartFixture.ts',mode],{env,encoding:'utf8',timeout:20000});
    const seed=run('seed');assert.equal(seed.status,0,seed.stderr);assert.equal(seed.stdout,'DISPATCHED');
    const restarted=run('resume');assert.equal(restarted.status,0,restarted.stderr);
    const result=JSON.parse(restarted.stdout);assert.equal(result.phase,'paused');assert.match(result.error,/uncertain completion or billing/);
    assert.equal(result.runs,1);assert.equal(result.status,'interrupted');assert.ok(result.reserved>0);
  }finally{rmSync(folder,{recursive:true,force:true});}
});
