import {Router} from 'express';
import {randomUUID,createHash} from 'node:crypto';
import {z} from 'zod';
import {db,parse} from './db.js';
import {one,rows,write,strings,checkBrand,visibilityFor} from './intelligenceStore.js';
import {discoveryEstimate,discoverBusinesses,prepareMarket,readDiscoveryDiagnostics,saveDiscoveryDiagnostics} from './discovery.js';
import {quote,execute,intelligenceSettings} from './intelligence.js';
import {saveProspect,evidenceFactors} from './prospects.js';
import {normalizeWebsite} from './audit.js';

type Row=Record<string,any>;
type Item={id:number;auditId?:number;error?:string;confirmed?:boolean};
type Group={marketId:number;campaignId:number;versionIds:number[]};
type Operation={id:string;kind:'find'|'analyze';industry:string;location:string;website:string;maxBudget:number;
  phase:string;items:Item[];groups:Group[];discoveryRun?:number;discoveryRuns?:number[];retryOf?:number;marketId?:number;error?:string;createdAt:string};
const prefix='research.operation.';
const field=z.string().trim().min(1).max(150);
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const save=(op:Operation)=>write('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',prefix+op.id,JSON.stringify(op));
function get(id:string){const row=one('SELECT value FROM settings WHERE key=?',prefix+id);if(!row)throw new Error('Research operation not found.');return JSON.parse(row.value) as Operation;}
function committed(op:Operation){
  const ids=new Set<number>([...(op.discoveryRuns??[]),...(op.discoveryRun?[op.discoveryRun]:[])]);
  for(const g of op.groups)for(const r of rows('SELECT id FROM market_runs WHERE campaign_id=?',g.campaignId))ids.add(r.id);
  return [...ids].reduce((sum,id)=>sum+(one('SELECT coalesce(reported,reserved) cost FROM provider_usage WHERE run_id=?',id)?.cost??0),0);
}
function discoveryInput(op:Operation){return {industry:op.industry,location:op.location,count:10,...(op.retryOf?{retryOf:op.retryOf}:{})};}
function advance(op:Operation){
  if(op.phase==='screening'&&op.items.every(i=>i.error||i.auditId&&one('SELECT status FROM audits WHERE id=?',i.auditId)?.status!=='running')){
    op.phase='confirmation';save(op);
  }
  return op;
}
function snapshot(op:Operation){
  advance(op);
  if(op.kind==='find'&&op.discoveryRun&&op.phase==='confirmation'&&!op.items.length){
    op.phase='discovery_empty';op.error='Previous discovery imported no businesses. Older requests did not retain rejection diagnostics. Review the saved response and request a fresh estimate to retry.';save(op);
  }
  const results=op.items.map(item=>{
    const p=one('SELECT * FROM prospects WHERE id=?',item.id)!;
    const audit=item.auditId?one('SELECT * FROM audits WHERE id=?',item.auditId):undefined;
    const raw=parse<Row>(audit?.findings??'{}',{});
    const group=item.confirmed?op.groups.find(g=>g.marketId===p.market_id):undefined;
    const e=evidenceFactors(p,group?.campaignId??0);
    const visibility=group?visibilityFor(p.id,group.campaignId):{count:0,score:null,reviewCount:0,observations:[]};
    return {...item,business_name:p.business_name,website:p.website,industry:p.industry||op.industry,location:p.location,
      services:strings(p.service_categories),auditStatus:audit?.status??'Not started',readiness:audit?.status==='complete'?audit.score:null,
      error:item.error||(audit?.status==='failed'?raw.error:undefined),identity:raw.identity??{},findings:raw.findings??[],limitations:raw.limitations??[],
      visibility,assessment:e.assessment,deficiencies:e.deficiencies,
      // Rank only supported opportunity evidence. Commercial fit remains operator judgment.
      evidencePoints:e.assessment.possibleRange[0],outreach_status:p.outreach_status};
  }).sort((a,b)=>b.evidencePoints-a.evidencePoints||b.deficiencies-a.deficiencies||a.id-b.id);
  const searches=op.groups.flatMap(g=>rows('SELECT s.status FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.campaign_id=?',g.campaignId));
  const discoveryDiagnostics=op.discoveryRun?readDiscoveryDiagnostics(op.discoveryRun):null;
  return {...op,discoveryDiagnostics,discoveryAnswer:op.discoveryRun?one('SELECT answer FROM provider_responses WHERE id=?',op.discoveryRun)?.answer:null,committed:committed(op),results,searches:{planned:op.groups.reduce((s,g)=>s+g.versionIds.length,0),processed:searches.filter(s=>s.status!=='pending').length,successful:searches.filter(s=>s.status==='confirmed').length}};
}
function visibilityQuote(op:Operation){
  if(!['visibility_approval','complete'].includes(op.phase))throw new Error('Confirm business services and locations first.');
  const quotes=op.groups.flatMap(g=>g.versionIds.map(versionId=>({marketId:g.marketId,versionId,...quote(g.marketId,versionId,'openai',g.campaignId),campaignId:g.campaignId})));
  const estimate=quotes.reduce((sum,q)=>sum+(q.cached?0:q.reserve),0);
  const settings=intelligenceSettings(),spent=settings.usage.reduce((s,u)=>s+u.committed,0);
  const provider=(settings.providers as Row[]).find(p=>p.provider==='openai')!;
  const allowed=!!quotes.length&&quotes.every(q=>q.allowed)&&committed(op)+estimate<=op.maxBudget&&spent+estimate<=settings.limits!.daily&&
    (settings.usage.find(p=>p.provider==='openai')?.committed??0)+estimate<=provider.budget;
  return {quotes,estimate,allowed,token:hash([op.id,op.maxBudget,quotes.map(q=>q.token)]),committed:committed(op)};
}
export function researchRouter(enqueueAudit:(input:{url:string;prospectId?:number})=>{id:number},discover=discoverBusinesses){
  const router=Router(),active=new Set<string>();
  // A restart never grants fresh paid approval. Saved run IDs preserve uncertain charges.
  for(const row of rows("SELECT value FROM settings WHERE key LIKE 'research.operation.%'")){
    const op=JSON.parse(row.value) as Operation;
    if(['discovering','measuring'].includes(op.phase)){op.phase='interrupted';op.error='Server stopped. Resume saved work; any remaining paid searches need a new approval.';save(op);}
  }
  function screen(op:Operation){
    op.phase='screening';
    for(const item of op.items){
      if(item.auditId||item.error)continue;
      try{const p=one('SELECT * FROM prospects WHERE id=?',item.id)!;
        const previous=one('SELECT id,status,url FROM audits WHERE prospect_id=? ORDER BY id DESC LIMIT 1',item.id);
        item.auditId=previous&&previous.url===p.website&&['complete','running'].includes(previous.status)?previous.id:enqueueAudit({url:p.website,prospectId:p.id}).id;
      }catch(e){item.error=String((e as Error).message);}
      save(op);
    }
    save(op);advance(op);
  }
  function importDiscovered(op:Operation){
    const run=one('SELECT r.market_id,s.status,s.error FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.id=?',op.discoveryRun);
    if(!run||run.status!=='discovered')throw new Error(run?.error||'Discovery did not finish. Saved results and uncertain charges are retained. Start a new search to request another paid attempt.');
    op.marketId=run.market_id;
    // Reuse existing businesses; accept queue entries for screening, never for qualification.
    const recorded=one('SELECT value FROM settings WHERE key=?','discovery.candidates.'+op.discoveryRun);
    const hosts=recorded?parse<string[]>(recorded.value,[]):null;
    const candidates=rows('SELECT * FROM discovery_queue WHERE source=?','OpenAI web search').filter(c=>hosts===null?c.market_id===op.marketId:hosts.includes(c.website_key));
    for(const c of candidates){
      if(c.status==='Dismissed')continue;
      try{const existing=one('SELECT id FROM prospects WHERE website_key=? AND archived_at IS NULL',c.website_key);
        if(!existing&&one('SELECT id FROM prospects WHERE website_key=? AND archived_at IS NOT NULL',c.website_key))continue;
        const id=existing?.id??saveProspect(JSON.parse(c.payload),'merge');
        if(!op.items.some(i=>i.id===id))op.items.push({id});
        write("UPDATE discovery_queue SET prospect_id=?,status='Accepted' WHERE id=?",id,c.id);
      }catch(e){op.error='One candidate could not be imported: '+(e as Error).message;}
      save(op);
    }
    // Discovery already deduplicates against prospects; include those matching this market too.
    const known=hosts===null?rows('SELECT id FROM prospects WHERE market_id=? AND archived_at IS NULL',op.marketId):hosts.flatMap(host=>rows('SELECT id FROM prospects WHERE website_key=? AND archived_at IS NULL',host));
    for(const p of known)if(!op.items.some(i=>i.id===p.id))op.items.push({id:p.id});
    if(!op.items.length){
      const d=readDiscoveryDiagnostics(op.discoveryRun!);
      op.error=run.error||d?.message||'No importable businesses. Review saved discovery candidates for dismissed, archived or duplicate businesses before retrying.';
      if(d?.accepted){op.error='Discovered businesses were already archived, dismissed, or failed import. Review these businesses in Advanced workspace before starting another search.';d.category='duplicate_businesses';d.message=op.error;saveDiscoveryDiagnostics(op.discoveryRun!,d);}
      op.phase='discovery_empty';save(op);return;
    }
    screen(op);
  }
  function launch(op:Operation,work:()=>Promise<void>){
    if(active.has(op.id))throw new Error('This operation is already running.');
    active.add(op.id);save(op);
    void work().catch(e=>{op.error=(e as Error).message;op.phase='interrupted';save(op);}).finally(()=>active.delete(op.id));
  }
  router.get('/research',(_req,res)=>res.json(rows("SELECT value FROM settings WHERE key LIKE 'research.operation.%' ORDER BY key DESC").map(r=>{
    const op=advance(JSON.parse(r.value));return {id:op.id,kind:op.kind,industry:op.industry,location:op.location,website:op.website,phase:op.phase,createdAt:op.createdAt};
  }).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))));
  router.post('/research',(req,res)=>{
    const b=z.discriminatedUnion('kind',[
      z.object({kind:z.literal('find'),industry:field,location:field,maxBudget:z.number().finite().positive().max(10000)}),
      z.object({kind:z.literal('analyze'),website:z.string().trim().min(1).max(2000)})
    ]).parse(req.body);
    const op:Operation={id:randomUUID(),kind:b.kind,industry:b.kind==='find'?b.industry:'',location:b.kind==='find'?b.location:'',
      website:b.kind==='analyze'?normalizeWebsite(b.website):'',maxBudget:b.kind==='find'?b.maxBudget:2,phase:b.kind==='find'?'discovery_approval':'screening',items:[],groups:[],createdAt:new Date().toISOString()};
    if(b.kind==='analyze'){
      const host=new URL(op.website).hostname.replace(/^www\./,'').replace(/\.$/,'');
      const existing=one('SELECT id FROM prospects WHERE website_key=?',host);
      if(existing&&one('SELECT archived_at FROM prospects WHERE id=?',existing.id)?.archived_at)throw new Error('This business is archived. Review it in Advanced workspace first.');
      op.items.push({id:existing?.id??saveProspect({website:op.website})});screen(op);
    }
    save(op);res.status(201).json(snapshot(op));
  });
  router.get('/research/:id',(req,res)=>res.json(snapshot(get(req.params.id))));
  router.post('/research/:id/retry',(req,res)=>{
    const op=get(req.params.id);if(active.has(op.id))throw new Error('Still running.');
    if(!op.discoveryRun||op.items.length||op.groups.length||!['interrupted','discovery_empty'].includes(op.phase))throw new Error('Only failed or empty discovery requests can be retried.');
    // Retain every previous reservation in this operation budget, including uncertain charges.
    op.retryOf=op.discoveryRun;op.phase='discovery_approval';op.error=undefined;save(op);
    res.json(snapshot(op));
  });
  router.post('/research/:id/estimate',(req,res)=>{
    const op=get(req.params.id);
    if(op.phase==='discovery_approval'){
      const q=discoveryEstimate(discoveryInput(op));res.json({...q,allowed:q.allowed&&q.estimate+committed(op)<=op.maxBudget});
    }else{
      const q=visibilityQuote(op);res.json({...q,quotes:q.quotes.map(q=>({marketId:q.marketId,versionId:q.versionId,campaignId:q.campaignId,query:q.query,estimate:q.cached?0:q.reserve,cached:!!q.cached}))});
    }
  });
  router.post('/research/:id/approve',(req,res)=>{
    const b=z.object({approved:z.literal(true),token:z.string().length(64)}).parse(req.body),op=get(req.params.id);
    if(active.has(op.id))throw new Error('This operation is already running.');
    if(op.phase==='discovery_approval'){
      const q=discoveryEstimate(discoveryInput(op));
      if(!q.allowed||q.token!==b.token||q.estimate+committed(op)>op.maxBudget)throw new Error('Estimate expired or exceeds your research budget. Request a fresh estimate.');
      op.phase='discovering';launch(op,async()=>{
        await discover({...discoveryInput(op),...b},undefined,id=>{op.discoveryRuns=[...new Set([...(op.discoveryRuns??[]),...(op.discoveryRun?[op.discoveryRun]:[]),id])];op.discoveryRun=id;save(op);});
        importDiscovered(op);
      });
    }else{
      const q=visibilityQuote(op);
      if(!q.allowed||q.token!==b.token)throw new Error('Estimate expired or exceeds budget. Request a fresh estimate.');
      op.phase='measuring';op.error=undefined;
      launch(op,async()=>{
        for(const entry of q.quotes){
          try{
            const fresh=quote(entry.marketId,entry.versionId,'openai',entry.campaignId);
            if(fresh.token!==entry.token||committed(op)+(fresh.cached?0:fresh.reserve)>op.maxBudget)throw new Error('Configuration changed or research budget exhausted. Remaining searches need a fresh approval.');
            const r=await execute({id:entry.marketId},{provider:'openai',versionId:entry.versionId,campaignId:entry.campaignId,approved:true,token:entry.token});
            if(r.status&&r.status!=='confirmed')op.error='Some searches were unsuccessful. Successful evidence is retained; failed searches are not retried automatically.';
          }catch(e){op.error=(e as Error).message;}
          save(op);
        }
        op.phase='complete';save(op);
      });
    }
    res.status(202).json(snapshot(op));
  });
  router.post('/research/:id/resume',(req,res)=>{
    const op=get(req.params.id);if(active.has(op.id))throw new Error('Still running.');
    if(op.phase!=='interrupted')throw new Error('Only interrupted operations need resuming.');
    op.error=undefined;
    if(op.groups.length){op.phase='visibility_approval';save(op);}
    else if(op.discoveryRun)importDiscovered(op);
    else if(op.items.length)screen(op);
    else{op.phase='discovery_approval';save(op);}
    res.json(snapshot(op));
  });
  router.post('/research/:id/confirm',(req,res)=>{
    const op=advance(get(req.params.id));if(op.phase!=='confirmation')throw new Error('Wait for website screening to finish.');
    const b=z.object({businesses:z.array(z.object({id:z.number().int().positive(),business_name:z.string().trim().min(1).max(200),industry:field,location:field,services:z.array(field).min(1).max(10)})).min(1).max(100)}).parse(req.body);
    if(new Set(b.businesses.map(p=>p.id)).size!==b.businesses.length||b.businesses.some(p=>!op.items.some(i=>i.id===p.id)))throw new Error('Choose businesses from this operation only.');
    db.transaction(()=>{
      for(const p of b.businesses){
        const item=op.items.find(i=>i.id===p.id)!,previous=one('SELECT * FROM prospects WHERE id=?',p.id)!;
        const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',item.auditId??0)?.findings??'{}',{});
        const identity=raw.identity??{};
        saveProspect({business_name:p.business_name,industry:p.industry,location:p.location,service_categories:p.services,
          contact_email:previous.contact_email||identity.contactEmails?.[0]||'',contact_phone:previous.contact_phone||identity.phones?.[0]||'',
          contact_source_url:previous.contact_source_url||identity.evidence?.[0]?.url||''},'edit',p.id);
        let mid=0;
        for(const service of p.services)mid=prepareMarket(p.industry,p.location,service).marketId;
        write('UPDATE prospects SET market_id=? WHERE id=?',mid,p.id);
        op.items.find(i=>i.id===p.id)!.confirmed=true;
      }
      for(const mid of new Set(b.businesses.map(p=>one('SELECT market_id FROM prospects WHERE id=?',p.id)!.market_id))){
        const businesses=b.businesses.filter(p=>one('SELECT market_id FROM prospects WHERE id=?',p.id)!.market_id===mid);
        const services=new Set(businesses.flatMap(p=>p.services.map(s=>s.toLowerCase())));
        const versions=rows('SELECT v.* FROM market_prompts p JOIN prompt_versions v ON v.id=(SELECT max(id) FROM prompt_versions WHERE prompt_id=p.id) WHERE p.market_id=?',mid).filter(v=>services.has(v.service.toLowerCase()));
        for(const v of versions)checkBrand(mid,v.query);
        const cid=Number(write('INSERT INTO measurement_campaigns(market_id,name) VALUES(?,?)',mid,'Guided research '+op.createdAt).lastInsertRowid);
        for(const v of versions)write('INSERT INTO campaign_prompts VALUES(?,?)',cid,v.id);
        op.groups.push({marketId:mid,campaignId:cid,versionIds:versions.map(v=>v.id)});
      }
      op.phase='visibility_approval';save(op);
    })();
    res.json(snapshot(op));
  });
  return router;
}
