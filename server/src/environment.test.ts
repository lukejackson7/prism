import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {loadEnvironment,keyProblem,envPath,projectRoot,databasePath} from './environment.js';
import {configurationChecks} from './configuration.js';
import {openaiPreset} from './openaiPreset.js';
import {db,migrateCore} from './db.js';
import {initIntelligence} from './intelligenceStore.js';
import {initProspects} from './prospects.js';

test('project environment loads from an absolute path without overwriting inherited values',()=>{
  assert.equal(envPath,path.join(projectRoot,'.env'));assert.equal(path.isAbsolute(envPath),true);assert.equal(databasePath,':memory:');
  const dir=mkdtempSync(path.join(tmpdir(),'prism-env-test-')),file=path.join(dir,'.env');
  try{
    writeFileSync(file,'OPENAI_API_KEY=fixture-file-value\nPORT=4321\n');
    const target:NodeJS.ProcessEnv={OPENAI_API_KEY:'fixture-inherited-value'};
    assert.equal(loadEnvironment(file,target).error,undefined);
    assert.equal(target.OPENAI_API_KEY,'fixture-inherited-value');assert.equal(target.PORT,'4321');
    assert.equal((loadEnvironment(path.join(dir,'missing'),target).error as NodeJS.ErrnoException)?.code,'ENOENT');
  }finally{assert.equal(path.dirname(path.resolve(dir)),path.resolve(tmpdir()));rmSync(dir,{recursive:true,force:true});}
});
test('configuration reports missing and malformed keys, disabled providers, invalid pricing and zero budgets',()=>{
  for(const key of [undefined,'','  ','placeholder','sk-your-key','your_key','sk-test-example',' fixture ','fixture\nvalue'])assert.ok(keyProblem(key));
  assert.equal(keyProblem('fixture-never-used-live'),null);
  const checks=configurationChecks({...openaiPreset,enabled:0,pricing_confirmed:0,budget:0},{daily:0,per_run:0},'');
  for(const name of ['API key availability','Provider enablement','Pricing configuration'])assert.equal(checks.find(c=>c.name===name)?.status,'FAIL');
  assert.equal(checks.find(c=>c.name==='Output tokens')?.status,'PASS');
  assert.equal(configurationChecks(openaiPreset,{daily:2,per_run:1},'fixture-key').every(c=>c.status==='PASS'),true);
});
test('SQLite advanced settings survive initialization and diagnostics identify overrides without resetting limits',()=>{
  migrateCore();initProspects();initIntelligence(false);
  db.prepare("UPDATE intelligence_providers SET enabled=0,model='custom-model',input_rate=7,budget=.1 WHERE provider='openai'").run();
  db.prepare('UPDATE intelligence_limits SET daily=.2,per_run=.05 WHERE id=1').run();initIntelligence(false);
  const p=db.prepare("SELECT * FROM intelligence_providers WHERE provider='openai'").get() as Record<string,any>;
  const limits=db.prepare('SELECT * FROM intelligence_limits WHERE id=1').get() as Record<string,any>;
  assert.equal(p.model,'custom-model');assert.equal(p.enabled,0);assert.equal(p.budget,.1);assert.equal(limits.daily,.2);
  const checks=configurationChecks(p,limits,'fixture-key');
  assert.equal(checks.find(c=>c.name==='Model configuration')?.status,'WARNING');assert.equal(checks.find(c=>c.name==='Provider enablement')?.status,'FAIL');
  assert.match(checks.find(c=>c.name==='Model configuration')!.detail,/SQLite overrides/);
  const mid=db.prepare("INSERT INTO markets(name,industry,location) VALUES('Fixture','Roofing','Austin')").run().lastInsertRowid;
  const prompt=db.prepare('INSERT INTO market_prompts(market_id) VALUES(?)').run(mid).lastInsertRowid;
  const version=db.prepare("INSERT INTO prompt_versions(prompt_id,query,service,location,intent) VALUES(?,'Roofers in Austin','Roofing','Austin','Find provider')").run(prompt).lastInsertRowid;
  const run=db.prepare("INSERT INTO market_runs(market_id,version_id,provider,channel,requested_model,requested_at,cache_key) VALUES(?,?,'openai','Discovery','custom-model','2026-12-14','fixture-pending')").run(mid,version).lastInsertRowid;
  db.prepare("INSERT INTO provider_responses(id,model,status) VALUES(?,'custom-model','pending')").run(run);
  initIntelligence(false);assert.equal((db.prepare('SELECT status FROM provider_responses WHERE id=?').get(run) as any).status,'pending','doctor initialization must not interrupt active runs');
});
