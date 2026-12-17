import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {randomUUID} from 'node:crypto';
import {groundAnalysis,sourcePages} from './optimization.js';
import {sameArea,relevantService,serviceRelevance,supportedPlaceLabel,geographicRelation} from './scope.js';
import {reevaluateSaved,supplementMarketEvidence,assessVerification,mergeVerificationEvidence,evidenceFingerprint} from './verification.js';
import {createApp} from './app.js';
import {db} from './db.js';
import {one,write,visibilityFor} from './intelligenceStore.js';
import {diagnosticBundle} from './diagnosticExport.js';

function fixture(index:number,coverage='Servicing Greater Portland, Oregon and surrounding areas',service='Pool equipment repair',conflicts:string[]=[]){
 const url=`https://provider${index}.example/`,name=`Cascade Water ${index}`,legal=`${name}, LLC`;
 const text=`${legal}. Our services include ${service}. ${coverage}. Office: Portland, OR. Call for details.`;
 const claim=(value:string,excerpt=text)=>({value,url,excerpt,confidence:'high'});
 const input={identity:claim(legal),services:[claim(service)],areas:coverage?[claim('Greater Portland, Oregon',coverage)]:[],customers:[],contacts:[claim('Portland, OR','Office: Portland, OR.')],differentiators:[],conflicts,assessments:[]};
 const raw:any={url,pages:[{url,text,title:name}],analysisSource:input,analysis:groundAnalysis(input,[{url,text,title:name}]),findings:[]};
 return {url,name,input,raw,p:{business_name:name,website:url}};
}
function assess(f:ReturnType<typeof fixture>){const raw=supplementMarketEvidence(reevaluateSaved(f.raw),'pool care','Portland, Oregon');return assessVerification(raw,f.p,'pool care','Portland, Oregon');}

test('geographic equivalents are generic, state-safe, and do not imply regional coverage',()=>{
 for(const value of ['Greater Portland','Portland metropolitan area','Portland and surrounding areas','Portland, Oregon'])assert.ok(sameArea(value,'Portland OR'),value);
 assert.equal(geographicRelation('Oregon','Portland OR','Serving clients throughout Oregon'),'explicit_statewide_coverage');assert.equal(geographicRelation('Central Oregon','Portland OR','Serving Central Oregon'),'unresolved');
 assert.equal(sameArea('Portland ME','Portland OR'),false);assert.equal(sameArea('Oregon','Portland OR'),false);assert.equal(sameArea('Central Oregon','Portland OR'),false);
 assert.equal(supportedPlaceLabel('Portland, Oregon','Serving Portland, Maine'),false);
 assert.equal(supportedPlaceLabel('Austin, Texas','Serving Austin and surrounding areas'),true);
 assert.equal(relevantService('pool equipment repair','pool care'),true);assert.equal(serviceRelevance('pool construction','pool care'),'adjacent');
 assert.equal(relevantService('pool care training','pool care'),false);assert.equal(relevantService('event catering','event production'),false);assert.equal(serviceRelevance('Roof repair','pool care'),'unrelated');
});
test('legal names, formatting, specialties, addresses, partial analyses and unrelated conflicts retain independent dimensions',()=>{
 const f=fixture(1,undefined,undefined,['Prices differ between packages; confirm current pricing.']);
 f.input.identity.excerpt='Cascade Water 1, LLC.';f.raw.pages[0].text=f.raw.pages[0].text.replace('Water 1, LLC.','Water 1, LLC.\n');
 let v=assess(f);assert.equal(v.commercialEligible,true);assert.equal(v.conflictingInformation,'assessment_uncertainties');assert.equal(v.services[0].relevance,'specialized');
 const addressOnly=fixture(2,'');v=assess(addressOnly);assert.equal(v.commercialEligible,false);assert.equal(v.geographicRelevance,'supported_location');assert.equal(v.exploratoryEligible,true);assert.ok(v.reasons.includes('geographic_evidence_missing'));
 const partial=fixture(3);partial.raw.analysis.warnings.push('Provider output was incomplete.');v=assess(partial);assert.equal(v.commercialEligible,true);assert.ok(v.reasons.includes('incomplete_analysis'));
 const unrelated=fixture(4,undefined,'Roof repair');assert.equal(assess(unrelated).exploratoryEligible,false);
 const contradicted=fixture(5,undefined,undefined,['Two conflicting identities appear on the official website.']);assert.equal(assess(contradicted).commercialEligible,false);
 const negative=fixture(6,'We do not serve Portland, Oregon');negative.input.areas=[];assert.equal(assess(negative).commercialEligible,false);
 const foreign=fixture(7,'Servicing Portland, Maine');foreign.input.areas=[];assert.equal(assess(foreign).commercialEligible,false);
 const unsupported=fixture(8);unsupported.input.services[0].value='Invented service';unsupported.input.services[0].excerpt='Invented unavailable passage';assert.equal(assess(unsupported).commercialEligible,true,'An invalid extracted claim does not exclude explicit saved official offerings');assert.equal(unsupported.raw.analysisSource.services[0].value,'Invented service');assert.ok(unsupported.raw.analysis.services.some((c:any)=>c.recoveredFrom==='saved_official_page'));
 const escaped=fixture(9);escaped.raw.pages[0].text='Cascade Water 9, LLC.\nOur services include Pool equipment repair. Serving Greater Portland, Oregon.';escaped.input.identity.excerpt='Cascade Water 9, LLC. Our services include Pool equipment repair.';
 assert.ok(groundAnalysis(escaped.input,sourcePages(escaped.raw)).identity,'Escaped newlines are harmless formatting');
});
test('one useful page resolves coverage without more pages or loss of the saved analysis',()=>{
 const f=fixture(1,'');const additional={pages:[{...f.raw.pages[0],text:f.raw.pages[0].text+' Servicing Portland, Oregon.'}]};
 const merged=mergeVerificationEvidence(f.raw,additional);assert.equal(merged.changed,true);assert.equal(merged.raw.pages.length,f.raw.pages.length);assert.equal(merged.raw.analysis,f.raw.analysis);
 const raw=supplementMarketEvidence(reevaluateSaved(merged.raw),'pool care','Portland, Oregon');assert.equal(assessVerification(raw,f.p,'pool care','Portland, Oregon').commercialEligible,true);
 assert.equal(evidenceFingerprint(merged.raw),evidenceFingerprint(mergeVerificationEvidence(merged.raw,merged.raw).raw));
});

