import {limiter} from './concurrency.js';
import {crawlFailure} from './crawlFailures.js';
import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import {z,ZodError} from 'zod';
import {db,migrateCore,parse} from './db.js';
import {auditSite,normalizeWebsite} from './audit.js';
import {inspectSourceDocument} from './sourceDocument.js';
import {initProspects,prospectsRouter} from './prospects.js';
import {initIntelligence,intelligenceRouter} from './intelligence.js';
import {initCommercial,commercialRouter} from './commercial.js';
import {diagnosticRouter} from './diagnosticExport.js';
import {researchRouter} from './research.js';
import {initImplementationPrompts,implementationPromptRouter} from './implementationPromptStore.js';
import {discoverBusinesses} from './discovery.js';
import {initPhase2,phase2Router} from './phase2Store.js';

const text=z.string().trim().min(1).max(500);
const marketInput=z.object({name:text,industry:text,location:text,intent:z.string().trim().max(500).default(''),categories:z.array(text).max(100).default([]),prompts:z.array(text).max(100).default([])});
const limits=z.object({max_pages:z.coerce.number().int().min(1).max(15),timeout_ms:z.coerce.number().int().min(1000).max(30000),delay_ms:z.coerce.number().int().min(100).max(5000)}).strict();
function settings(){
  return Object.fromEntries((db.prepare("SELECT key,value FROM settings WHERE key IN ('max_pages','timeout_ms','delay_ms')").all() as {key:string,value:string}[]).map(r=>[r.key,r.value]));
}
type Runner=typeof auditSite;
export function createApp(runAudit:Runner=auditSite,discover:typeof discoverBusinesses=discoverBusinesses) {
  db.transaction(()=>{migrateCore();initProspects();initIntelligence();initCommercial();initImplementationPrompts();initPhase2()})();
  db.prepare("UPDATE audits SET status='failed',score=NULL,finished_at=CURRENT_TIMESTAMP,findings=? WHERE status='running'").run(JSON.stringify({error:'The server stopped before the assessment completed.'}));
  const app=express();
  const hosts=new Set(['localhost','127.0.0.1','[::1]']);
  const origins=new Set([...hosts].flatMap(h=>[5173,Number(process.env.PORT||3001)].map(p=>'http://'+h+':'+p)));
  app.disable('x-powered-by');
  app.use((req,res,next)=>{
    if(!hosts.has(req.hostname) || (req.headers.origin && !origins.has(req.headers.origin)) || req.headers['sec-fetch-site']==='cross-site') {res.status(403).json({error:'Local workspace origin required'});return}
    next();
  });
  app.use(cors({origin:[...origins]}),express.json({limit:'2mb'}));
  app.use('/api',implementationPromptRouter);
  app.use('/api',phase2Router);
  app.get('/api/markets',(_,res)=>res.json((db.prepare('SELECT * FROM markets ORDER BY name').all() as any[]).map(m=>({...m,categories:parse(m.categories,[]),prompts:parse(m.prompts,[])}))));
  app.post('/api/markets',(req,res)=>{
    const m=marketInput.parse(req.body);
    const result=db.prepare('INSERT INTO markets(name,industry,location,intent,categories,prompts) VALUES(?,?,?,?,?,?)').run(m.name,m.industry,m.location,m.intent,JSON.stringify(m.categories),JSON.stringify(m.prompts));
    res.status(201).json({id:result.lastInsertRowid});
  });
  app.get('/api/settings',(_,res)=>res.json(settings()));
  app.put('/api/settings',(req,res)=>{
    const values=limits.parse(req.body);
    db.transaction(()=>{for (const [key,value] of Object.entries(values)) db.prepare('UPDATE settings SET value=? WHERE key=?').run(String(value),key)})();
    res.json(values);
  });
  const crawlSlot=limiter(3);
  const crawlHosts=new Map<string,Promise<void>>();
  function enqueueAudit(input:{url:string;prospectId?:number;verification?:boolean;sourcePage?:boolean;sourcePageLimit?:number}):{id:number} {
    const url=normalizeWebsite(input.url);
    if(input.prospectId){
      const p=db.prepare('SELECT website FROM prospects WHERE id=?').get(input.prospectId) as {website:string}|undefined;
      if(!p || normalizeWebsite(p.website)!==url) throw new Error('Prospect and website must match.');
    }
    const sourcePageUrl=input.sourcePage&&/^#page=[1-9]\d*$/.test(new URL(input.url).hash)?url+new URL(input.url).hash:url;
    const pending=db.prepare("SELECT id FROM audits WHERE prospect_id IS ? AND url=? AND status='running'").get(input.prospectId??null,sourcePageUrl);
    if(pending)return pending as {id:number};
    const cfg=limits.parse(settings());
    const previous=input.verification?db.prepare("SELECT findings FROM audits WHERE prospect_id=? AND status='complete' ORDER BY id DESC LIMIT 1").get(input.prospectId) as {findings:string}|undefined:undefined;
    const cachedPages=previous?parse<any>(previous.findings,{}).pages:undefined;
    const id=db.prepare("INSERT INTO audits(prospect_id,url,status) VALUES(?,?,'running')").run(input.prospectId??null,sourcePageUrl).lastInsertRowid;
    const host=new URL(url).hostname.replace(/^www\./,'');
    const previousCrawl=crawlHosts.get(host)??Promise.resolve();
    const job=previousCrawl.catch(()=>{}).then(()=>crawlSlot(async()=>{
      try {
        const result=input.sourcePage&&(/\.pdf$/i.test(new URL(url).pathname)||/^#page=\d+$/.test(new URL(input.url).hash))?await inspectSourceDocument(input.url):await runAudit(url,{maxPages:input.sourcePage?Math.min(4,Math.max(1,input.sourcePageLimit??4)):input.verification?15:cfg.max_pages,timeout:cfg.timeout_ms,delay:cfg.delay_ms,...(input.verification?{verification:true,cachedPages}:{})});
        if(!result.pages.length || result.score==null) throw new Error('No pages could be assessed.');
        db.transaction(()=>{
          db.prepare("UPDATE audits SET status='complete',finished_at=CURRENT_TIMESTAMP,score=?,findings=?,limitations=? WHERE id=?").run(result.score,JSON.stringify(result),JSON.stringify(result.limitations),id);
          if(input.prospectId)db.prepare('UPDATE prospects SET technical_score=?,last_audit_id=? WHERE id=?').run(result.score,id,input.prospectId);
        })();
      }catch(error){
        db.transaction(()=>{
          db.prepare("UPDATE audits SET status='failed',finished_at=CURRENT_TIMESTAMP,score=NULL,findings=? WHERE id=?").run(JSON.stringify({error:error instanceof Error?error.message:'Audit failed',failure:crawlFailure(error)}),id);
          if(input.prospectId)db.prepare('UPDATE prospects SET technical_score=NULL,last_audit_id=? WHERE id=?').run(id,input.prospectId);
        })();
      }
    })).finally(()=>{if(crawlHosts.get(host)===job)crawlHosts.delete(host);});
    crawlHosts.set(host,job);void job.catch(()=>{});
    return {id:Number(id)};
  }
  app.post('/api/audits',(req,res)=>{
    const input=z.object({url:text,prospectId:z.coerce.number().int().positive().optional()}).parse(req.body);
    res.status(202).json(enqueueAudit(input));
  });
  app.get('/api/audits',(_,res)=>res.json(db.prepare('SELECT id,prospect_id,url,status,score,started_at,finished_at FROM audits ORDER BY id DESC').all()));
  app.get('/api/audits/:id',(req,res)=>{
    const a=db.prepare('SELECT * FROM audits WHERE id=?').get(req.params.id) as any;
    if(!a){res.status(404).json({error:'Assessment not found'});return}
    res.json({...a,findings:parse(a.findings,{}),limitations:parse(a.limitations,[])});
  });
  app.use('/api',researchRouter(enqueueAudit,discover),diagnosticRouter(),prospectsRouter,intelligenceRouter,commercialRouter);
  app.get('/api/overview',(_,res)=>{
    const count=(sql:string)=>db.prepare(sql).pluck().get() as number;
    res.json({
      'Markets monitored':count('SELECT count(*) FROM markets'),
      'Businesses discovered':count("SELECT count(*) FROM (SELECT website_key FROM prospects UNION SELECT website_key FROM discovery_queue WHERE status='Pending')"),
      'API cost (estimated USD)':count('SELECT coalesce(sum(estimated),0) FROM provider_usage'),
      'API cost (provider-reported USD)':count('SELECT coalesce(sum(reported),0) FROM provider_usage'),
      'Businesses screened':count('SELECT count(DISTINCT prospect_id) FROM audits WHERE status=\'complete\''),
      'Qualified opportunities':count("SELECT count(*) FROM prospects WHERE outreach_status='Qualified'"),
      'Reports ready':count("SELECT count(*) FROM reports WHERE lower(status)='approved'"),
      'Active outreach':count("SELECT count(*) FROM prospects WHERE outreach_status IN ('Contacted','Responded','Proposal sent')"),
      'Prospects contacted':count("SELECT count(*) FROM prospects WHERE last_contacted_date IS NOT NULL AND last_contacted_date<>'' OR outreach_status IN ('Contacted','Responded','Meeting scheduled','Proposal sent','Won')"),
      'Follow-ups due':count("SELECT count(*) FROM prospects WHERE next_follow_up_date<>'' AND next_follow_up_date<=date('now','localtime') AND outreach_status NOT IN ('Won','Lost','Disqualified','Do not contact') AND archived_at IS NULL"),
      'Proposals sent':count("SELECT count(*) FROM prospects WHERE outreach_status='Proposal sent'"),
      'API committed (USD)':count('SELECT coalesce(sum(coalesce(reported,reserved)),0) FROM provider_usage'),
      'Meetings scheduled':count("SELECT count(*) FROM prospects WHERE outreach_status='Meeting scheduled'"),
      'Customers acquired':count('SELECT count(*) FROM clients'),
      'Monthly recurring revenue ($)':count("SELECT coalesce(sum(monthly_fee),0) FROM clients WHERE lower(status)='active'")
    });
  });
  app.use('/api',(_,res)=>res.status(404).json({error:'Unknown API route'}));
  const errors:ErrorRequestHandler=(e,_req,res,_next)=>{
    const msg=e instanceof ZodError?e.issues.map(i=>i.path.join('.')+' '+i.message).join(', '):String(e.message||'Request failed');
    res.status(Number(e.status)||400).json({error:msg});
  };
  app.use(errors);
  return app;
}
