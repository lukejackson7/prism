import test from 'node:test';
import assert from 'node:assert/strict';
import {concurrentEach,limiter} from './concurrency.js';
import {groundAnalysis} from './optimization.js';
import {currentVerification} from './verification.js';
import {serviceRelevance} from './scope.js';
import {compactText,promptPages} from './researchEvidence.js';
import {crawlFailure} from './crawlFailures.js';
import {fixture} from '../../scripts/research-fixture.js';
import {classifyAnswer,observedCompetitors,one,write} from './intelligenceStore.js';
import {db} from './db.js';
import {recordDiagnostic,sanitizeDiagnostic} from './runtimeDiagnostics.js';
import {diagnosticBundle} from './diagnosticExport.js';

test('arbitrary industries use grounded semantic relationships and preserve supplier and unsupported exclusions',()=>{
 const url='https://trees.example/',text='Canopy Arborists. We offer crown thinning and tree removal. Serving Greater Madison, Wisconsin.';
 const claim=(value:string)=>({value,url,excerpt:text,confidence:'high'});
 const source={identity:claim('Canopy Arborists'),services:[claim('crown thinning')],areas:[claim('Greater Madison, Wisconsin')],industryMatches:[{industry:'arboriculture',relation:'provider',service:claim('crown thinning'),rationale:'Pruning a tree canopy is an arborist service.'}],assessments:[],conflicts:[]};
 const check=(input:any)=>currentVerification({pages:[{url,text}],analysisSource:input,analysis:groundAnalysis(input,[{url,text}])},{website:url},'arboriculture','Madison WI');
 assert.equal(check(source).commercialEligible,true);
 assert.equal(check({...source,industryMatches:[]}).commercialEligible,false,'Unknown synonyms stay unresolved without supported semantic evidence');
 assert.equal(check({...source,industryMatches:[{...source.industryMatches[0],relation:'supplier'}]}).commercialEligible,false);
 assert.equal(check({...source,industryMatches:[{...source.industryMatches[0],service:{...claim('invented offering'),excerpt:'invented passage'}}]}).commercialEligible,false);
 assert.equal(serviceRelevance('commercial carpet cleaning','carpet cleaning'),'specialized');
 assert.equal(serviceRelevance('carpet cleaning supplies','carpet cleaning'),'adjacent');
 assert.equal(serviceRelevance('pool care training','pool care'),'adjacent');
 assert.equal(serviceRelevance('accounting services','accounting'),'primary');
 assert.equal(serviceRelevance('residential carpet cleaning','commercial carpet cleaning'),'unresolved');
 assert.equal(serviceRelevance('roof replacement','roof repair'),'unresolved');
 assert.equal(serviceRelevance('roof repair','roofing contractor'),'specialized');
 assert.equal(serviceRelevance('pool construction','pool construction'),'primary');
});

test('recommendation tables retain their introductory context across sentences and distinguish source lists',()=>{
 const answer='These providers are a useful shortlist to compare.\n\n| Provider | Why include it |\n|---|---|\n| [First Provider](https://first.example/) | It offers cleaning. Its site describes the process. |\n| **Second Provider** | Local service. Confirm your address. |';
 assert.equal(classifyAnswer(answer,['Second Provider']).recommended,1);
 assert.equal(classifyAnswer(answer,['First Provider']).recommended,1);
 assert.equal(observedCompetitors(answer,['https://first.example/']).length,2);
 assert.equal(classifyAnswer('These are not recommendations.\n| Provider | Notes |\n| Second Provider | A possible listing. |',['Second Provider']).recommended,0);
 assert.equal(classifyAnswer('Sources:\n| Provider | Reference |\n| Second Provider | directory |',['Second Provider']).recommended,0);
});

test('bounded workers drain in-flight work after a fatal failure and never admit the rest',async()=>{
 let active=0,peak=0,finished=0;
 const slot=limiter(3);
 await Promise.all(Array.from({length:12},()=>slot(async()=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,5));active--;finished++;})));
 assert.equal(peak,3);assert.equal(finished,12);
 const admitted:number[]=[];let drained=false;
 await assert.rejects(concurrentEach([0,1,2,3],2,async n=>{admitted.push(n);if(n===0){await new Promise(r=>setTimeout(r,1));throw Error('stop');}await new Promise(r=>setTimeout(r,10));drained=true;}),/stop/);
 assert.deepEqual(admitted,[0,1]);assert.equal(drained,true);
});

