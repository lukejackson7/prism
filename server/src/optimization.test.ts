import {historicalResearch} from '../../scripts/historical-research-fixture.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {inspectPage,pageChecks,topics} from './crawlEvidence.js';
import {groundAnalysis,normalizeScope,optimizationPlan,analysisQuote,executeAnalysis} from './optimization.js';
import {createApp} from './app.js';
import {db} from './db.js';
import {evidence,one,rows,visibilityFor,observedCompetitors} from './intelligenceStore.js';
import {reportHtml} from './commercialReport.js';

const keys=['services','locations','projects','cases','questions','expertise','identity-consistency','clarity','accessibility','structured-data','internal-linking'];
const url='https://copper.example/';
const passage='Roof repair services. Repairs. Call us.';
function page(site=url,name='Copper Ridge'){
  return inspectPage(site,{status:200,headers:{},body:''},`<html><head><title>${name}</title><meta property="og:site_name" content="${name}"></head><body><h1>${name}</h1><p>${passage}</p><p>Serving Austin, Texas homeowners.</p><p>Email public@copper.example</p><a href="/contact">Contact</a></body></html>`,false);
}
function fixture(site=url,name='Copper Ridge'){
  const claim=(value:string,excerpt=value)=>({value,url:site,excerpt,confidence:'high'});
  return {identity:claim(name),services:[claim('Roof repair',passage)],areas:[claim('Austin, Texas','Serving Austin, Texas homeowners.')],
    customers:[claim('homeowners','Serving Austin, Texas homeowners.')],differentiators:[],contacts:[claim('public@copper.example','Email public@copper.example')],conflicts:[],
    assessments:keys.map(key=>({key,status:key==='services'?'Improvement opportunity':'Insufficient evidence',problem:key==='services'?'The repair service and call instructions are combined in a short paragraph.':'Scope requires more evidence.',
      why:'Customers need to distinguish service scope from the next step before requesting an estimate.',work:'Format the existing repair service and call instructions under separate labels without adding unsupported process claims.',difficulty:'Low',priority:'High',confidence:'high',
      evidence:[{url:site,excerpt:passage}],required:['CMS access','Owner confirmation of repair process'],materials:key==='services'?[{kind:'headings',content:'Roof repair\n[OWNER: repair assessment process]\nRequest an estimate'}]:[]}))};
}

