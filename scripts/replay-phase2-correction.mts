// Offline replay: immutable saved inputs, isolated derived state, no paid calls.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
process.env.DATABASE_PATH=':memory:';process.env.NODE_ENV='test';
let requests=0;globalThis.fetch=async()=>{requests++;throw Error('Offline replay forbids requests');};
const {replayPhase2}=await import('../server/src/phase2Replay.js');
const {optimizationPlan}=await import('../server/src/optimization.js');
const {reportHtml,renderPdf}=await import('../server/src/commercialReport.js');
const {classifyAnswer}=await import('../server/src/answerClassification.js');
const {summarize}=await import('../server/src/intelligenceStore.js');
const original=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/integrity-replay.json.gz')).toString());
const records=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/phase2-answers.json.gz')).toString()).records;
const stage=process.argv[2]??'after',dir='output/pdf/phase2-correction/'+stage;mkdirSync(dir,{recursive:true});
const replay=replayPhase2(),results=[];
for(const b of original.businesses){
  const observations=records.filter((r:any)=>b.auditId===643?[647,650].includes(r.id):r.id>=681).map((r:any)=>({...r,provider:'API / '+r.provider,channel:'API',observedAt:r.date,...classifyAnswer(r.answer,[b.business_name],new URL(b.website).hostname.replace(/^www\./,''),[],r.query)}));
  const plan=optimizationPlan({...b.raw,industry:b.industry},{...summarize(observations),observations});
  const engine=replay.businesses.find((r:any)=>r.auditId===b.auditId)!.engine;
  const saved=b.assessment??{business:b.business_name,website:b.website,date:'2026-12-23',title:'AI Search Visibility Assessment',summary:'Saved website and purchasing-answer review.',plan:'No implementation is approved.',pages:b.raw.pages.length,technical:null,auditDate:'',visibility:null,count:observations.length,samples:observations.map((r:any)=>({responseId:r.id,provider:r.provider,model:r.model,prompt:r.query,configuration:r.configuration,mentioned:!!r.mentioned,recommended:!!r.recommended,cited:!!r.cited,reviewRequired:r.reviewRequired,classification:r.classification,excerpt:r.answer,urls:r.inlineUrls??[],source:'Saved API answer',date:r.date})),findings:[],limitations:['Saved evidence only; no new research.'],delivered:[],competitors:[]};
  const assessment={...saved,format:'executive' as const,optimizationPlan:{...plan,competitiveIntelligence:engine}};
  assert.deepEqual(assessment.samples,saved.samples);
  const name=b.auditId+'',html=reportHtml(assessment);
  writeFileSync(dir+'/'+name+'.html',html);writeFileSync(dir+'/'+name+'.pdf',await renderPdf(assessment,{draft:true}));
  writeFileSync(dir+'/'+name+'-internal.json',JSON.stringify({raw:b.raw,assessment,engine},null,2));
  results.push({name:b.business_name,auditId:b.auditId,targeting:engine.opportunities.map((o:any)=>({question:o.question,pages:o.affectedPages,state:o.state})),qualification:plan.prospectAssessment,initialProject:plan.initialProject.status,qualifiedCompetitive:engine.opportunities.filter((o:any)=>o.state==='qualified').length});
}
assert.equal(requests,0);writeFileSync(dir+'/replay.json',JSON.stringify({requests,results},null,2));console.log(JSON.stringify(results,null,2));
