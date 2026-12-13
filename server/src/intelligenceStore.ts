import {db} from './db.js';
import {keyNames, publicUrl} from './intelligenceProviders.js';
export const rows = (sql:string,...args:unknown[]) => db.prepare(sql).all(...args) as Record<string,any>[];
export const one = (sql:string,...args:unknown[]) => db.prepare(sql).get(...args) as Record<string,any> | undefined;
export const write = (sql:string,...args:unknown[]) => db.prepare(sql).run(...args);
export function initIntelligence() {
  db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS market_prompts(id INTEGER PRIMARY KEY,market_id INTEGER NOT NULL REFERENCES markets(id));
      CREATE TABLE IF NOT EXISTS prompt_versions(id INTEGER PRIMARY KEY,prompt_id INTEGER NOT NULL REFERENCES market_prompts(id),query TEXT NOT NULL,service TEXT NOT NULL,location TEXT NOT NULL,intent TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
      CREATE INDEX IF NOT EXISTS prompt_history ON prompt_versions(prompt_id,id);
      CREATE TABLE IF NOT EXISTS market_runs(id INTEGER PRIMARY KEY,market_id INTEGER NOT NULL REFERENCES markets(id),version_id INTEGER NOT NULL REFERENCES prompt_versions(id),provider TEXT NOT NULL,channel TEXT NOT NULL,requested_model TEXT NOT NULL,requested_at TEXT NOT NULL,cache_key TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS provider_responses(id INTEGER PRIMARY KEY REFERENCES market_runs(id),model TEXT NOT NULL,status TEXT NOT NULL,answer TEXT NOT NULL DEFAULT '',searches INTEGER,error TEXT);
      CREATE TABLE IF NOT EXISTS response_citations(response_id INTEGER NOT NULL REFERENCES provider_responses(id),url TEXT NOT NULL,PRIMARY KEY(response_id,url));
      CREATE TABLE IF NOT EXISTS business_mentions(response_id INTEGER REFERENCES provider_responses(id),prospect_id INTEGER REFERENCES prospects(id),mentioned INTEGER NOT NULL,excerpt TEXT NOT NULL,PRIMARY KEY(response_id,prospect_id));
      CREATE TABLE IF NOT EXISTS recommendation_classifications(response_id INTEGER REFERENCES provider_responses(id),prospect_id INTEGER REFERENCES prospects(id),recommended INTEGER NOT NULL,corrected INTEGER NOT NULL,PRIMARY KEY(response_id,prospect_id));
      CREATE TABLE IF NOT EXISTS provider_usage(run_id INTEGER PRIMARY KEY REFERENCES market_runs(id),reserved REAL NOT NULL,input_tokens INTEGER,output_tokens INTEGER,estimated REAL,reported REAL);
      CREATE TABLE IF NOT EXISTS intelligence_limits(id INTEGER PRIMARY KEY CHECK(id=1),daily REAL NOT NULL,per_run REAL NOT NULL);
      INSERT OR IGNORE INTO intelligence_limits VALUES(1,2,1);
      CREATE TABLE IF NOT EXISTS intelligence_providers(provider TEXT PRIMARY KEY,enabled INTEGER DEFAULT 0,model TEXT DEFAULT '',budget REAL DEFAULT 2,tokens INTEGER DEFAULT 1024,input_rate REAL DEFAULT 0,output_rate REAL DEFAULT 0,search_rate REAL DEFAULT 0);
    `);
    for (const provider of Object.keys(keyNames)) write('INSERT OR IGNORE INTO intelligence_providers(provider) VALUES(?)',provider);
  })();
}
export function strings(value:unknown): string[] {
  try {const result = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(result) ? result.filter(v => typeof v === 'string') : [];
  } catch { return []; }
}
const clean = (s:unknown) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function domain(url:string) {
  const u = publicUrl(/^https?:\/\//i.test(url) ? url : 'https://'+url);
  return u ? new URL(u).hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,'') : '';
}
const phrase = (text:string, name:string) => !!name && (' '+clean(text)+' ').includes(' '+clean(name)+' ');
export function checkBrand(marketId:number,query:string) {
  for (const p of rows('SELECT * FROM prospects WHERE market_id=?',marketId)) {
    if ([p.business_name,...strings(p.aliases),domain(p.website)].some(n => n && phrase(query,n)))
      throw new Error('Remove the target business name or website from the prompt.');
  }
}
export function evidence(marketId:number) {
  const result = rows(`SELECT r.*,v.query,v.service,v.location,v.intent,s.status,s.model,s.answer,s.error,s.searches,
    u.reserved,u.estimated,u.reported,u.input_tokens,u.output_tokens FROM market_runs r
    JOIN provider_responses s ON s.id=r.id JOIN prompt_versions v ON v.id=r.version_id
    LEFT JOIN provider_usage u ON u.run_id=r.id WHERE r.market_id=? ORDER BY r.id DESC`,marketId);
  const cited = rows('SELECT c.* FROM response_citations c JOIN market_runs r ON r.id=c.response_id WHERE r.market_id=?',marketId);
  const links = new Map<number,string[]>();
  for (const c of cited) { const list = links.get(c.response_id) ?? []; list.push(c.url); links.set(c.response_id,list); }
  return result.map(r => ({...r,citations:links.get(r.id) ?? []}) as Record<string,any>);
}
function relevant(p:Record<string,any>,r:Record<string,any>) {
  return r.status==='confirmed' && clean(p.location)===clean(r.location) &&
    ![p.business_name,...strings(p.aliases),domain(p.website)].some(n=>n && phrase(r.query,n)) &&
    strings(p.service_categories).some(s=>clean(s)===clean(r.service));
}
function classify(p:Record<string,any>,r:Record<string,any>,peers:Record<string,any>[]) {
  const host = domain(p.website);
  const cited = !!host && r.citations.some((url:string)=>domain(url)===host || domain(url).endsWith('.'+host));
  const existing = one(`SELECT m.mentioned,m.excerpt,c.recommended FROM business_mentions m JOIN recommendation_classifications c
    USING(response_id,prospect_id) WHERE m.response_id=? AND m.prospect_id=? AND c.corrected=1`,r.id,p.id);
  if (existing) return {...existing,cited,corrected:true};
  const names = [p.business_name,...strings(p.aliases)].filter(n => {
    const words = clean(n).split(' ');
    const generic = new Set(clean([r.location,r.service,p.industry,'the company companies group services local best contractors inc llc'].join(' ')).split(' '));
    return words.some(w=>w.length>=3 && !generic.has(w)) &&
      (words.length>=2 || cited) && !peers.some(q=>q.id!==p.id && [q.business_name,...strings(q.aliases)].some(other=>clean(other)===clean(n)));
  });
  const sentences:string[] = r.answer.split(/(?<=[.!?])\s+|[\r\n]+/).filter((s:string)=>names.some(n=>phrase(s,n)));
  const recommended = sentences.find(s => names.some(n=>['we recommend ','i recommend ','consider hiring ','we suggest '].some(prefix=>phrase(s,prefix+n))) && !/\b(not|never|avoid|cannot|don't|wouldn't|no longer)\b/i.test(s));
  const excerpt = (recommended ?? sentences[0] ?? '').slice(0,2000);
  const mentioned = Number(!!sentences.length);
  saveClassification(r.id,p.id,mentioned,Number(!!recommended),excerpt,0);
  return {mentioned,recommended:Number(!!recommended),excerpt,cited,corrected:false};
}
export const saveClassification = db.transaction((response:number,prospect:number,mentioned:number,recommended:number,excerpt:string,corrected:number)=>{
  write('INSERT OR REPLACE INTO business_mentions VALUES(?,?,?,?)',response,prospect,mentioned,excerpt);
  write('INSERT OR REPLACE INTO recommendation_classifications VALUES(?,?,?,?)',response,prospect,recommended,corrected);
});
type Observation = {id:number;provider:string;query:string;mentioned:number;recommended:number;cited:boolean;excerpt:string;corrected:boolean};
function summarize(obs:Observation[]) {
  const count = obs.length;
  const mentions = obs.filter(o=>o.mentioned).length, recommendations = obs.filter(o=>o.recommended).length, citations = obs.filter(o=>o.cited).length;
  return {count,mentions,recommendations,citations,mentionRate:count?mentions/count:null,recommendationRate:count?recommendations/count:null,
    citationRate:count?citations/count:null,score:count?Math.round((50*recommendations+30*mentions+20*citations)/count):null,preliminary:count>0 && count<10};
}
function observations(p:Record<string,any>,data:Record<string,any>[],peers:Record<string,any>[]):Observation[] {
  return data.filter(r=>relevant(p,r)).map(r=>({id:r.id,provider:r.channel+' / '+r.provider,query:r.query,...classify(p,r,peers)}) as Observation);
}
export function visibilityFor(prospectId:number) {
  const p = one('SELECT * FROM prospects WHERE id=?',prospectId);
  if (!p) throw new Error('Unknown prospect');
  const data = p.market_id ? evidence(p.market_id) : [];
  const peers = rows('SELECT * FROM prospects WHERE market_id=?',p.market_id);
  const obs = observations(p,data,peers);
  const groups = (key:'provider'|'query') => [...new Set(obs.map(o=>o[key]))].map(label=>({label,...summarize(obs.filter(o=>o[key]===label))}));
  const ids = new Set(obs.map(o=>o.id));
  const comparable = data.filter(r=>ids.has(r.id));
  const competitors = peers.filter(q=>q.id!==p.id).map(q=>({id:q.id,name:q.business_name,...summarize(observations(q,comparable,peers))})).filter(c=>c.count);
  const sources = new Map<string,number>();
  const businesses = peers.map(q=>domain(q.website)).filter(Boolean);
  for (const r of comparable) for (const host of new Set<string>(r.citations.map(domain))) {
    if (!businesses.some(b=>host===b || host.endsWith('.'+b))) sources.set(host,(sources.get(host)??0)+1);
  }
  const metrics = summarize(obs);
  write('UPDATE prospects SET ai_visibility_score=? WHERE id=? AND ai_visibility_score IS NOT ?',metrics.score,p.id,metrics.score);
  return {...metrics,observations:obs,byProvider:groups('provider'),byQuery:groups('query'),competitors,
    thirdPartySources:[...sources].sort((a,b)=>b[1]-a[1]).map(([host,count])=>({host,count}))};
}
