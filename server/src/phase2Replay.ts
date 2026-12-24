import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {classifyAnswer} from './answerClassification.js';
import {competitiveOpportunities} from './competitiveOpportunities.js';
import {competitiveSources} from './competitiveSources.js';
import {customerQuestions} from './customerQuestions.js';
import {allocatePurchasingQuestions} from './purchasingIntelligence.js';

export function replayPhase2(){
  const bytes=gunzipSync(readFileSync('server/src/fixtures/phase2-answers.json.gz'));
  const manifest=JSON.parse(readFileSync('server/src/fixtures/phase2-answers.manifest.json','utf8'));
  if(createHash('sha256').update(bytes).digest('hex')!==manifest.sha256)throw Error('Phase 2 fixture hash mismatch');
  const records=JSON.parse(bytes.toString()).records;
  const labelled=JSON.parse(readFileSync('docs/visibility-interventions/phase2-evidence.json','utf8'));
  const adjudication=labelled.records.flatMap((entity:any)=>entity.observations.map((label:any)=>{
    const r=records.find((r:any)=>r.id===label.responseId);
    if(!r||createHash('sha256').update(r.answer).digest('hex')!==label.answerSha256)throw Error('Labelled answer missing or changed: '+label.responseId);
    const classified=classifyAnswer(r.answer,[entity.name],entity.host,labelled.records.filter((e:any)=>e.name!==entity.name).map((e:any)=>e.name),r.query);
    return {name:entity.name,responseId:r.id,label:label.label,predictedSelection:!!classified.recommended&&!classified.reviewRequired,reviewRequired:classified.reviewRequired,classification:classified.classification};
  }));
  const tp=adjudication.filter((a:any)=>a.label==='S'&&a.predictedSelection).length,fp=adjudication.filter((a:any)=>a.label!=='S'&&a.predictedSelection).length,
    fn=adjudication.filter((a:any)=>a.label==='S'&&!a.predictedSelection).length;
  const labelAudit={labels:adjudication.length,truePositive:tp,falsePositive:fp,falseNegative:fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,
    reviewRequired:adjudication.filter((a:any)=>a.reviewRequired).length,disagreements:adjudication.filter((a:any)=>(a.label==='S')!==a.predictedSelection),
    limitation:'Comparison with the existing single-reviewer purposive panel, not a held-out independent second review or population accuracy estimate. No automatic paid-scope promotion follows.'};
  const original=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/integrity-replay.json.gz')).toString());
  const observations=records.map((r:any)=>({...r,provider:'API / '+r.provider,channel:'API',observedAt:r.date,
    citations:[...new Set([...(r.storedCitations??[]).map((v:any)=>typeof v==='string'?v:v.url),...(r.inlineUrls??[])])]}));
  const pool=competitiveSources({observations:observations.filter((r:any)=>[647,650].includes(r.id))});
  const selected=pool.records.filter(r=>!r.reviewRequired&&['shortlist_inclusion','direct_recommendation'].includes(r.classification));
  const names=[...new Set(selected.map(r=>r.name))];
  const repairNames=names.filter(n=>selected.some(r=>r.name===n&&r.relationships.some(s=>s.role==='first-party'&&s.pageType==='repair service')));
  const businesses=original.businesses.map((b:any)=>{
    const answers=observations.filter((r:any)=>b.auditId===643?[647,650].includes(r.id):r.id>=681);
    const obs=answers.map((r:any)=>({...r,...classifyAnswer(r.answer,[b.business_name],new URL(b.website).hostname.replace(/^www\./,''),[],r.query)}));
    const raw={...b.raw,industry:b.industry};
    const engine=competitiveOpportunities(raw,{observations:obs});
    return {name:b.business_name,auditId:b.auditId,engine,
      researchBefore:customerQuestions(b.industry,'Austin, Texas').filter(q=>q.intendedPurpose==='provider_selection'),
      researchAfter:allocatePurchasingQuestions(b.industry,'Austin, Texas',customerQuestions(b.industry,'Austin, Texas'),[{id:b.id,services:b.raw.analysis?.services??[]}])};
  });
  return {fixtureSha256:manifest.sha256,labelAudit,repairPattern:{distinctRecommendedBusinesses:names.length,repairUrlBusinesses:repairNames.length,names,repairNames,
    limitation:'Two providers, one purchasing intent. Page paths are observed associations; no causal explanation or independent capability verification.'},businesses};
}
