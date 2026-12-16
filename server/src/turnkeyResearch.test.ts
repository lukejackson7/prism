import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,evidence} from '../../scripts/research-fixture.js';
import {inspectPage} from './crawlEvidence.js';
import {currentVerification} from './verification.js';
import {groundAnalysis,materialConflicts,sourcePages} from './optimization.js';
import {serviceRelevance} from './scope.js';
import {offeringMatches,customerQuestions} from './customerQuestions.js';
import {recommendationIntent} from '../../src/questionIntent.js';
import {classifyAnswer} from './answerClassification.js';
import {one,rows,write} from './intelligenceStore.js';
import {withResearchDiagnostics} from './runtimeDiagnostics.js';
import {researchBudgetAvailability,reserveResearchRequest} from './researchBudget.js';
import {db} from './db.js';

test('literal equivalent offerings, negation, metadata recovery and real uncertainty retain verification gates',()=>{
 for(const label of ['Pool maintenance','weekly pool cleaning','recurring pool service','swimming pool service']){
  assert.ok(['primary','specialized'].includes(serviceRelevance(label,'pool maintenance')),label);
  assert.ok(offeringMatches(label,'pool maintenance',[{value:'Weekly pool cleaning'}]));
 }
 for(const label of ['Pool supplies','Pool construction','Pool equipment repair'])assert.ok(!['primary','specialized'].includes(serviceRelevance(label,'pool maintenance')),label);
 assert.deepEqual(materialConflicts(['No conflicting business identity is evident in the supplied pages.']),[]);
 assert.equal(materialConflicts(['A different business identity appears on the official website.']).length,1);
 const url='https://tactical.example/';
 const page={url,title:'Pool Cleaning | Tactical Pools',companyName:'Tactical Pools LLC',text:'TACTICAL POOLS. Weekly full service. Weekly pool service. Serving Austin, TX.',headings:[{level:1,text:'Weekly pool service'}]};
 const claim=(value:string,excerpt=page.text)=>({value,url,excerpt,confidence:'high'});
 const source={identity:null,services:[claim('Weekly full service')],areas:[claim('Austin, TX')],customers:[],contacts:[],differentiators:[],conflicts:[],assessments:[]};
 const raw:any={url,pages:[page,{...page,url:url+'plans'}],analysisSource:source};raw.analysis=groundAnalysis(source,sourcePages(raw));
 const v=currentVerification(raw,{website:url},'pool maintenance','Austin, Texas');assert.equal(v.commercialEligible,true);assert.equal(raw.analysis.identity.value,'Tactical Pools LLC');
 const missing:any=structuredClone(raw);missing.pages=missing.pages.map((p:any)=>({...p,text:'TACTICAL POOLS. Weekly pool service. Office in Austin, TX.'}));missing.analysisSource.areas=[];
 assert.equal(currentVerification(missing,{website:url},'pool maintenance','Austin, Texas').commercialEligible,false);
 for(const industry of ['chamber music coaching','industrial automation consulting','bicycle repair']){
  const qs=customerQuestions(industry,'Austin');assert.equal(qs.length,10);
  assert.equal(qs.filter(q=>recommendationIntent(q.query).recommendationEligible).length,6);
 }
 for(const heading of ['Providers to compare','Providers to check','Options to contact']){
  const r=classifyAnswer(`These are options to contact, not endorsements.\n\n### ${heading}\n- **Acme Water** — weekly service.`,['Acme Water']);
  assert.equal(r.classification,'shortlist_inclusion');assert.equal(r.reviewRequired,false);
 }
 assert.equal(classifyAnswer('### Published examples\n- **Acme Water** — service prices.', ['Acme Water']).classification,'neutral_mention');
 assert.equal(classifyAnswer('I recommend Acme Water.', ['Acme Water']).classification,'direct_recommendation');
});

