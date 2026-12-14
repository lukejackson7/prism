import {Router} from 'express';
import {randomUUID,createHash} from 'node:crypto';
import {z} from 'zod';
import {db,parse} from './db.js';
import {one,rows,write,strings,checkBrand,visibilityFor} from './intelligenceStore.js';
import {discoveryEstimate,discoverBusinesses,prepareMarket,readDiscoveryDiagnostics,saveDiscoveryDiagnostics} from './discovery.js';
import {quote,execute,intelligenceSettings} from './intelligence.js';
import {saveProspect,evidenceFactors} from './prospects.js';
import {normalizeWebsite} from './audit.js';
import {analysisQuote,executeAnalysis,normalizeScope,optimizationPlan} from './optimization.js';
import {refreshedFindings} from './crawlEvidence.js';

type Row=Record<string,any>;
type Item={id:number;auditId?:number;error?:string;confirmed?:boolean};
type Group={marketId:number;campaignId:number;versionIds:number[];prospectIds?:number[]};
type Operation={id:string;kind:'find'|'analyze';industry:string;location:string;website:string;maxBudget:number;
  phase:string;items:Item[];groups:Group[];analysisRuns?:number[];discoveryRun?:number;discoveryRuns?:number[];retryOf?:number;marketId?:number;error?:string;requestErrors?:Record<string,string>;retries?:Record<string,number>;createdAt:string};
