import {readdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const discovered=readdirSync('server/src',{recursive:true}).filter(name=>name.endsWith('.test.ts')).map(name=>'server/src/'+name);
const requested=process.argv.slice(2);
if(requested.some(path=>!discovered.includes(path)))throw new Error('Select existing server/src/*.test.ts files.');
const tests=requested.length?requested:discovered;
if(!tests.length)throw new Error('No tests discovered');
const env={...process.env,DATABASE_PATH:':memory:',NODE_ENV:'test'};
for(const key of Object.keys(env)){
  if (/(API_KEY|ACCESS_TOKEN)$/.test(key)) delete env[key];
}
const result=spawnSync(process.execPath,['--import','tsx','--test','--test-concurrency=1',...tests],{stdio:'inherit',env});
process.exitCode=result.status??1;