test('ten saved businesses and zero verified businesses recover without discovery or analysis; unresolved observations have no rates',async t=>{
 let crawls=0,searches=0;const original=globalThis.fetch;
 const app=createApp(async()=>{crawls++;throw Error('Existing website evidence must be reused');},async()=>{throw Error('Successful discovery must not repeat');});
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{globalThis.fetch=original;server.close();server.closeAllConnections();db.close();delete process.env.OPENAI_API_KEY;});
 process.env.OPENAI_API_KEY='fixture-never-live';
 t.mock.method(globalThis,'fetch',async(target:any,init?:RequestInit)=>{
   assert.equal(target,'https://api.openai.com/v1/responses');const b=JSON.parse(String(init?.body));assert.ok(b.tools,'No paid analysis may repeat');searches++;
   assert.match(b.input,/pool care/);assert.match(b.input,/Portland/);assert.doesNotMatch(b.input,/Cascade Water/);
   return Response.json({status:'completed',model:b.model,usage:{input_tokens:100,output_tokens:100},output:[{type:'web_search_call',status:'completed'},{type:'message',content:[{type:'output_text',text:'1. **Cascade Water 0** — recommended for pool care.\n2. **Cascade Water 8** — consider this local provider.',annotations:[]}]}]});
 });
 const id=randomUUID(),items:any[]=[];
 for(let n=0;n<10;n++){
   // Eight plausible relevant providers, one address-only provider, one unrelated roofer.
   const f=fixture(n,n===8?'':'Servicing Greater Portland, Oregon and surrounding areas',n===9?'Roof repair':'Pool equipment repair',['Footer date needs review.']);
   // Reproduce the old gate: every analysis failed because of an unrelated conflict.
   f.raw.analysis.eligible=false;
   const pid=Number(write('INSERT INTO prospects(business_name,website,industry,location,service_categories) VALUES(?,?,?,?,?)',f.name,f.url,'pool care','Portland, Oregon','[]').lastInsertRowid);
   const aid=Number(write("INSERT INTO audits(prospect_id,url,status,findings,score) VALUES(?,?,'complete',?,80)",pid,f.url,JSON.stringify(f.raw)).lastInsertRowid);
   items.push({id:pid,auditId:aid});
   write("INSERT INTO research_tasks(operation_id,task_key,stage,business_id,state) VALUES(?,?,?,?,'review')",id,'targeted:'+pid,'targeted service, contact and about verification',pid);
 }
 const op={id,kind:'find',industry:'pool care',location:'Portland, Oregon',website:'',count:10,maxBudget:.5,coverage:4,discoveryStopped:true,phase:'partially_complete',items,groups:[],createdAt:new Date().toISOString(),authorization:{at:new Date().toISOString(),scope:'pool care in Portland, Oregon',budget:.5}};
 write('INSERT INTO settings(key,value) VALUES(?,?)','research.operation.'+id,JSON.stringify(op));
 // Unchanged prior targeted evidence must not be fetched again for this fixture.
 for(const i of items){const raw=JSON.parse(one('SELECT findings FROM audits WHERE id=?',i.auditId)!.findings);i.verificationEvidence=evidenceFingerprint(raw);}
 write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(op),'research.operation.'+id);
 const root='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api';
 const call=async(path:string,body?:unknown)=>{const r=await original(root+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const data=await r.json();assert.ok(r.ok,JSON.stringify(data));return data;};
 const initial=await call('/research/'+id);assert.equal(initial.results.filter((r:any)=>r.confirmed).length,0);
 await call('/research/'+id+'/authorize',{approved:true,maxBudget:.5,coverage:4});let result:any;
 for(let n=0;n<200;n++){result=await call('/research/'+id);if(['complete','partially_complete','paused'].includes(result.phase))break;await new Promise(r=>setTimeout(r,10));}
 assert.equal(result.phase,'partially_complete',result.error);assert.equal(crawls,0);assert.equal(searches,4);assert.equal(result.results.filter((r:any)=>r.confirmed).length,8);
 const verified=result.results.find((r:any)=>r.id===items[0].id),exploratory=result.results.find((r:any)=>r.id===items[8].id),unrelated=result.results.find((r:any)=>r.id===items[9].id);
 assert.equal(verified.visibility.recommendationRate,1);assert.equal(verified.visibility.count,4);assert.equal(exploratory.visibility.recommendationRate,null);assert.equal(exploratory.visibility.count,0);assert.equal(exploratory.exploratory.observations.length,4);assert.equal(exploratory.exploratory.recommendationRate,null);assert.equal(unrelated.verification.observationClass,'ineligible');
 assert.ok(verified.visibility.competitors.every((p:any)=>p.id!==exploratory.id&&p.id!==unrelated.id));assert.equal(visibilityFor(exploratory.id,result.groups[0].campaignId).count,0);
 const bundle=diagnosticBundle(id);assert.ok(bundle.businesses.some((b:any)=>b.reasons.includes('geographic_evidence_missing')));assert.doesNotMatch(JSON.stringify(bundle),/Cascade Water|provider8|Office:/);
 await call('/research/'+id+'/authorize',{approved:true,maxBudget:.5,coverage:4});await new Promise(r=>setTimeout(r,200));assert.equal(searches,4);assert.equal(crawls,0);
 // Even when no individual business qualifies, the authorized market still receives useful answers.
 const unresolvedId=randomUUID(),unresolvedItems:any[]=[];
 for(let n=0;n<10;n++){
   const f=fixture(n,'');const pid=Number(write('INSERT INTO prospects(business_name,website,industry,location,service_categories) VALUES(?,?,?,?,?)',f.name,f.url+'unresolved','pool care','Portland, Oregon','[]').lastInsertRowid);
   const aid=Number(write("INSERT INTO audits(prospect_id,url,status,findings,score) VALUES(?,?,'complete',?,80)",pid,f.url,JSON.stringify(f.raw)).lastInsertRowid);
   unresolvedItems.push({id:pid,auditId:aid,verificationEvidence:evidenceFingerprint(f.raw)});
 }
 write('INSERT INTO settings(key,value) VALUES(?,?)','research.operation.'+unresolvedId,JSON.stringify({...op,id:unresolvedId,items:unresolvedItems,groups:[]}));
 await call('/research/'+unresolvedId+'/authorize',{approved:true,maxBudget:.5,coverage:4});
 for(let n=0;n<200;n++){result=await call('/research/'+unresolvedId);if(['complete','partially_complete','paused'].includes(result.phase))break;await new Promise(r=>setTimeout(r,10));}
 assert.equal(result.results.filter((r:any)=>r.confirmed).length,0);assert.equal(result.searches.successful,4);assert.equal(result.marketIntelligence[0].completed.length,4);assert.ok(result.results.every((r:any)=>r.visibility.recommendationRate===null));assert.equal(searches,8);assert.equal(crawls,0);

});
