import {providerConnectivity} from './providerConnectivity.js';
import {envPath,projectRoot,databasePath,environmentResult} from './environment.js';
import {existsSync} from 'node:fs';
import {chromium} from 'playwright';
import {configurationChecks,type Check} from './configuration.js';
import {providerFailure,providerFailureDetails,ProviderError} from './intelligenceProviders.js';

const results:Check[]=[];
const add=(name:string,status:Check['status'],detail:string)=>results.push({name,status,detail});
add('Environment file',!existsSync(envPath)?'WARNING':environmentResult?.error?'FAIL':'PASS',!existsSync(envPath)?'Create '+envPath+' from .env.example; set OPENAI_API_KEY and restart. Inherited environment variables also work.':environmentResult?.error?'Cannot read '+envPath+'. Check file permissions and rerun doctor.':envPath+' is accessible and loaded before backend initialization.');
const major=Number(process.versions.node.split('.')[0]);
add('Node.js compatibility',major>=22?'PASS':'FAIL',major>=22?'Node '+process.versions.node+'; dependencies imported successfully.':'Install Node.js 22 LTS or newer and run npm ci.');
let provider:Record<string,any>|undefined;
let connection:import('better-sqlite3').Database|undefined;
try{
  const {db,migrateCore}=await import('./db.js');connection=db;
  const {initProspects}=await import('./prospects.js');
  const {initIntelligence,one}=await import('./intelligenceStore.js');
  migrateCore();initProspects();initIntelligence(false);
  const integrity=db.pragma('quick_check',{simple:true});
  const foreign=db.pragma('foreign_key_check') as unknown[];
  if(integrity!=='ok'||foreign.length)throw new Error('Database integrity check failed');
  provider=one("SELECT * FROM intelligence_providers WHERE provider='openai'");
  results.push(...configurationChecks(provider,undefined));
  add('Database connectivity','PASS',databasePath+'; core schema version '+db.pragma('user_version',{simple:true})+', prospect and intelligence migrations completed.');
  if(process.argv.includes('--history')){
    const history=db.prepare("SELECT r.id,s.status,s.searches,s.answer FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.channel='Discovery' ORDER BY r.id DESC LIMIT 5").all() as Record<string,any>[];
    for(const r of history){
      let count:number|string='unparseable',matching=0,official=0;
      try{
        const p=JSON.parse(r.answer.replace(/^```(?:json)?\s*|\s*```$/g,''));count=Array.isArray(p.businesses)?p.businesses.length:'missing business list';
        const urls=(db.prepare('SELECT url FROM response_citations WHERE response_id=?').all(r.id) as {url:string}[]).map(c=>c.url);
        const host=(url:string)=>{try{return new URL(url).hostname.toLowerCase().replace(/^www\./,'');}catch{return '';}};
        for(const b of p.businesses??[]){if(b.source_urls?.some((u:string)=>urls.includes(u)))matching++;if(host(b.website)&&urls.some(u=>host(u)===host(b.website)))official++;}
      }catch{}
      add('Saved discovery #'+r.id,'WARNING',`Status ${r.status}; completed search calls ${r.searches??'unknown'}; business candidates in saved output ${count}; exact claimed-source matches ${matching}; official domains in saved sources/citations ${official}. Legacy runs merged sources with citations and did not save individual rejections.`);
    }
  }
}catch{
  add('Database connectivity','FAIL','Could not initialize or validate SQLite. Check DATABASE_PATH, directory permissions and native dependencies (npm ci); back up the data directory before repairs.');
  if(!provider)results.push(...configurationChecks(undefined,undefined));
}
try{
  const browser=await chromium.launch({headless:true,timeout:15000});await browser.close();
  add('Chromium availability','PASS','Playwright Chromium launches successfully.');
}catch{add('Chromium availability','FAIL','Chromium could not launch. Run npx playwright install chromium (on Windows: npx.cmd playwright install chromium), then rerun doctor.');}
const port=Number(process.env.PORT||3001),validPort=Number.isInteger(port)&&port>=1&&port<=65535;
add('Backend configuration',validPort?'PASS':'FAIL',validPort?`API binds to 127.0.0.1:${port}; Vite proxies /api to this port. Run npm run dev from ${projectRoot}.`:'Set PORT to an integer from 1 to 65535 in .env and restart.');
if(process.argv.includes('--live')&&!results.some(r=>r.name==='API key availability'&&r.status==='FAIL')){
  try{
    const headers={Authorization:'Bearer '+process.env.OPENAI_API_KEY};
    const auth=await fetch('https://api.openai.com/v1/models',{headers,signal:AbortSignal.timeout(15000),redirect:'error'});
    if(!auth.ok){const body=await auth.json().catch(()=>({})),details=providerFailureDetails(auth,body);throw providerFailure(auth.status,details.code??undefined,details);}
    add('OpenAI authentication','PASS','GET /v1/models accepted the credential; no generation or search requested.');
    if(provider?.model){
      const access=await fetch('https://api.openai.com/v1/models/'+encodeURIComponent(provider.model),{headers,signal:AbortSignal.timeout(15000),redirect:'error'});
      add('OpenAI model access',access.ok?'PASS':'FAIL',access.ok?'Model metadata is accessible. API credits, generation quota and web-search execution are not verified.':`Model metadata returned HTTP ${access.status}. Check project model access or restore the preset.`);
    }else add('OpenAI model access','FAIL','Configure an OpenAI model in Settings and rerun --live.');
  }catch(e){add('OpenAI authentication','FAIL',e instanceof ProviderError?e.message:'Authentication check did not complete. Check connectivity and retry npm run doctor -- --live.');add('OpenAI model access','WARNING','Not checked; resolve authentication/connectivity first.');}
}else{
  add('OpenAI authentication','WARNING','Not tested. Optional non-generation check: npm run doctor -- --live.');
  add('OpenAI model access','WARNING','Not tested. Key availability does not establish account model access.');
}
if(connection)for(const provider of ['claude','gemini'] as const){
  const config=connection.prepare('SELECT model,enabled FROM intelligence_providers WHERE provider=?').get(provider) as Record<string,any>;
  if(!config.enabled){add(provider+' connectivity/model','PASS','Provider disabled; no connectivity request or measurement will be dispatched.');continue;}
  if(process.argv.includes('--live')){const result=await providerConnectivity(provider,config.model);add(provider+' connectivity/model',result.connected&&result.compatible?'PASS':'WARNING',result.detail);}
  else add(provider+' connectivity/model','WARNING','Not tested. Run npm run doctor -- --live for metadata checks without paid generation.');
}
add('Web search execution','WARNING','Not tested. Start Prism, request discovery, review its estimated cost and explicitly approve paid execution in Home. Doctor never generates or searches.');
for(const r of results)console.log(`${r.status.padEnd(7)} ${r.name}: ${r.detail}`);
connection?.close();
process.exitCode=results.some(r=>r.status==='FAIL')?1:0;