test('prompt compaction reduces repeated navigation while original evidence and source attribution survive',()=>{
 const repeated='Home About Our Services Service Areas Contact Our Team Request Estimate';
 const text=repeated+' '+repeated+' We provide stained glass restoration in Madison.';
 const pages=[{url:'https://glass.example/',text,links:[]},{url:'https://glass.example/owner-login',text:'Private owner sign in',links:[]}];
 const original=structuredClone(pages),projected=promptPages(pages);
 assert.deepEqual(pages,original);assert.equal(projected.length,1);assert.ok(projected[0].text.length<text.length);assert.match(projected[0].text,/stained glass restoration/);
 assert.equal(compactText('Unique source passage.'),'Unique source passage.');
 assert.deepEqual(crawlFailure(Error('getaddrinfo EAI_AGAIN secret.example')), {code:'crawl_dns',action:'Check the hostname and DNS availability, then retry this business.'});
 assert.deepEqual(sanitizeDiagnostic({code:'crawl_dns',url:'https://secret.example/'}),{code:'crawl_dns'});
});

test('completed business evidence is available during concurrent analysis; individual offline recovery preserves paid results and recalculates plans',async()=>{
 const f=await fixture();const mocked=globalThis.fetch;
 let release!:()=>void,started!:()=>void;
 const blocked=new Promise<void>(resolve=>release=resolve),third=new Promise<void>(resolve=>started=resolve);
 let analyses=0,active=0,peak=0;
 globalThis.fetch=async(url:any,init?:RequestInit)=>{
   const body=JSON.parse(String(init?.body));active++;peak=Math.max(peak,active);
   try{if(!body.tools&&++analyses===3){started();await blocked;}else await new Promise(r=>setTimeout(r,10));return await mocked(url,init);}finally{active--;}
 };
 try{
   const op=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:20,approved:true});
   await third;
   const partial=await f.call('/research/'+op.id);
   assert.ok(partial.results.some((r:any)=>r.analysis&&r.optimizationPlan.opportunities.length));
   assert.ok(['analyzing','verifying'].includes(partial.phase));
   release();const complete=await f.wait(op.id);assert.equal(complete.phase,'complete');assert.equal(peak,2);
   const primary=complete.results[0];
   const responses=JSON.stringify(db.prepare('SELECT * FROM provider_responses ORDER BY id').all()),usage=JSON.stringify(db.prepare('SELECT * FROM provider_usage ORDER BY run_id').all()),calls=JSON.stringify(f.calls);
   const raw=JSON.parse(one('SELECT findings FROM audits WHERE id=?',primary.auditId)!.findings);delete raw.analysis;
   write('UPDATE audits SET findings=? WHERE id=?',JSON.stringify(raw),primary.auditId);
   const recovered=await f.call('/research/'+op.id+'/businesses/'+primary.id+'/recover',{});
   assert.equal(recovered.results.find((r:any)=>r.id===primary.id).confirmed,true);
   assert.ok(recovered.results.find((r:any)=>r.id===primary.id).analysis);
   const plan=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.plan.'+op.id+'.'+primary.id)!.value);
   assert.deepEqual(plan,recovered.results.find((r:any)=>r.id===primary.id).optimizationPlan);
   for(let n=0;n<100;n++)recordDiagnostic(op.id,'calculation_finished',{stage:'snapshot_generation',durationMs:2});
   const bundle=diagnosticBundle(op.id);
   assert.ok(bundle.calculationTotals.find((t:any)=>t.stage==='snapshot_generation')!.count>=100);
   assert.ok(bundle.events.filter(e=>e.event==='calculation_finished').length<100);
   assert.equal(bundle.totals.businessesMeasured,10);assert.equal(bundle.totals.searchesCompleted,10);
   assert.equal(JSON.stringify(f.calls),calls);assert.equal(JSON.stringify(db.prepare('SELECT * FROM provider_responses ORDER BY id').all()),responses);assert.equal(JSON.stringify(db.prepare('SELECT * FROM provider_usage ORDER BY run_id').all()),usage);
   const crawlsBefore=f.calls.crawls;
   await f.call('/research/'+op.id+'/businesses/'+primary.id+'/retry-website',{});
   const retried=await f.wait(op.id);
   assert.equal(f.calls.crawls,crawlsBefore+1);assert.equal(f.calls.analysis,analyses);assert.equal(f.calls.visibility,10);
   assert.equal(retried.results.find((r:any)=>r.id===primary.id).auditId,primary.auditId,'Successful original evidence stays on its saved audit');
   assert.equal(JSON.stringify(db.prepare('SELECT * FROM provider_responses ORDER BY id').all()),responses);assert.equal(JSON.stringify(db.prepare('SELECT * FROM provider_usage ORDER BY run_id').all()),usage);
   assert.equal(sanitizeDiagnostic({stage:'targeted service, contact and about verification'}).stage,'targeted service, contact and about verification');
 }finally{release();f.close();}
});
