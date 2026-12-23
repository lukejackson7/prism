import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {classifyAnswer} from './answerClassification.js';
import {businessNameKey} from './businessIdentity.js';
import {inlineReferences,referencePages,canonicalPageKey} from './retrievalEvidence.js';
import {evidenceAdmission} from './evidenceAdmission.js';
import {validatedAssessment} from './assessmentAccuracy.js';
import {reportHtml} from './commercialReport.js';
import {reportPriorities,clientReportHtml} from './clientReports.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {optimizationPlan} from './optimization.js';
const fixture=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/integrity-replay.json.gz')).toString());

test('historical projections reject false city, catalog, license and geographic claims at every artifact boundary',()=>{
 const immutable=JSON.stringify(fixture);
 for(const id of [650,671]){
  const b=fixture.businesses.find((b:any)=>b.auditId===id);
  const opportunities=b.raw.analysis.assessments.filter((o:any)=>o.status==='Improvement opportunity').map((o:any)=>({...o,urls:o.evidence.map((e:any)=>e.url)}));
  const a=b.assessment??{business:b.business_name,website:b.website,industry:b.industry,samples:[],findings:[],limitations:[],delivered:[],competitors:[],date:'2026-12-23',auditDate:'2026-12-22',pages:15,technical:100,visibility:null,count:0,summary:'',plan:'',title:'Saved audit reconstruction',optimizationPlan:{opportunities,businessOpportunities:opportunities,prospectAssessment:{decision:'Ready to pitch'},initialProject:{}}};
  const corrected=validatedAssessment(a);
  assert.equal(corrected.optimizationPlan!.prospectAssessment!.decision,'Research further');
  const work=JSON.stringify(corrected.optimizationPlan!.businessOpportunities);
  assert.doesNotMatch(work,/only 20 cities|catalog.*empty|license label varies|different locality set/i);
  const p=generateImplementationPrompt({assessment:a,analysis:b.raw.analysis,reportId:0,revision:1,auditId:id});
  for(const text of [p.markdown,p.testingMarkdown,reportHtml(a),clientReportHtml(a),JSON.stringify(reportPriorities(a))])assert.doesNotMatch(text,/only 20 cities|catalog entries are empty|license label varies|different locality set/i);
  const plan=optimizationPlan(b.raw,{observations:[]});
  assert.equal(plan.prospectAssessment.decision,'Research further');
 }
 assert.equal(JSON.stringify(fixture),immutable);
});
test('original ATX nodes contain the allegedly missing cities and offers',()=>{
 const b=fixture.businesses.find((b:any)=>b.auditId===671);const nodes:any[]=[];
 const walk=(v:any)=>{if(v&&typeof v==='object'){nodes.push(v);Object.values(v).forEach(walk);}};
 b.raw.pages.forEach((p:any)=>walk(p.structuredData));
 assert.ok(nodes.some(n=>n.areaServed?.length===23));
 assert.ok(nodes.filter(n=>n['@type']==='Service'&&n.name).length>=10);
});
test('trademarks normalize before compatibility expansion across unknown businesses',()=>{
 for(const name of ['Strategic Air Services','Example Plumbing','Orion Veterinary'])for(const suffix of ['™','®','©']){
  assert.equal(businessNameKey(name+suffix),businessNameKey(name));
  assert.equal(classifyAnswer('I recommend '+name+'.',[name+suffix]).recommended,1);
 }
});
test('canonical pages retain every original reference and meaningful query parameter',()=>{
 for(const [id,occurrences,pages] of [[685,12,6],[689,10,5]]){
  const r=fixture.responses.find((r:any)=>r.id===id),refs=inlineReferences(r.answer);
  assert.equal(refs.length,occurrences);const grouped=referencePages(refs);assert.equal(grouped.length,pages);
  assert.equal(grouped.flatMap(p=>p.references).length,occurrences);
  assert.ok(grouped.flatMap(p=>p.references).some(r=>r.url.includes('utm_source=')));
 }
 assert.notEqual(canonicalPageKey('https://example.com/?service=repair'),canonicalPageKey('https://example.com/?service=installation'));
});

