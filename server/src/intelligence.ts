import {Router,type Request,type Response} from 'express';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {db} from './db.js';
import {keyNames,consumers,publicUrl,requestSearch,type Provider} from './intelligenceProviders.js';
import {rows,one,write,strings,checkBrand,evidence,visibilityFor,saveClassification} from './intelligenceStore.js';
export {initIntelligence,visibilityFor} from './intelligenceStore.js';

export const intelligenceRouter = Router();
const base = '/intelligence';
const providerKey = z.enum(['openai','gemini','perplexity','claude','grok']);
const id = z.coerce.number().int().positive();
const short = z.string().trim().min(1).max(200);
const money = z.number().finite().nonnegative().max(10000);
const promptFields = z.object({query:z.string().trim().min(5).max(1500),service:short,location:short,intent:short});
const configFields = z.object({enabled:z.boolean(),model:z.string().trim().max(160).regex(/^[a-zA-Z0-9./:_-]*$/),budget:money,tokens:z.number().int().min(128).max(8192),
  input_rate:money,output_rate:money,search_rate:money});
function route(method:'get'|'post'|'put',path:string,fn:(req:Request)=>unknown) {
  intelligenceRouter[method](base+path,async(req:Request,res:Response)=>{
    try { res.json(await fn(req)); }
    catch (err) {
      const message = err instanceof z.ZodError ? err.issues.map(i=>i.path.join('.')+' '+i.message).join(', ') : err instanceof Error ? err.message : 'Request failed';
      res.status(400).json({error:message});
    }
  });
}
function market(value:unknown) {
  const m = one('SELECT * FROM markets WHERE id=?',id.parse(value));
  if (!m) throw new Error('Unknown market');
  return m;
}
function prompts(marketId:number) {
  return rows(`SELECT v.* FROM market_prompts p JOIN prompt_versions v ON v.id=(SELECT MAX(id) FROM prompt_versions WHERE prompt_id=p.id) WHERE p.market_id=? ORDER BY p.id`,marketId);
}
function current(marketId:number,value:unknown) {
  const version = prompts(marketId).find(v=>v.id===id.parse(value));
  if (!version) throw new Error('Prompt version has changed. Refresh and review it.');
  checkBrand(marketId,version.query);
  return version;
}
const settings = () => ({
  limits:one('SELECT daily,per_run FROM intelligence_limits WHERE id=1'),
  providers:rows('SELECT * FROM intelligence_providers').map(p=>({...p,enabled:!!p.enabled,credential:keyNames[p.provider as Provider],configured:!!process.env[keyNames[p.provider as Provider]]})),
  usage:rows(`SELECT provider,count(*) requests,sum(input_tokens) input_tokens,sum(output_tokens) output_tokens,
    sum(estimated) estimated,sum(reported) reported,sum(COALESCE(reported,reserved)) committed
    FROM market_runs JOIN provider_usage ON run_id=id WHERE date(requested_at)=date('now') GROUP BY provider`)
});
route('get','/settings',settings);
route('put','/settings',req=>{
  const limits=z.object({daily:money,per_run:money}).parse(req.body);
  write('UPDATE intelligence_limits SET daily=?,per_run=? WHERE id=1',limits.daily,limits.per_run);
  return settings();
});
route('put','/settings/:provider',req=>{
  const p=providerKey.parse(req.params.provider), c=configFields.parse(req.body);
  if (c.enabled && !(c.model && c.input_rate && c.output_rate && c.search_rate && process.env[keyNames[p]]))
    throw new Error('Configure the backend credential, model and positive pricing estimates before enabling.');
  write('UPDATE intelligence_providers SET enabled=?,model=?,budget=?,tokens=?,input_rate=?,output_rate=?,search_rate=? WHERE provider=?',
    Number(c.enabled),c.model,c.budget,c.tokens,c.input_rate,c.output_rate,c.search_rate,p);
  return settings();
});
route('get','/markets/:marketId',req=>{
  const m=market(req.params.marketId);
  const categories=strings(m.categories);
  const templates=(categories.length?categories:[m.industry]).map(service=>({service,location:m.location,intent:m.intent || 'Find a provider',
    query:'Which companies provide '+service+' in '+m.location+'?'}));
  return {prompts:prompts(m.id),templates,legacyPrompts:strings(m.prompts),responses:evidence(m.id),settings:settings(),
    prospects:rows('SELECT id,business_name FROM prospects WHERE market_id=? ORDER BY business_name',m.id)};
});
route('post','/markets/:marketId/prompts',req=>db.transaction(()=>{
  const m=market(req.params.marketId),v=promptFields.parse(req.body);
  checkBrand(m.id,v.query);
  const previous=req.body.versionId ? current(m.id,req.body.versionId) : undefined;
  if (prompts(m.id).some(p=>p.id!==previous?.id && p.query.toLowerCase()===v.query.toLowerCase())) throw new Error('This prompt already exists.');
  const promptId=previous?.prompt_id ?? write('INSERT INTO market_prompts(market_id) VALUES(?)',m.id).lastInsertRowid;
  return {id:write('INSERT INTO prompt_versions(prompt_id,query,service,location,intent) VALUES(?,?,?,?,?)',promptId,v.query,v.service,v.location,v.intent).lastInsertRowid};
})());
function links(run:number,urls:string[]) {
  for (const url of urls) write('INSERT OR IGNORE INTO response_citations VALUES(?,?)',run,url);
}
function refresh(marketId:number) {
  for (const p of rows('SELECT id FROM prospects WHERE market_id=?',marketId)) visibilityFor(p.id);
}
route('post','/markets/:marketId/manual',req=>db.transaction(()=>{
  const m=market(req.params.marketId),v=current(m.id,req.body.versionId);
  const b=z.object({provider:z.enum(consumers),model:short.optional(),observedAt:z.string().datetime(),answer:z.string().trim().min(1).max(100000),
    confirmed:z.boolean(),citations:z.array(z.string().max(3000).refine(s=>!!publicUrl(s),'Invalid citation URL')).max(100)}).parse(req.body);
  if (Date.parse(b.observedAt)>Date.now()+60000) throw new Error('Observation time is in the future.');
  const cache=hash([m.id,v.id,b.provider,b.observedAt,b.answer,b.model]);
  const existing=one('SELECT id FROM market_runs WHERE cache_key=?',cache);
  if(existing) return existing;
  const model=b.model || 'Undisclosed';
  const run=Number(write('INSERT INTO market_runs(market_id,version_id,provider,channel,requested_model,requested_at,cache_key) VALUES(?,?,?,?,?,?,?)',
    m.id,v.id,b.provider,'Consumer',model,b.observedAt,cache).lastInsertRowid);
  write('INSERT INTO provider_responses(id,model,status,answer) VALUES(?,?,?,?)',run,model,b.confirmed?'confirmed':'unconfirmed',b.answer);
  links(run,b.citations.map(u=>publicUrl(u)!)); refresh(m.id);
  return {id:run};
})());
route('get','/prospects/:id',req=>visibilityFor(id.parse(req.params.id)));
route('put','/responses/:id/classification',req=>db.transaction(()=>{
  const run=id.parse(req.params.id),b=z.object({prospectId:id,mentioned:z.boolean(),recommended:z.boolean(),excerpt:z.string().trim().max(2000)}).parse(req.body);
  const metrics=visibilityFor(b.prospectId);
  const response=one('SELECT answer FROM provider_responses WHERE id=?',run);
  if (!metrics.observations.some(o=>o.id===run) || !response) throw new Error('Response is ineligible.');
  if (b.recommended && !b.mentioned || b.mentioned && !b.excerpt || !response.answer.includes(b.excerpt)) throw new Error('Select a supporting excerpt from the response.');
  saveClassification(run,b.prospectId,+b.mentioned,+b.recommended,b.excerpt,1);
  return visibilityFor(b.prospectId);
})());
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function quote(marketId:number,versionId:number,provider:Provider) {
  const v=current(marketId,versionId);
  const c=one('SELECT * FROM intelligence_providers WHERE provider=?',provider)!;
  if (!c.enabled || !process.env[keyNames[provider]]) throw new Error('Provider is disabled or lacks a backend key.');
  const day=new Date().toISOString().slice(0,10);
  // Include a search-content allowance and extra calls for providers without a single-call limit.
  const searchAllowance=['openai','claude'].includes(provider)?1:8;
  const reserve=Math.ceil(1e6*((Buffer.byteLength(v.query)+512+16000*searchAllowance)*c.input_rate/1e6 +
    c.tokens*c.output_rate/1e6+searchAllowance*c.search_rate))/1e6;
  const cache=hash([marketId,v.query,v.service,v.location,v.intent,provider,c.model,c.tokens,day]);
  const cached=one('SELECT id FROM market_runs WHERE cache_key=?',cache)?.id ?? null;
  const limits=one('SELECT * FROM intelligence_limits WHERE id=1')!;
  const usage=settings().usage;
  const total=usage.reduce((s,p)=>s+p.committed,0);
  const allowed=!!cached || (reserve<=limits.per_run && total+reserve<=limits.daily && (usage.find(p=>p.provider===provider)?.committed??0)+reserve<=c.budget);
  return {cache,cached,reserve,allowed,token:hash([cache,c,reserve,versionId,limits]),config:c,query:v.query,day};
}
const runFields=z.object({provider:providerKey,versionId:id});
route('post','/markets/:marketId/estimate',req=>{
  const m=market(req.params.marketId),b=runFields.parse(req.body);
  const {cached,reserve,allowed,token,day}=quote(m.id,b.versionId,b.provider);
  return {cached,estimate:cached?0:reserve,allowed,token,day};
});
let busy=false;
route('post','/markets/:marketId/runs',async req=>{
  const m=market(req.params.marketId),b=runFields.extend({approved:z.literal(true),token:z.string().length(64)}).parse(req.body);
  const reservation=db.transaction(()=>{
    const q=quote(m.id,b.versionId,b.provider);
    if(q.token!==b.token) throw new Error('Estimate expired. Review a fresh estimate.');
    if(q.cached) return {...q,run:q.cached};
    if(!q.allowed) throw new Error('Insufficient remaining budget.');
    if(busy) throw new Error('A provider request is active. Retry after it completes.');
    const run=Number(write('INSERT INTO market_runs(market_id,version_id,provider,channel,requested_model,requested_at,cache_key) VALUES(?,?,?,?,?,?,?)',
      m.id,b.versionId,b.provider,'API',q.config.model,new Date().toISOString(),q.cache).lastInsertRowid);
    write('INSERT INTO provider_responses(id,model,status) VALUES(?,?,?)',run,q.config.model,'pending');
    write('INSERT INTO provider_usage(run_id,reserved) VALUES(?,?)',run,q.reserve);
    return {...q,run};
  }).immediate();
  const {run,cached,config,query}=reservation;
  if(cached) return {id:run,cached:true};
  busy=true;
  try {
    const r=await requestSearch(b.provider,config.model,query,config.tokens);
    db.transaction(()=>{
      const status=!r.complete?'incomplete':r.searches?'confirmed':'unconfirmed';
      write('UPDATE provider_responses SET model=?,status=?,answer=?,searches=? WHERE id=?',r.model,status,r.answer,r.searches,run);
      const estimate=r.input!=null && r.output!=null && r.searches!=null ? (r.input*config.input_rate+r.output*config.output_rate)/1e6+r.searches*config.search_rate:null;
      write('UPDATE provider_usage SET input_tokens=?,output_tokens=?,estimated=?,reported=?,reserved=max(reserved,?) WHERE run_id=?',r.input,r.output,estimate,r.reported,estimate??0,run);
      links(run,r.citations);
    })();
  } catch(e) {
    write('UPDATE provider_responses SET status=?,error=? WHERE id=?','failed',e instanceof Error?e.message:'Provider request failed',run);
  } finally {busy=false;}
  refresh(m.id);
  return {id:run,status:one('SELECT status FROM provider_responses WHERE id=?',run)?.status};
});