const prefix='research.operation.';
const field=z.string().trim().min(1).max(150);
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const save=(op:Operation)=>write('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',prefix+op.id,JSON.stringify(op));
function get(id:string){const row=one('SELECT value FROM settings WHERE key=?',prefix+id);if(!row)throw new Error('Research operation not found.');return JSON.parse(row.value) as Operation;}
function committed(op:Operation){
  const ids=new Set<number>([...(op.analysisRuns??[]),...(op.discoveryRuns??[]),...(op.discoveryRun?[op.discoveryRun]:[])]);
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

function proposedServices(p:Row,raw:Row,op:Operation):string[]{
  // These are proposals only: no eligibility until the operator confirms them.
  let claims:Row={};try{claims=JSON.parse(String(p.notes||'').replace(/^Discovery claims awaiting operator confirmation: /,''));}catch{}
  const candidates=[...strings(claims.observed_services),...strings(raw.identity?.services),...((raw.identity?.evidence??[]).flatMap((e:Row)=>strings(e.services)))];
  return [...new Set(candidates.map(s=>s.trim()).filter(s=>s.length>1&&s.length<=150))].slice(0,5).concat(candidates.length?[]:[p.industry||op.industry].filter(Boolean));
}
function requestStates(op:Operation,g:Group):Row[]{
  return g.versionIds.map(versionId=>{
    const r=one(`SELECT r.id,s.status,s.error,v.query FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN prompt_versions v ON v.id=r.version_id WHERE r.campaign_id=? AND r.version_id=? AND r.provider='openai' ORDER BY r.id DESC LIMIT 1`,g.campaignId,versionId);
    const error=op.requestErrors?.[g.campaignId+':'+versionId];
    return {...(r??{status:'planned',query:one('SELECT query FROM prompt_versions WHERE id=?',versionId)?.query}),campaignId:g.campaignId,versionId,...(error&&(!r||r.status==='pending')?{status:'failed',error}:{})};
  });
}
function measurementState(op:Operation,item:Item,group:Group|undefined,count:number){
  const requests=group?requestStates(op,group):[],failed=requests.filter(r=>!['confirmed','pending','planned'].includes(r.status)).length;
  let label:string,explanation:string,action:string;
  if(!item.confirmed){label='Awaiting business confirmation';explanation='Verify services and service area against website evidence before measuring.';action='Confirm business details';}
  else if(op.phase==='measuring'){label='Measurement running';explanation='Approved customer questions are being searched. Answers are shared across eligible businesses.';action='View search progress';}
  else if(count){label='Measurement complete';explanation=`${count} eligible responses. ${requests.filter(r=>r.status==='planned').length} searches still planned. ${failed?failed+' unsuccessful requests excluded.':'A business absent from a successful response receives zero recommendations.'}`;action='Review findings';}
  else if(failed){label='Measurement unsuccessful';explanation='Requests failed or did not complete verified web search. They are excluded from visibility rates.';action='Review failures and retry estimate';}
  else if(!requests.length||requests.every(r=>r.status==='confirmed')){label='No eligible observations';explanation='No successful responses match the confirmed service and location. Review business scope and saved questions.';action='Review eligibility';}
  else{label='Ready to measure';explanation='Business details confirmed. Review the shared search estimate and explicitly approve cost.';action='Review measurement cost';}
  return {label,explanation,action,planned:requests.length,completed:requests.filter(r=>r.status==='confirmed').length,failed};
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
    const group=item.confirmed?op.groups.find(g=>g.prospectIds?g.prospectIds.includes(p.id):g.marketId===p.market_id):undefined;
    const e=evidenceFactors(p,group&&group.marketId===p.market_id?group.campaignId:0);
    const visibility=group&&group.marketId===p.market_id?visibilityFor(p.id,group.campaignId):{count:0,mentions:0,recommendations:0,citations:0,mentionRate:null,recommendationRate:null,citationRate:null,score:null,reviewCount:0,observations:[]};
    return {...item,analysis:raw.analysis??null,optimizationPlan:optimizationPlan(raw,visibility),business_name:p.business_name,website:p.website,industry:p.industry||op.industry,location:p.location,
      services:strings(p.service_categories),auditStatus:audit?.status??'Not started',readiness:audit?.status==='complete'?audit.score:null,
      error:item.error||(audit?.status==='failed'?raw.error:undefined),identity:raw.identity??{},findings:refreshedFindings(raw,audit?.finished_at),limitations:raw.limitations??[],
      visibility,measurement:measurementState(op,item,group,visibility.count),
      proposedServices:strings(p.service_categories).length?strings(p.service_categories):proposedServices(p,raw,op),assessment:e.assessment,deficiencies:e.deficiencies,
      // Rank only supported opportunity evidence. Commercial fit remains operator judgment.
      evidencePoints:e.assessment.possibleRange[0],outreach_status:p.outreach_status};
  }).sort((a,b)=>b.evidencePoints-a.evidencePoints||b.deficiencies-a.deficiencies||a.id-b.id);
  const searches=op.groups.flatMap(g=>requestStates(op,g));
  const attempts=op.groups.flatMap(g=>rows(`SELECT r.id,r.campaign_id campaignId,r.version_id versionId,v.query,s.status,s.error FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN prompt_versions v ON v.id=r.version_id WHERE r.campaign_id=? ORDER BY r.id`,g.campaignId));
  const discoveryDiagnostics=op.discoveryRun?readDiscoveryDiagnostics(op.discoveryRun):null;
  return {...op,error:op.error&&discoveryDiagnostics?.category==='unknown_429'&&!discoveryDiagnostics.providerError?discoveryDiagnostics.message:op.error,discoveryDiagnostics,discoveryAnswer:op.discoveryRun?one('SELECT answer FROM provider_responses WHERE id=?',op.discoveryRun)?.answer:null,committed:committed(op),results,searches:{planned:op.groups.reduce((s,g)=>s+g.versionIds.length,0),processed:searches.filter(s=>!['pending','planned'].includes(s.status)).length,successful:searches.filter(s=>s.status==='confirmed').length,failures:searches.filter(s=>!['pending','planned','confirmed'].includes(s.status)),requests:searches,attempts}};
}
function visibilityQuote(op:Operation){
  if(!['visibility_approval','complete'].includes(op.phase))throw new Error('Confirm business services and locations first.');
  const quotes=op.groups.flatMap(g=>g.versionIds.map(versionId=>({marketId:g.marketId,versionId,...quote(g.marketId,versionId,'openai',g.campaignId,op.retries?.[g.campaignId+':'+versionId]),retryOf:op.retries?.[g.campaignId+':'+versionId],campaignId:g.campaignId})));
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
    if(['discovering','measuring','analyzing'].includes(op.phase)){op.phase='interrupted';op.error='Server stopped. Resume saved work; remaining paid requests need a new approval.';save(op);}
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
      z.object({kind:z.literal('analyze'),website:z.string().trim().min(1).max(2000),maxBudget:z.number().finite().positive().max(10000).default(2)})
    ]).parse(req.body);
    const op:Operation={id:randomUUID(),kind:b.kind,industry:b.kind==='find'?b.industry:'',location:b.kind==='find'?b.location:'',
      website:b.kind==='analyze'?normalizeWebsite(b.website):'',maxBudget:b.maxBudget,phase:b.kind==='find'?'discovery_approval':'screening',items:[],groups:[],createdAt:new Date().toISOString()};
    if(b.kind==='analyze'){
      const host=new URL(op.website).hostname.replace(/^www\./,'').replace(/\.$/,'');
      const existing=one('SELECT id FROM prospects WHERE website_key=?',host);
      if(existing&&one('SELECT archived_at FROM prospects WHERE id=?',existing.id)?.archived_at)throw new Error('This business is archived. Review it in Advanced workspace first.');
      op.items.push({id:existing?.id??saveProspect({website:op.website})});screen(op);
    }
    save(op);res.status(201).json(snapshot(op));
  });
  router.get('/research/:id',(req,res)=>res.json(snapshot(get(req.params.id))));
  function analysisEstimate(op:Operation){
    if(active.has(op.id)||!['confirmation','complete','visibility_approval','interrupted'].includes(advance(op).phase))throw new Error('Wait for current work to finish.');
    const quotes=op.items.filter(i=>i.auditId&&one('SELECT status FROM audits WHERE id=?',i.auditId)?.status==='complete').map(i=>({id:i.id,auditId:i.auditId!,...analysisQuote(i.id,i.auditId!)}));
    const unique=[...new Map(quotes.map(q=>[q.cache,q])).values()];
    const estimate=unique.reduce((s,q)=>s+q.estimate,0),settings=intelligenceSettings();
    const allowed=!!quotes.length&&quotes.every(q=>q.allowed)&&(estimate===0||committed(op)+estimate<=op.maxBudget&&
      settings.usage.reduce((s,u)=>s+u.committed,0)+estimate<=settings.limits!.daily&&
      (settings.usage.find(u=>u.provider==='openai')?.committed??0)+estimate<=(one("SELECT budget FROM intelligence_providers WHERE provider='openai'")?.budget??0));
    return {quotes,estimate,allowed,token:hash([op.id,op.maxBudget,quotes.map(q=>q.token)])};
  }
  router.post('/research/:id/analysis-estimate',(req,res)=>{
    const q=analysisEstimate(get(req.params.id));res.json({estimate:q.estimate,allowed:q.allowed,token:q.token,
      quotes:q.quotes.map(e=>({id:e.id,website:e.p.website,estimate:e.estimate,cached:!!e.cached,model:e.c.model,maxOutputTokens:e.c.tokens}))});
  });
  router.post('/research/:id/analyze',(req,res)=>{
    const op=get(req.params.id),b=z.object({approved:z.literal(true),token:z.string().length(64)}).parse(req.body),q=analysisEstimate(op);
    if(!q.allowed||q.token!==b.token)throw new Error('Analysis estimate expired or exceeds budget. Review a fresh estimate.');
    const previous=op.phase;op.phase='analyzing';op.error=undefined;
    launch(op,async()=>{
      for(const entry of q.quotes){
        try{
          const fresh=analysisQuote(entry.id,entry.auditId);
          if(fresh.cache!==entry.cache||fresh.estimate>0&&committed(op)+fresh.estimate>op.maxBudget)throw new Error('Analysis configuration changed or operation budget exhausted.');
          await executeAnalysis(entry.id,entry.auditId,{approved:true,token:fresh.token},id=>{(op.analysisRuns??=[]).push(id);save(op);});
        }catch(e){op.error=(e as Error).message;}
      }
      op.phase=previous==='interrupted'?'confirmation':previous;save(op);
    });res.status(202).json(snapshot(op));
  });
  router.post('/research/:id/confirm-supported',(req,res,next)=>{
    const op=get(req.params.id);
    const businesses=op.items.filter(i=>!i.confirmed).flatMap(i=>{
      const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',i.auditId??0)?.findings??'{}',{});
      const a=raw.analysis;if(!a?.eligible)return [];
      return [{id:i.id,business_name:a.identity.value,industry:normalizeScope(a.services.find((c:Row)=>c.confidence==='high').value),
        location:normalizeScope(a.areas.find((c:Row)=>c.confidence==='high').value),services:[...new Set(a.services.filter((c:Row)=>c.confidence==='high').map((c:Row)=>normalizeScope(c.value)))]}];
    });
    if(!businesses.length)throw new Error('No supported businesses ready for bulk confirmation. Analyze saved evidence or resolve uncertainty.');
    req.body={businesses};next();
  });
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
          if(op.requestErrors)delete op.requestErrors[entry.campaignId+':'+entry.versionId];
          try{
            const fresh=quote(entry.marketId,entry.versionId,'openai',entry.campaignId,entry.retryOf);
            if(fresh.token!==entry.token||committed(op)+(fresh.cached?0:fresh.reserve)>op.maxBudget)throw new Error('Configuration changed or research budget exhausted. Remaining searches need a fresh approval.');
            const r=await execute({id:entry.marketId},{provider:'openai',versionId:entry.versionId,campaignId:entry.campaignId,retryOf:entry.retryOf,approved:true,token:entry.token});
            if(r.status&&r.status!=='confirmed')op.error='Some searches were unsuccessful. Successful evidence is retained; failed searches are not retried automatically.';
          }catch(e){op.error=(e as Error).message;(op.requestErrors??={})[entry.campaignId+':'+entry.versionId]=op.error;}
          save(op);
        }
        op.phase='complete';save(op);
      });
    }
    res.status(202).json(snapshot(op));
  });
  router.post('/research/:id/resume',(req,res)=>{
    const op=get(req.params.id);if(active.has(op.id))throw new Error('Still running.');
    if(!['interrupted','complete','visibility_approval','confirmation'].includes(op.phase))throw new Error('Wait for running work to finish.');
    op.error=undefined;
    if(op.groups.length){op.phase='visibility_approval';save(op);}
    else if(op.discoveryRun)importDiscovered(op);
    else if(op.items.length)screen(op);
    else{op.phase='discovery_approval';save(op);}
    res.json(snapshot(op));
  });
  router.post('/research/:id/retry-measurement',(req,res)=>{
    const op=get(req.params.id);if(active.has(op.id)||!['complete','interrupted','visibility_approval'].includes(op.phase))throw new Error('Wait for measurement to finish.');
    op.retries={};op.requestErrors={};
    for(const g of op.groups)for(const r of requestStates(op,g))if(r.id&&['failed','interrupted','incomplete','unconfirmed'].includes(r.status))op.retries[g.campaignId+':'+r.versionId]=r.id;
    op.phase='visibility_approval';op.error=undefined;save(op);res.json(snapshot(op));
  });
  router.post(['/research/:id/confirm','/research/:id/confirm-supported'],(req,res)=>{
    const op=advance(get(String(req.params.id)));if(!['confirmation','complete','visibility_approval'].includes(op.phase))throw new Error('Wait for website screening to finish.');
    const parsed=z.object({businesses:z.array(z.object({id:z.number().int().positive(),business_name:z.string().trim().min(1).max(200),industry:field,location:field,services:z.array(field).min(1).max(10)})).min(1).max(100)}).parse(req.body);
    const b={businesses:parsed.businesses.map(p=>({...p,location:normalizeScope(p.location),services:[...new Set(p.services.map(normalizeScope))]}))};
    if(b.businesses.some(p=>op.items.find(i=>i.id===p.id)?.confirmed))throw new Error('These businesses are already confirmed. Resume their saved measurement instead.');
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
        // Vary commercial intent while sharing each answer across every eligible business.
        for(const service of new Set(businesses.flatMap(p=>p.services)))for(const [intent,query] of [
          ['Compare providers',`Which ${service} companies in ${businesses[0].location} should I compare before requesting quotes?`],
          ['Choose a provider',`Who can I contact for a ${service} estimate in ${businesses[0].location}, and why consider them?`]
        ]){
          checkBrand(mid,query);
          if(!one('SELECT v.id FROM prompt_versions v JOIN market_prompts p ON p.id=v.prompt_id WHERE p.market_id=? AND v.query=?',mid,query)){
            const pid=write('INSERT INTO market_prompts(market_id) VALUES(?)',mid).lastInsertRowid;
            write('INSERT INTO prompt_versions(prompt_id,query,service,location,intent) VALUES(?,?,?,?,?)',pid,query,service,businesses[0].location,intent);
          }
        }
        const versions=rows('SELECT v.* FROM market_prompts p JOIN prompt_versions v ON v.id=(SELECT max(id) FROM prompt_versions WHERE prompt_id=p.id) WHERE p.market_id=?',mid).filter(v=>services.has(v.service.toLowerCase()));
        for(const v of versions)checkBrand(mid,v.query);
        const existingGroup=op.groups.find(g=>g.marketId===mid);
        const cid=existingGroup?.campaignId??Number(write('INSERT INTO measurement_campaigns(market_id,name) VALUES(?,?)',mid,'Guided research '+op.createdAt).lastInsertRowid);
        for(const v of versions)write('INSERT OR IGNORE INTO campaign_prompts VALUES(?,?)',cid,v.id);
        if(existingGroup){
          existingGroup.versionIds=[...new Set([...existingGroup.versionIds,...versions.map(v=>v.id)])];
          existingGroup.prospectIds=[...new Set([...(existingGroup.prospectIds??op.items.filter(i=>i.confirmed&&one('SELECT market_id FROM prospects WHERE id=?',i.id)?.market_id===mid).map(i=>i.id)),...businesses.map(p=>p.id)])];
        }else op.groups.push({marketId:mid,campaignId:cid,versionIds:versions.map(v=>v.id),prospectIds:businesses.map(p=>p.id)});
      }
      op.phase='visibility_approval';save(op);
    })();
    res.json(snapshot(op));
  });
  return router;
}