// Independent reconstruction, NOT the unavailable attached review. Labels were
// adjudicated from full saved text: S = current comparison/contact candidate,
// N = neutral ranking mention, A = no attributable identity.
const targets=[
 {name:"Stan's Heating, Air, Plumbing & Electrical",host:'stansac.com',labels:'SSAAASAS AASS'.replace(/ /g,'')},
 {name:'Air Conditioning Specialists',host:'aircondspecialists.com',labels:'AASASASAAAAA'},
 {name:'Blue Air Heating and Air Conditioning',host:'blueair-ac.com',labels:'SSAAAAAAAAAA'},
 {name:'Precision Heating & Air',host:'precisionheatac.com',labels:'ANAAAAASAAAN'},
 {name:'Service Wizard',host:'servicewizardac.com',labels:'ASAAASASAASS'},
 ...fixture.businesses.map((b:any)=>({name:b.business_name,host:new URL(b.website).hostname.replace(/^www\./,''),labels:b.business_name==='Alamo Austin Air'?'ASAAASASAAAA':'AAAAAAAAAAAA'})),
];
test('120 independently reconstructed business-answer observations preserve semantic labels',()=>{
 assert.equal(targets.length,10);let count=0;
 for(const target of targets){assert.equal(target.labels.length,12,target.name);for(const [i,r] of fixture.responses.entries()){
  const result=classifyAnswer(r.answer,[target.name],target.host,targets.filter(t=>t!==target).map(t=>t.name),r.query);
  const expected={S:'shortlist_inclusion',N:'neutral_mention',A:'absent'}[target.labels[i] as 'S'|'N'|'A'];
  assert.equal(result.classification,expected,`${r.id}: ${target.name}`);
  assert.equal(result.reviewRequired,false,`${r.id}: ${target.name}`);count++;
 }}assert.equal(count,120);
});
test('short aliases require local official linkage and cannot merge distinct businesses',()=>{
 assert.equal(classifyAnswer("Who to contact:\n- Broad services: Orion lists repairs.\nSource: https://orion.example/",['Orion Heating and Cooling'],'orion.example',[],'Who should I contact?').recommended,1);
 assert.equal(classifyAnswer('Orion offers repairs.',['Orion Heating and Cooling'],'orion.example').mentioned,0);
 assert.equal(classifyAnswer('Compare:\n- ATX Heating & Air Conditioning',['ATX Clima LLC'],'atxclima.com',[],'Who should I contact?').mentioned,0);
 assert.equal(classifyAnswer('Consider Austin Air Services',['Austin Air Conditioning'],'', ['Austin Air Services']).mentioned,0);
 assert.equal(classifyAnswer('| Austin Roofing | https://other-roofing.example/ |',['Austin Roofing and Construction'],'austinroofingandconstruction.com',[],'Who should I contact?').mentioned,0);
});

test('Fox source-only reference and Precision nonqualifying experience mention stay out of the shortlist',()=>{
 const fox=fixture.responses.find((r:any)=>r.id===683);
 const result=classifyAnswer(fox.answer,['Fox Service Company'],'foxservice.com',[],fox.query);
 assert.equal(result.mentioned,0);assert.equal(result.recommended,0);
 const precision=fixture.responses.find((r:any)=>r.id===692);
 const p=classifyAnswer(precision.answer,['Precision Heating & Air'],'precisionheatac.com',[],precision.query);
 assert.equal(p.classification,'neutral_mention');assert.equal(p.reviewRequired,false);
});

test('original ATX area nodes contradict the undercount even when the proposed problem is paraphrased',()=>{
 const raw=fixture.businesses.find((b:any)=>b.auditId===671).raw;
 let found:any;
 function walk(value:any,path:(string|number)[],page:any){
  if(!value||typeof value!=='object')return;
  if(Array.isArray(value.areaServed)&&value.areaServed.length===23)found={page,path:[...path,'areaServed']};
  for(const [key,child] of Object.entries(value))walk(child,[...path,Array.isArray(value)?Number(key):key],page);
 }
 for(const page of raw.pages)walk(page.structuredData,['structuredData'],page);
 assert.ok(found);
 for(const problem of ['Geographic parity needs attention','Improve coverage fidelity','Area list contains twenty entries']){
  const result=evidenceAdmission({key:'structured-data',problem,claim:{kind:'count',url:found.page.url,path:found.path,observed:20,expected:23}},{pages:raw.pages});
  assert.match(result,/does not match original/);
 }
});
