import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

test('unchanged derived plans survive process restarts; changed evidence and damaged cache entries are recalculated',()=>{
 fs.mkdirSync('tmp',{recursive:true});
 const folder=fs.mkdtempSync(path.resolve('tmp/plan-persistence-'));
 const database=path.join(folder,'isolated.db');
 const source=`
  import assert from 'node:assert/strict';
  import {db} from './server/src/db.ts';
  import {optimizationPlan,planWork} from './server/src/optimization.ts';
  const raw=JSON.parse(process.env.PLAN_TEST_INPUT);
  if(process.env.PLAN_TEST_DAMAGE)db.exec("UPDATE optimization_plan_cache SET payload='damaged'");
  const result=optimizationPlan(raw);assert.equal(result.opportunities.length,0);
  result.opportunities.push({problem:'must not affect cached results'});
  assert.equal(optimizationPlan(raw).opportunities.length,0);
  console.log(JSON.stringify(planWork));db.close();
 `;
 const run=(input:unknown,damage=false)=>JSON.parse(execFileSync(process.execPath,['--import','tsx','--input-type=module','-e',source],{encoding:'utf8',windowsHide:true,env:{...process.env,NODE_ENV:'test',DATABASE_PATH:database,PLAN_TEST_INPUT:JSON.stringify(input),PLAN_TEST_DAMAGE:damage?'yes':''}}).trim());
 const input={pages:[],findings:[]};
 assert.equal(run(input).computations,1);
 const reused=run(input);assert.equal(reused.computations,0);assert.equal(reused.diskHits,1);
 assert.equal(run({...input,limitations:['Changed sampled evidence']}).computations,1);
 assert.equal(run(input,true).computations,1);
});
