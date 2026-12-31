import express from 'express';
import multer from 'multer';
import {parse as parseCSV} from 'csv-parse/sync';
import {db} from './db.js';
import {normalizeWebsite} from './audit.js';
import {visibilityFor,emptyVisibility} from './intelligenceStore.js';
import {discoveryEstimate,discoverBusinesses,prepareMarket} from './discovery.js';
import {refreshedFindings} from './crawlEvidence.js';

export const prospectsRouter = express.Router();
const router = prospectsRouter;
const upload = multer({storage: multer.memoryStorage(), limits:{fileSize:2_000_000, files:1, fields:8}});
export const statuses = ['Discovered','Screening','Qualified','Report ready','Contacted','Responded','Meeting scheduled','Proposal sent','Won','Lost','Disqualified','Do not contact'];
const weights = {deficiencies:30, competitor_gap:25, commercial_value:20, buying_relevance:15, qualification:10};
type Factor = {value:number; evidence:string};
type Factors = Partial<Record<keyof typeof weights,Factor>>;
type Data = Record<string,any>;
function fail(message:string,status=400):never {throw Object.assign(new Error(message),{status,statusCode:status});}
function website(value:unknown) {
  if(typeof value!=='string' || !value.trim()) fail('A website is required.');
  try {return new URL(String(normalizeWebsite(value.trim()))).href;} catch {return fail('Enter a valid public HTTP or HTTPS website.');}
}
function domain(url:string) {return new URL(url).hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,'');}
export function opportunityAssessment(factors:Factors) {
  let points=0, coverage=0;
  for(const [key,weight] of Object.entries(weights)){
    const factor=factors[key as keyof Factors];
    if(!factor) continue;
    if(!Number.isFinite(factor.value)||factor.value<0||factor.value>100||!factor.evidence?.trim()) fail('Each assessed factor needs a score from 0 to 100 and supporting evidence.');
    points+=factor.value*weight/100;
    coverage+=weight;
  }
  return {score:coverage===100?Math.round(points):null, coverage, provisional:coverage<100,
    possibleRange:[Math.round(points),Math.round(points+100-coverage)],missingFactors:Object.keys(weights).filter(key=>!factors[key as keyof Factors]),explanation:coverage<100?'A final sales score requires evidence for every factor. Missing buyer value or qualification is not a zero score.':'All factors have supporting evidence.',weights,factors};
}
const additions:Record<string,string>={
  website_key:'TEXT',aliases:"TEXT NOT NULL DEFAULT '[]'",service_categories:"TEXT NOT NULL DEFAULT '[]'",
  contact_role:'TEXT',contact_source_url:'TEXT',estimated_contract_value:'REAL',assessment_confidence:"TEXT DEFAULT 'Unassessed'",
  last_contacted_date:'TEXT',next_follow_up_date:'TEXT',archived_at:'TEXT',opportunity_factors:"TEXT NOT NULL DEFAULT '{}'"
};
export function initProspects(){
  db.transaction(()=>{
    const columns=new Set((db.pragma('table_info(prospects)') as Data[]).map(c=>c.name));
    for(const [name,spec] of Object.entries(additions)) if(!columns.has(name)) db.exec('ALTER TABLE prospects ADD COLUMN '+name+' '+spec);
    const update=db.prepare('UPDATE prospects SET website_key=? WHERE id=?');
    for(const row of db.prepare('SELECT id,website FROM prospects WHERE website_key IS NULL').all() as Data[]){
      try {update.run(domain(website(row.website)),row.id);} catch { /* Preserve malformed legacy websites for manual editing. */ }
    }
    db.exec(`CREATE INDEX IF NOT EXISTS prospect_domain ON prospects(website_key);
      CREATE TABLE IF NOT EXISTS discovery_queue(id INTEGER PRIMARY KEY, website TEXT NOT NULL, website_key TEXT NOT NULL,
      source_url TEXT NOT NULL, source TEXT NOT NULL, market_id INTEGER REFERENCES markets(id), payload TEXT NOT NULL,
      discovered_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,status TEXT NOT NULL DEFAULT 'Pending',prospect_id INTEGER REFERENCES prospects(id));
      CREATE INDEX IF NOT EXISTS discovery_domain ON discovery_queue(website_key);
      UPDATE prospects SET outreach_status='Discovered' WHERE outreach_status='New';`);
  })();
}
const fields=['business_name','website','industry','location','contact_name','contact_email','contact_phone','market_id','contact_source_url','contact_role','estimated_contract_value','last_contacted_date','next_follow_up_date','outreach_status','notes','assessment_confidence','aliases','service_categories'];
function strings(value:unknown){
  const list=Array.isArray(value)?value:typeof value==='string'&&value.trim().startsWith('[')?JSON.parse(value):String(value??'').split('|');
  if(!Array.isArray(list)||list.some(x=>typeof x!=='string')) fail('Invalid list of names.');
  return Array.from(new Set(list.map((v:string)=>v.trim()).filter(Boolean)));
}
function market(value:unknown){
  if(value==null||value==='') return null;
  const row=db.prepare('SELECT id FROM markets WHERE id=?').get(String(value)) as Data;
  if(!row) fail('Unknown market assignment.');
  return row.id;
}
function validated(raw:Data,previous:Data={}){
  const p:Data={};
  for(const key of fields){
    const v=raw[key]===undefined?previous[key]:raw[key];
    if(key==='aliases'||key==='service_categories') {try{p[key]=JSON.stringify(strings(v));}catch{fail('Invalid '+key);}}
    else if(v!=null && !['string','number'].includes(typeof v)) fail('Invalid '+key);
    else p[key]=String(v??'').trim();
  }
  p.website=website(p.website);
  p.website_key=domain(p.website);
  p.business_name ||= p.website_key;
  p.market_id=market(p.market_id);
  p.outreach_status ||= 'Discovered';
  if(!statuses.includes(p.outreach_status)&&p.outreach_status!==previous.outreach_status) fail('Unknown outreach status.');
  p.assessment_confidence ||= 'Unassessed';
  if(!['Unassessed','Low','Medium','High'].includes(p.assessment_confidence)) fail('Invalid confidence.');
  if(p.contact_source_url) p.contact_source_url=website(p.contact_source_url);
  p.estimated_contract_value=p.estimated_contract_value===''?null:Number(p.estimated_contract_value);
  if(p.estimated_contract_value!==null&&(!Number.isFinite(p.estimated_contract_value)||p.estimated_contract_value<0)) fail('Invalid estimated contract value.');
  for(const k of ['last_contacted_date','next_follow_up_date']) if(p[k] && (!/^\d{4}-\d{2}-\d{2}$/.test(p[k])||new Date(p[k]+'T00:00:00Z').toJSON()?.slice(0,10)!==p[k])) fail('Invalid date.');
  return p;
}
function get(id:unknown):Data {return db.prepare('SELECT * FROM prospects WHERE id=?').get(String(id)) as Data || fail('Prospect not found.',404);}
function match(key:string,except=0):Data|undefined {return db.prepare('SELECT * FROM prospects WHERE website_key=? AND id<>? ORDER BY archived_at IS NOT NULL,id LIMIT 1').get(key,except) as Data;}
export function evidenceFactors(p:Data,campaignId?:number,cache?:Map<string,any>,savedVisibility?:ReturnType<typeof visibilityFor>) {
  const factors:Factors={...JSON.parse(p.opportunity_factors||'{}')};
  const audit=db.prepare('SELECT * FROM audits WHERE prospect_id=? ORDER BY id DESC LIMIT 1').get(p.id) as Data|undefined;
  let deficiencies=0;
  if(audit?.status==='complete') {
    const raw=JSON.parse(audit.findings);
    const issues=refreshedFindings(raw,audit.finished_at).filter((f:Data)=>/^confirmed( issue)?$/i.test(f.status)&&f.recommendation);
    deficiencies=new Set(issues.map((f:Data)=>f.key||f.label)).size;
    if(!factors.deficiencies && raw.pages?.length) factors.deficiencies={value:Math.min(100,deficiencies*20),evidence:'Audit #'+audit.id+': '+deficiencies+' distinct confirmed actionable findings across '+raw.pages.length+' observed pages. '+issues.slice(0,3).map((f:Data)=>f.label).join('; ')};
  }
  const visibility=savedVisibility??(db.prepare("SELECT name FROM sqlite_master WHERE name='market_runs'").get()?visibilityFor(p.id,campaignId,cache):emptyVisibility());
  // Compare within one channel and identical eligible observations; never infer qualification from low visibility.
  const gaps=visibility.byProvider.flatMap(g=>{
    const obs=visibility.observations.filter(o=>o.provider===g.label);
    const peers=visibility.competitors.filter(c=>c.count===visibility.count&&c.comparableRecommendations!==false);
    return peers.length&&obs.length===visibility.count?peers.map(c=>({name:c.name,gap:Math.max(0,(c.recommendationRate??0)-(g.recommendationRate??0))})):[];
  }).sort((a,b)=>b.gap-a.gap);
  if(!factors.competitor_gap && gaps.length) factors.competitor_gap={value:Math.round(gaps[0].gap*100),evidence:'Campaign '+visibility.campaignId+': '+gaps[0].name+' recommendation gap '+Math.round(gaps[0].gap*100)+' percentage points across '+visibility.count+' matching observations. Preliminary if fewer than 10.'};
  return {assessment:opportunityAssessment(factors),deficiencies,visibility};
}
export function saveProspect(raw:Data,mode:'insert'|'merge'|'edit'='insert',id?:number){
  let existing=id?get(id):undefined;
  let p=validated(raw,existing);
  const dup=match(p.website_key,id);
  if(dup && (!existing || existing.website_key!==p.website_key)){
    if(mode!=='merge') fail('Website already belongs to '+dup.business_name+' (#'+dup.id+').',409);
    existing=dup;
    const merged:Data={};
    for(const key of fields) if(existing[key]==null||existing[key]===''||(key==='business_name'&&existing[key]===existing.website_key)) merged[key]=raw[key]??existing[key];
    for(const key of ['aliases','service_categories']) merged[key]=[...strings(existing[key]),...strings(raw[key])];
    p=validated(merged,existing);
  }
  const keys=Object.keys(p);
  if(existing){
    db.prepare('UPDATE prospects SET '+keys.map(k=>k+'=@'+k).join(',')+' WHERE id=@id').run({...p,id:existing.id});
    return existing.id as number;
  }
  return Number(db.prepare('INSERT INTO prospects('+keys.join(',')+') VALUES('+keys.map(k=>'@'+k).join(',')+')').run(p).lastInsertRowid);
}
const save=saveProspect;
export function csvRows(content:string):Data[]{
  let rows:Data[];
  try {rows=parseCSV(content,{bom:true,skip_empty_lines:true,trim:true,columns:(headers:string[])=>{
    const names=headers.map(h=>h.toLowerCase().trim().replace(/\s+/g,'_'));
    if(!names.includes('website')||new Set(names).size!==names.length) throw new Error('CSV requires a website column and unique headers.');
    return names;
  }});}catch(e){return fail(String(e));}
  if(!rows.length||rows.length>5000) fail('Provide 1 to 5000 CSV records.');
  return rows;
}
function inputRows(req:express.Request):Data[]{
  const rows=req.file?csvRows(req.file.buffer.toString('utf8')):req.body?.rows;
  if(!Array.isArray(rows)||!rows.length||rows.length>5000) fail('Provide 1 to 5000 records.');
  return rows.map((row:Data)=>{
    if(!row||typeof row!=='object') fail('Invalid record.');
    const p={...row};
    if(!p.market_id && (p.market_name||p.market)){
      const matches=db.prepare('SELECT id FROM markets WHERE name=? COLLATE NOCASE').all(p.market_name||p.market) as Data[];
      if(matches.length!==1) fail('Unknown or ambiguous market name.');
      p.market_id=matches[0].id;
    }
    p.market_id ||= req.body?.market_id || null;
    return p;
  });
}
const select='SELECT p.*,m.name market_name FROM prospects p LEFT JOIN markets m ON m.id=p.market_id';
router.get('/prospects',(req,res)=>res.json((db.prepare(select+(req.query.archived==='all'?'':' WHERE p.archived_at IS NULL')+' ORDER BY p.id DESC').all() as Data[]).map(p=>{
  const e=evidenceFactors(p);return {...p,ai_visibility_score:e.visibility.score,opportunity_score:e.assessment.score,actionable_deficiencies:e.deficiencies,opportunity_coverage:e.assessment.coverage,
    next_action:['Won','Lost','Disqualified','Do not contact'].includes(p.outreach_status)?p.outreach_status==='Won'?'Manage client delivery':'No outreach':p.next_follow_up_date&&p.next_follow_up_date<=new Date().toLocaleDateString('en-CA')?'Follow up':!p.last_audit_id?'Run free assessment':e.assessment.provisional?'Confirm commercial qualification':p.outreach_status==='Qualified'?'Prepare executive assessment':p.outreach_status==='Report ready'?'Prepare personalized outreach':'Review evidence and next contact'};
})));
router.post('/prospects',(req,res)=>res.status(201).json({id:save(req.body,req.body.merge===true?'merge':'insert')}));
router.post('/assessment/start',(req,res)=>{
  const url=website(req.body.website),existing=match(domain(url));
  res.json({id:existing?.id??save({website:url}),website:existing?.website??url});
});
router.post('/prospects/:id/prepare',(req,res)=>{
  const p=get(req.params.id);
  if(!p.industry||!p.location||!strings(p.service_categories).length)fail('Save confirmed industry, services and geographic service area first.');
  const result=db.transaction(()=>{const m=prepareMarket(p.industry,p.location,strings(p.service_categories)[0]);db.prepare('UPDATE prospects SET market_id=? WHERE id=?').run(m.marketId,p.id);return m;})();
  res.json(result);
});
router.post('/discovery/estimate',(req,res)=>res.json(discoveryEstimate(req.body)));
router.post('/discovery/run',async(req,res)=>res.json(await discoverBusinesses(req.body)));
router.get('/discovery/runs',(_req,res)=>res.json(db.prepare("SELECT r.id,r.market_id,r.requested_at,s.status,s.error,u.reserved,u.estimated,u.reported FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN provider_usage u ON u.run_id=r.id WHERE r.channel='Discovery' ORDER BY r.id DESC LIMIT 20").all()));
router.get('/prospects/export',(_req,res)=>{
  const keys=[...fields,'technical_score','ai_visibility_score','opportunity_score'];
  const escape=(v:unknown)=>'"'+String(v??'').replace(/^[=+@\-\t\r]/,c=>"'"+c).replace(/"/g,'""')+'"';
  const rows=db.prepare(select+' WHERE p.archived_at IS NULL').all() as Data[];
  res.attachment('prospects.csv').type('text/csv').send([keys.join(','),...rows.map(r=>keys.map(k=>escape(r[k])).join(','))].join('\r\n'));
});
router.post('/prospects/import/preview',upload.single('file'),(req,res)=>{
  const seen=new Set<string>();
  res.json({rows:inputRows(req).map(raw=>{
    const p=validated(raw), dup=match(p.website_key);
    const duplicate=!!dup||seen.has(p.website_key);
    seen.add(p.website_key);
    return {...p,duplicate,duplicate_id:dup?.id??null};
  })});
});
router.post('/prospects/import',upload.single('file'),(req,res)=>{
  const rows=inputRows(req);
  res.json(db.transaction(()=>{
    let imported=0,merged=0,skipped=0;
    for(const raw of rows){
      const p=validated(raw);
      if(match(p.website_key)){
        if(req.body.merge===true||req.body.merge==='true'){save(raw,'merge'); merged++;}else skipped++;
      }else {save(raw);imported++;}
    }
    return {imported,merged,skipped};
  })());
});
router.post('/prospects/bulk-market',(req,res)=>{
  const ids=req.body.ids;
  if(!Array.isArray(ids)||!ids.length||ids.length>5000) fail('Select 1 to 5000 prospects.');
  const m=market(req.body.market_id);
  db.transaction(()=>{for(const id of ids) db.prepare('UPDATE prospects SET market_id=? WHERE id=?').run(m,get(id).id);})();
  res.json({updated:ids.length});
});
router.get('/prospects/:id',(req,res)=>{
  const p=get(req.params.id);
  const e=evidenceFactors(p);
  res.json({...p,assessment:e.assessment,visibility:e.visibility,audits:db.prepare('SELECT id,url,status,score,started_at,finished_at,findings FROM audits WHERE prospect_id=? ORDER BY id DESC').all(p.id)});
});
router.post('/prospects/:id/identity',(req,res)=>{
  const p=get(req.params.id),audit=db.prepare("SELECT * FROM audits WHERE prospect_id=? AND status='complete' ORDER BY id DESC LIMIT 1").get(p.id) as Data|undefined;
  if(!audit) fail('Complete an audit first.');
  const identity=JSON.parse(audit.findings).identity;
  if(!identity) fail('No extracted identity evidence available.');
  const source=identity.evidence?.find((e:Data)=>e.companyName||e.emails?.length||e.phones?.length)?.url||audit.url;
  const values:Data={business_name:identity.companyName,contact_email:identity.contactEmails?.[0],contact_phone:identity.phones?.[0],contact_source_url:source};
  for(const k of Object.keys(values)) if(!values[k]) delete values[k];
  if(Object.keys(values).some(k=>p[k]&&p[k]!==values[k]&&!(k==='business_name'&&p[k]===p.website_key)) && req.body.confirmOverwrite!==true) fail('Confirm before replacing saved identity or contact information.',409);
  save(values,'edit',p.id);res.json(get(p.id));
});
router.patch('/prospects/:id',(req,res)=>{
  const p=get(req.params.id);
  res.json(db.transaction(()=>{
    save(req.body,'edit',p.id);
    if(req.body.opportunity_factors!==undefined){
      const factors=req.body.opportunity_factors;
      if(!factors||typeof factors!=='object'||Array.isArray(factors)||Object.keys(factors).some(k=>!Object.hasOwn(weights,k))) fail('Invalid opportunity factors.');
      for(const f of Object.values(factors) as Factor[]) if(!f||typeof f.evidence!=='string') fail('Supporting evidence is required.');
      const assessment=opportunityAssessment(factors);
      db.prepare('UPDATE prospects SET opportunity_score=?,opportunity_factors=? WHERE id=?').run(assessment.score,JSON.stringify(factors),p.id);
    }
    return get(p.id);
  })());
});
router.post('/prospects/:id/archive',(req,res)=>{
  const p=get(req.params.id);
  db.prepare('UPDATE prospects SET archived_at=COALESCE(archived_at,CURRENT_TIMESTAMP) WHERE id=?').run(p.id);
  res.json({id:p.id});
});
router.post('/discovery',upload.single('file'),(req,res)=>{
  const rows=inputRows(req);
  const insert=db.prepare('INSERT INTO discovery_queue(website,website_key,source_url,source,market_id,payload) VALUES(?,?,?,?,?,?)');
  db.transaction(()=>{for(const raw of rows){
    const p=validated(raw);
    insert.run(p.website,p.website_key,website(raw.source_url||p.website),req.file?'CSV':'Manual entry',p.market_id,JSON.stringify(p));
  }})();
  res.status(201).json({queued:rows.length});
});
router.get('/discovery',(_req,res)=>res.json(db.prepare(`SELECT q.*,m.name market_name,
  EXISTS(SELECT 1 FROM prospects p WHERE p.website_key=q.website_key) OR EXISTS(SELECT 1 FROM discovery_queue d WHERE d.website_key=q.website_key AND d.id<q.id AND d.status='Pending') AS duplicate,
  (SELECT a.status FROM audits a WHERE a.url=q.website ORDER BY a.id DESC LIMIT 1) audit_status
  FROM discovery_queue q LEFT JOIN markets m ON m.id=q.market_id ORDER BY q.id DESC`).all()));
router.post('/discovery/:id/review',(req,res)=>{
  res.json(db.transaction(()=>{
    const item=db.prepare('SELECT * FROM discovery_queue WHERE id=?').get(req.params.id) as Data;
    if(!item) fail('Discovery record not found.',404);
    if(item.status!=='Pending') fail('Already reviewed.',409);
    const action=req.body.action;
    if(!['accept','merge','dismiss'].includes(action)) fail('Invalid review action.');
    const id=action==='dismiss'?null:save(JSON.parse(item.payload),action==='merge'?'merge':'insert');
    db.prepare('UPDATE discovery_queue SET prospect_id=?,status=? WHERE id=?').run(id,id?'Accepted':'Dismissed',item.id);
    return {id};
  })());
});