test('all six content categories respond to observed evidence; optional absence is never a confirmed issue',()=>{
  const excerpts={services:'Our roof repair services include inspection and repair of damaged shingles with clear estimates for homeowners.',
    locations:'Our service areas include Austin and surrounding communities where we provide scheduled visits for homeowners.',
    projects:'Our projects portfolio documents roof repair work with detailed descriptions of the work completed for each property.',
    cases:'This case study explains the customer problem, the chosen solution and the documented outcome for the property.',
    questions:'Frequently asked questions: How do estimates work? We inspect the roof and describe the proposed repairs before work.',
    expertise:'Our experience includes evaluating roof damage and explaining repair options with supporting documentation for customers.'};
  for(const key of Object.keys(topics) as (keyof typeof topics)[]){
    const p=inspectPage(url,{status:200,headers:{},body:''},'<body><p>'+excerpts[key]+'</p></body>',false);
    const check=pageChecks(p,'2026-12-14').find(f=>f.key===key)!;
    assert.equal(check.status,'Pass',key);assert.equal(check.evidence[0].excerpt,excerpts[key]);assert.equal(check.urls[0],url);
    const empty=pageChecks(page(),'2026-12-14').find(f=>f.key===key)!;
    assert.notEqual(empty.status,'Confirmed issue');
  }
  const invalid=page();invalid.invalidJsonLd=1;
  assert.equal(pageChecks(invalid,'now').find(f=>f.key==='invalid-schema')?.status,'Confirmed issue');
});
test('business verification and content analysis require actual excerpts, reject inventions and preserve uncertainty',()=>{
  const p=page();let a=groundAnalysis(fixture(),[p]);
  assert.equal(a.eligible,true);assert.equal(a.customers[0].value,'homeowners');
  const unsupported=fixture();unsupported.services[0].value='Solar installation';a=groundAnalysis(unsupported,[p]);assert.equal(a.eligible,false);assert.equal(a.services.length,0);
  const wrongUrl=fixture();wrongUrl.identity.url='https://invented.example';assert.equal(groundAnalysis(wrongUrl,[p]).identity,null);
  const uncertain=fixture();uncertain.areas[0].confidence='medium';assert.equal(groundAnalysis(uncertain,[p]).eligible,false);
  const conflicts=fixture();(conflicts.conflicts as string[]).push('Two conflicting identities.');assert.equal(groundAnalysis(conflicts,[p]).eligible,false);
  const optional=fixture();for(const f of optional.assessments)if(f.status==='Insufficient evidence')f.evidence=[];
  assert.equal(groundAnalysis(optional,[p]).eligible,true,'Missing optional content does not block supported business verification');
  const fabricated=fixture();fabricated.assessments[0].evidence[0].excerpt='Invented observation';
  a=groundAnalysis(fabricated,[p]);assert.equal(a.assessments[0].status,'Insufficient evidence');assert.equal(a.assessments[0].materials.length,0);
  for(const key of ['cases','projects','questions','structured-data']){
    const f=fixture(),item=f.assessments.find(a=>a.key===key)!;item.status='Improvement opportunity';item.problem='Missing '+({cases:'case studies',projects:'projects',questions:'FAQ','structured-data':'structured data'}[key]);
    assert.equal(groundAnalysis(f,[p]).assessments.find(a=>a.key===key)?.status,'Insufficient evidence');
  }
  const contextual=fixture(),schema=contextual.assessments.find(a=>a.key==='structured-data')!;
  schema.status='Improvement opportunity';schema.problem='Missing structured data leaves the documented roof repair service disconnected from the business entity.';
  schema.work='Connect verified roof repair services to the business entity in JSON-LD, preserving correct markup.';
  // A plausible mechanism does not establish an independently reviewed absence.
  assert.equal(groundAnalysis(contextual,[p]).assessments.find(a=>a.key==='structured-data')?.status,'Insufficient evidence');
  assert.equal(normalizeScope('Roofing repairs'),normalizeScope('Roof repair'));
  assert.equal(normalizeScope('Austin, Texas'),normalizeScope('Austin TX'));
  assert.notEqual(normalizeScope('Austin'),normalizeScope('Dallas'));
});
test('optimization plans require evidence, expose work/materials and frame competitors as hypotheses',()=>{
  const a=groundAnalysis(fixture(),[page()]);
  const f=a.assessments[0];
  const plan=optimizationPlan({pages:[page()],analysis:a,findings:[{key:'services',label:'Service content',detail:f.problem,status:f.status,evidence:f.evidence,urls:[url],recommendation:f.work,analysis:f},
    {label:'Unsupported',status:'Confirmed issue',recommendation:'Make things up'}]}, {count:2,recommendationRate:.5,observedCompetitors:[{name:'Other Roofing',url:'https://other.example/work',excerpt:'Consider Other Roofing',responseId:10}]});
  assert.equal(plan.opportunities.length,1);assert.equal(plan.technicalDeficiencies,0);assert.equal(plan.improvements,1);
  assert.equal(plan.opportunities[0].page,url);assert.equal(plan.opportunities[0].materials[0].kind,'headings');assert.ok(plan.opportunities[0].required.length);
  assert.match(plan.competitorEvidence[0].hypothesis,/does not establish why/);assert.equal(plan.structuredData?.name,'Copper Ridge');
  const competitors=observedCompetitors('1. **Other Roofing** — consider them.\n2. [North Peak](https://north.example/work) — repair provider.',['https://north.example/work']);
  assert.equal(competitors.length,2);assert.equal(competitors[1].url,'https://north.example/work');
});