test('autonomous batches replace unsuitable prospects, support unrelated semantic industries, reuse paid results and protect measurement reservations',async()=>{
 let industry='chamber music coaching',service='String quartet instruction',supplier=true;
 const makeEvidence=(url:string)=>{
  const original=evidence(url),name=original.name;
  const offered=supplier&&/round1-/.test(url)?'Musical instrument supplies':service;
  const text=`${name}. We provide ${offered}. Serving Austin, Texas.`;
  const c=(value:string)=>({value,url,excerpt:text,confidence:'high' as const});
  const analysis={...original.analysis,identity:c(name),services:[c(offered)],areas:[c('Austin, Texas')],contacts:[],
    industryMatches:[{industry,relation:offered===service?'provider':'supplier',service:c(offered),rationale:'Explicit attributed service passage.'}]};
  const page=inspectPage(url,{status:200,headers:{},body:''},`<title>${name}</title><h1>${name}</h1><p>${text}</p>`,false);
  return {name,page,analysis};
 };
 const f=await fixture({uniqueBatches:true,evidenceFor:makeEvidence});try{
  f.failDiscoveryProcessing();
  const first=await f.call('/research',{kind:'find',industry,location:'Austin, Texas',count:10,maxBudget:2,approved:true});
  const result=await f.wait(first.id);
  assert.equal(result.counts.verified,10);assert.equal(result.counts.discovered,20);assert.equal(result.counts.measured,10);
  assert.equal(result.phase,'complete');assert.equal(result.completion.state,'succeeded');assert.equal(result.completion.requiresIntervention,false);
  assert.equal(result.completion.summary.excluded.length,10);
  assert.ok(result.events.some((e:any)=>/Recovering saved processing work once/.test(e.message)));
  assert.equal(f.calls.discovery.length,2);assert.equal(f.calls.visibility,10);
  assert.ok(result.results.filter((b:any)=>!b.confirmed).every((b:any)=>!b.verification.commercialEligible));
  assert.ok(f.calls.discovery[1].excludeWebsites.length===10);
  const ledger=JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id')),paid=f.calls.analysis+f.calls.visibility+f.calls.discovery.length;
  await f.call('/research/'+result.id+'/authorize',{approved:true,maxBudget:2});await f.wait(result.id);
  assert.equal(f.calls.analysis+f.calls.visibility+f.calls.discovery.length,paid);assert.equal(JSON.stringify(rows('SELECT * FROM provider_usage ORDER BY run_id')),ledger);
  for(const pair of [['industrial automation consulting','PLC commissioning'],['bicycle repair','Cycle drivetrain servicing']]){
   [industry,service]=pair;supplier=false;
   const start=await f.call('/research',{kind:'find',industry,location:'Austin, Texas',count:10,maxBudget:2,approved:true});
   const op=await f.wait(start.id);assert.equal(op.counts.verified,10,industry);assert.equal(op.counts.measured,10,industry);assert.ok(op.committed<=2);
  }
  // Admission and atomic dispatch both honor the protected search allocation.
  const saved=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.'+result.id)!.value);
  saved.measurementReserve=.4;saved.maxBudget=result.committed+.41;saved.phase='analyzing';
  write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(saved),'research.operation.'+result.id);
  assert.equal(withResearchDiagnostics(result.id,()=>researchBudgetAvailability(.02)).allowed,false);
  const run=Number(write("INSERT INTO market_runs(market_id,version_id,channel,provider,requested_model,requested_at,configuration) SELECT market_id,version_id,'Analysis',provider,requested_model,requested_at,'holdback-test' FROM market_runs WHERE id=(SELECT max(id) FROM market_runs)").lastInsertRowid);
  assert.throws(()=>withResearchDiagnostics(result.id,()=>db.transaction(()=>reserveResearchRequest(run,.02)).immediate()),/Research budget exhausted/);
  assert.equal(one('SELECT run_id FROM research_request_budgets WHERE run_id=?',run),undefined);
 }finally{f.close();}
});