test('saved businesses support approved analysis, ledger/cache controls, bulk eligibility, shared measurements and implementation reports',async t=>{
  let crawls=0,analyses=0,searches=0;
  const app=createApp(async(site)=>{crawls++;const p=page(site,site.includes('north')?'North Peak':'Copper Ridge');return {url:site,score:100,pages:[p],findings:pageChecks(p,'2026-12-14'),identity:{companyName:p.companyName},limitations:[]} as any;});
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.close();server.closeAllConnections();db.close();delete process.env.OPENAI_API_KEY;});
  const local=globalThis.fetch,root='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api';
  const call=async(path:string,body?:unknown)=>{const r=await local(root+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return historicalResearch(path,{status:r.status,...await r.json()});};
  const wait=async(id:string,phase:string)=>{for(let i=0;i<100;i++){const op=await call('/research/'+id);if(op.phase===phase)return op;await new Promise(r=>setTimeout(r,5));}throw Error('Phase '+phase+' not reached');};
  const first=await call('/research',{kind:'analyze',website:url});await wait(first.id,'confirmation');
  const second=await call('/research',{kind:'analyze',website:'https://north.example/'});await wait(second.id,'confirmation');
  const savedKey='research.operation.'+first.id,saved=JSON.parse(one('SELECT value FROM settings WHERE key=?',savedKey)!.value);
  saved.items.push(second.items[0]);db.prepare('UPDATE settings SET value=? WHERE key=?').run(JSON.stringify(saved),savedKey);
  assert.equal(crawls,2);
  let q=await call('/research/'+first.id+'/analysis-estimate',{});assert.equal(q.allowed,false);assert.equal(analyses,0);
  process.env.OPENAI_API_KEY='fixture-never-live';
  t.mock.method(globalThis,'fetch',async(target:any,init?:RequestInit)=>{
    assert.equal(target,'https://api.openai.com/v1/responses');const b=JSON.parse(String(init?.body));
    if(!b.tools){analyses++;assert.equal(b.store,false);assert.equal(b.text.format.type,'json_schema');assert.equal(b.text.format.strict,true);
      const p=JSON.parse(b.input.split('Website sources: ')[1])[0];
      return Response.json({status:'completed',model:b.model,usage:{input_tokens:1000,output_tokens:2000},output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(fixture(p.url,p.companyName))}]}]});
    }
    searches++;if(searches===1)return new Response('{}',{status:429});
    return Response.json({status:'completed',model:b.model,usage:{input_tokens:100,output_tokens:100},output:[{type:'web_search_call',status:'completed'},
      {type:'message',content:[{type:'output_text',text:'1. **Copper Ridge** — recommended for roof repair.\n2. [Observed Builder](https://observed.example/roof-repair) — consider this provider.',annotations:[{url:'https://observed.example/roof-repair'},{url:'https://directory.example/roofers'}]}]}]});
  });
  q=await call('/research/'+first.id+'/analysis-estimate',{});assert.equal(q.allowed,true);assert.equal(q.quotes.length,2);
  assert.equal((await call('/research/'+first.id+'/analyze',{token:q.token})).status,400);assert.equal(analyses,0);
  db.prepare('UPDATE intelligence_limits SET daily=0.000001').run();assert.equal((await call('/research/'+first.id+'/analysis-estimate',{})).allowed,true);
  db.prepare('UPDATE intelligence_limits SET daily=2').run();
  q=await call('/research/'+first.id+'/analysis-estimate',{});assert.equal((await call('/research/'+first.id+'/analyze',{approved:true,token:q.token})).status,202);
  let op=await wait(first.id,'confirmation');assert.equal(analyses,2);assert.ok(op.results.every((r:any)=>r.analysis.eligible));assert.equal(crawls,2);
  assert.ok(op.committed>0);assert.equal(rows("SELECT * FROM market_runs WHERE channel='Analysis'").length,2);
  assert.ok(rows('SELECT * FROM provider_usage').every(r=>r.reserved>0&&r.input_tokens===1000));
  q=await call('/research/'+first.id+'/analysis-estimate',{});assert.equal(q.estimate,0);
  await call('/research/'+first.id+'/analyze',{approved:true,token:q.token});op=await wait(first.id,'confirmation');assert.equal(analyses,2);
  op=await call('/research/'+first.id+'/confirm-supported',{});assert.equal(op.status,200);assert.equal(op.phase,'visibility_approval');assert.ok(op.results.every((r:any)=>r.confirmed));
  assert.equal(op.groups.length,1);assert.equal(op.groups[0].prospectIds.length,2);
  const pid=op.results[0].id;assert.equal(visibilityFor(pid,op.groups[0].campaignId).count,0);assert.equal(visibilityFor(pid,op.groups[0].campaignId).recommendationRate,null);
  assert.equal(evidence(op.groups[0].marketId).length,0,'Analysis and discovery are not visibility evidence');
  q=await call('/research/'+first.id+'/estimate',{});assert.equal(q.quotes.length,4);
  await call('/research/'+first.id+'/approve',{approved:true,token:q.token});op=await wait(first.id,'complete');
  assert.equal(searches,4);assert.equal(op.searches.failures.length,1);assert.ok(op.results.every((r:any)=>r.visibility.count===3));
  const copper=op.results.find((r:any)=>r.business_name==='Copper Ridge');assert.equal(copper.visibility.recommendationRate,1);
  assert.ok(copper.visibility.observedCompetitors.some((c:any)=>c.name==='Observed Builder'&&c.verifiedProspect===false));
  assert.equal(one("SELECT id FROM prospects WHERE business_name='Observed Builder'"),undefined);
  assert.ok(copper.optimizationPlan.recurringSources.some((s:any)=>s.host==='directory.example'&&s.count===3));
  const report=await call('/reports',{prospectId:copper.id,auditId:copper.auditId,campaignId:copper.visibility.campaignId,format:'executive'});
  assert.equal(report.status,201);const snapshot=(await call('/reports/'+report.id)).snapshot;
  assert.equal(snapshot.optimizationPlan.improvements,1);const html=reportHtml(snapshot);assert.match(html,/Prioritized recommendations/);assert.match(html,/did not identify changes with enough supporting evidence/);assert.doesNotMatch(html,/Commercial assessment|Proposed headings|Proposed work|Why it matters/);
  // Content/model changes invalidate cache. Failed analysis retains its reservation, never becomes a zero visibility result.
  const aq=analysisQuote(copper.id,copper.auditId);db.prepare("UPDATE intelligence_providers SET model=model||'-changed'").run();assert.notEqual(analysisQuote(copper.id,copper.auditId).cache,aq.cache);
  const fresh=analysisQuote(copper.id,copper.auditId);
  await assert.rejects(executeAnalysis(copper.id,copper.auditId,{approved:true,token:aq.token}),/expired/);
  await assert.rejects(executeAnalysis(copper.id,copper.auditId,{approved:true,token:fresh.token},()=>{},async()=>{throw Error('fixture timeout');}),/timeout/);
  assert.equal(one("SELECT s.status,u.reserved FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN provider_usage u ON u.run_id=r.id WHERE r.channel='Analysis' ORDER BY r.id DESC LIMIT 1")!.status,'failed');
  assert.equal(visibilityFor(copper.id,copper.visibility.campaignId).count,3);
});
