import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {channels,matched,interventions,questions,name,services,shuffle,rank,metrics,extract,paired,prompt,qrelsFor} from './core.mjs';

export const root=path.dirname(fileURLToPath(import.meta.url));
export const hash=s=>createHash('sha256').update(s).digest('hex');
export const save=async(p,v)=>{await fs.mkdir(path.dirname(p),{recursive:true});await fs.writeFile(p,typeof v==='string'?v:JSON.stringify(v,null,2)+'\n');};
export async function prepare(fixture=path.resolve('output/resilience-rehearsal')){
 const files=['home','about','contact','our-work'],inputs=[];
 const original={},optimized={};
 for(const id of files)for(const [kind,dir,target] of [['original','evidence/raw',original],['optimized','production/edited',optimized]]){
  const p=path.join(fixture,dir,id+'.html'),text=await fs.readFile(p,'utf8');target[id]=text;inputs.push({kind,id,path:p,sha256:hash(text)});
 }
 const assessmentText=await fs.readFile(path.join(fixture,'assessment.json'),'utf8'),assessment=JSON.parse(assessmentText);
 inputs.push({kind:'competitor evidence',path:path.join(fixture,'assessment.json'),sha256:hash(assessmentText)});
 const comps=assessment.optimizationPlan.opportunities[0].competitorEvidence;
 const chosen=[['ABA Heating & Cooling',1],['Efficient AC, Electric & Plumbing',0]];
 const peers=chosen.map(([entity,index],i)=>{
  const e=comps.find(c=>c.name===entity)?.competitorEvidence[index];if(!e?.url||!e?.excerpt)throw Error('Missing saved genuine competitor passage: '+entity);
  return {id:'peer-'+i,entity,url:e.url,text:e.excerpt,provenance:'assessment.optimizationPlan.opportunities[0].competitorEvidence; '+entity+' passage '+index,observedAt:e.observedAt??assessment.auditDate};
 });
 const variants={raw_original:original,raw_optimized:optimized,control:{},treatment:{},negative_identical:{}};
 for(const key of interventions){variants['only_'+key]={};variants['without_'+key]={};}
 for(const id of files){
  variants.control[id]=matched(original[id],optimized[id],[],id);
  variants.negative_identical[id]=variants.control[id];
  variants.treatment[id]=matched(original[id],optimized[id],interventions,id);
  for(const key of interventions){variants['only_'+key][id]=matched(original[id],optimized[id],[key],id);variants['without_'+key][id]=matched(original[id],optimized[id],interventions.filter(k=>k!==key),id);}
 }
 // Facts are annotations from the captured site, not independent certification.
 const facts=[{id:'name',value:name,source:'home',anchor:name},{id:'phone',value:'512-994-9692',source:'contact',anchor:'512-994-9692'},...services.map(s=>({id:'service:'+s,value:s,source:'home',anchor:s})),{id:'geography',value:'Austin, Texas',source:'home',anchor:'serving Austin, Texas'},{id:'experience',value:'Owner started this line of business in 2003; legal founding unknown',source:'home',anchor:'2003'}];
 for(const f of facts)if(!channels(original[f.source]).body.includes(f.anchor))throw Error('Fact source missing: '+f.id);
 for(const [condition,pages]of Object.entries(variants)){
  if(condition.startsWith('raw_'))continue;
  for(const f of facts)if(!channels(pages[f.source]).body.includes(f.anchor))throw Error('Fact lost: '+condition+' '+f.id);
 }
 const corpus={};
 for(const [condition,pages]of Object.entries(variants)){
  corpus[condition]={};
  for(const channel of ['visible','enriched'])corpus[condition][channel]=[...files.map(id=>{
   const c=channels(pages[id]),text=channel==='visible'?c.body:[c.metadata,c.body,c.schema].join('\n');
   return {id,entity:name,url:'https://resiliencehvac.com/'+(id==='home'?'':id+'/'),text,blocks:channel==='visible'?c.blocks:[...c.blocks,c.metadata,...(c.schema?[c.schema]:[])]};
  }),...peers];
 }
 for(const file of ['core.mjs','benchmark.mjs','providers.mjs','cli.mjs'])inputs.push({kind:'benchmark code',path:path.join(root,file),sha256:hash(await fs.readFile(path.join(root,file)))});
 return {version:1,runtime:{node:process.version,platform:process.platform,packageLockHash:hash(await fs.readFile('package-lock.json'))},inputs,facts,peers,questions,corpus,settings:{seed:20261222,k:[1,3,5],contextCharacters:24000,channels:['visible','enriched'],retrievers:['keyword TF-IDF cosine','semantic concept-normalized TF-IDF cosine (no embeddings)'],geographicScope:'Austin, Texas; Dallas is a negative control',factPolicy:'Visible original facts preserved in matched pairs; original conflicting schema excluded in every matched variant. Schema treatment re-encodes a subset of existing visible facts. No new independently verified expertise available.',limitations:['Two curated saved first-party competitor excerpts, not a representative market corpus. Evidence is historical, not live verified.','Qrels and fact annotations are investigator-authored; independent review is required.','No learned semantic embedding model; synonym baseline tests only the declared concept map.','Raw before/after is descriptive and confounded; causal comparisons use matched experimental variants.','Expertise arm repeats existing owner experience; independent credential verification/additional-fact effect cannot be tested.','Conflicting town lists and address are retained as source claims, not validated geographic ground truth.']}};
}

export function local(data){
 const rows=[];
 for(const [condition,channels]of Object.entries(data.corpus))for(const [channel,docs]of Object.entries(channels))for(const semantic of [false,true])for(const q of questions){
  const grades=qrelsFor(q,docs);
  const ranked=rank(q.text,shuffle(docs,data.settings.seed+questions.indexOf(q)),semantic);
  const passages=docs.flatMap(d=>(d.blocks??[d.text]).map((text,i)=>({id:d.id+':'+i,docId:d.id,text})));
  const rankedPassages=rank(q.text,shuffle(passages,data.settings.seed),semantic);
  const relevantPassages=passages.filter(p=>grades[p.docId]>0&&q.anchors.some(a=>p.text.toLowerCase().includes(a.toLowerCase())));
  const top=rankedPassages.slice(0,3),hits=top.filter(p=>relevantPassages.some(r=>r.id===p.id)&&p.score>0).length;
  const retrievedText=ranked.slice(0,3).filter(d=>!d.id.startsWith('peer-')).map(d=>d.text).join('\n');
  rows.push({condition,channel,retriever:semantic?'semantic':'keyword',question:q.id,grades,byK:Object.fromEntries(data.settings.k.map(k=>[k,metrics(ranked,grades,k)])),passage:{hits,denominator:relevantPassages.length,recall:relevantPassages.length?hits/relevantPassages.length:null,hitAt3:relevantPassages.length?Number(hits>0):null},extracted:extract(retrievedText),geography:q.type==='geography'?Number(/serving Austin[ ,]+(?:Texas|TX)/i.test(retrievedText)):null,ranking:ranked.map(d=>({id:d.id,score:d.score})),passageRanking:rankedPassages.slice(0,5)});
 }
 const comparisons=[];
 for(const reference of ['control','treatment','raw_original'])for(const channel of ['visible','enriched'])for(const retriever of ['keyword','semantic'])for(const condition of Object.keys(data.corpus).filter(c=>reference==='control'?c!=='control':reference==='treatment'?c.startsWith('without_'):c==='raw_optimized')){
  const subset=rows.filter(r=>r.condition===condition&&r.channel===channel&&r.retriever===retriever);
  const deltas=key=>subset.flatMap(r=>{const b=rows.find(b=>b.condition===reference&&b.channel===channel&&b.retriever===retriever&&b.question===r.question),x=key(r),y=key(b);return x===null||y===null?[]:[x-y];});
  comparisons.push({condition,reference,channel,retriever,recallAt3:paired(deltas(r=>r.byK[3].recall)),mrr:paired(deltas(r=>r.byK[3].rr)),ndcgAt3:paired(deltas(r=>r.byK[3].ndcg)),passageHitAt3:paired(deltas(r=>r.passage.hitAt3)),geography:paired(deltas(r=>r.geography)),entityExtraction:paired(deltas(r=>Number(r.extracted.entity))),serviceExtractionRecall:paired(deltas(r=>r.extracted.services.length/10))});
 }
 return {costUSD:0,rows,comparisons,denominators:{questions:questions.length,answerable:questions.filter(q=>q.type!=='absent').length,absent:questions.filter(q=>q.type==='absent').length,independentBusinesses:1,pages:4,competitorPassages:2,conditions:Object.keys(data.corpus).length,geographicPositiveQuestions:1,bootstrapUnit:'question; 1000 paired resamples; exploratory and not adjusted for multiple comparisons'},note:'Local extraction is deterministic literal coverage, not generative factual reliability. Absent retrieval has no relevant documents: ranking metrics are null, never credited as successes.'};
}
const fmt=x=>x===null?'n/a':(x*100).toFixed(1);
export function report(data,result){
 const lines=['# Resilience AEO controlled experiment','',`Local cost: $0. ${result.denominators.answerable} answerable questions, ${result.denominators.absent} missing-information controls, one business, four pages, two frozen competitor passages. No paid model observations.`,'','Matched treatment minus control; effect sizes in percentage points. Bootstrap intervals resample questions and do not imply independent businesses.','', '| Intervention (enriched channel) | Retriever | Δ recall@3 | Δ MRR | Δ nDCG@3 | Δ passage hit@3 |','|---|---|---:|---:|---:|---:|'];
 for(const c of result.comparisons.filter(c=>c.reference==='control'&&c.channel==='enriched'&&(c.condition==='treatment'||c.condition.startsWith('only_'))))lines.push(`| ${c.condition} | ${c.retriever} | ${fmt(c.recallAt3.mean)} | ${fmt(c.mrr.mean)} | ${fmt(c.ndcgAt3.mean)} | ${fmt(c.passageHitAt3.mean)} |`);
 lines.push('','Each document metric uses 12 paired questions. Passage denominators vary with labeled passages; exact counts and all 95% intervals are in `local.json`. Extraction uses only retrieved target-business documents, preventing competitor facts from being credited to Resilience.','');
 for(const c of result.comparisons.filter(c=>c.reference==='control'&&c.condition==='treatment'&&c.channel==='enriched'))lines.push(`Full treatment ${c.retriever}: MRR delta ${fmt(c.mrr.mean)} points (95% exploratory interval ${c.mrr.bootstrap95.map(fmt).join(' to ')}); passage hit delta ${fmt(c.passageHitAt3.mean)} points (interval ${c.passageHitAt3.bootstrap95.map(fmt).join(' to ')}).`);
 lines.push('','Absolute document retrieval means (12 questions):','', '| Condition | Retriever | Recall@3 | MRR | nDCG@3 |','|---|---|---:|---:|---:|');
 for(const condition of ['control','treatment','raw_original','raw_optimized'])for(const retriever of ['keyword','semantic']){
  const rs=result.rows.filter(r=>r.condition===condition&&r.channel==='enriched'&&r.retriever===retriever&&r.byK[3].recall!==null),avg=key=>rs.reduce((s,r)=>s+r.byK[3][key],0)/rs.length;
  lines.push(`| ${condition} | ${retriever} | ${fmt(avg('recall'))} | ${fmt(avg('rr'))} | ${fmt(avg('ndcg'))} |`);
 }
 lines.push('','## Interpretation','');
 for(const key of interventions){
  const single=result.comparisons.filter(c=>c.condition==='only_'+key&&c.channel==='enriched');
  const benefits=single.filter(c=>[c.recallAt3,c.mrr,c.ndcgAt3,c.passageHitAt3].some(m=>m.mean>0));
  const harms=single.filter(c=>[c.recallAt3,c.mrr,c.ndcgAt3,c.passageHitAt3].some(m=>m.mean<0));
  lines.push(`- ${key}: ${benefits.length?'measurable local improvement in at least one metric':'no measured positive local effect'}${harms.length?'; some metrics worsen':''}. ${key==='expertise'?'Only source-stated experience was reordered; verified additional expertise remains untested.':'Model recommendation benefit remains inconclusive.'}`);
 }
 lines.push('','No intervention currently justifies a claim of increased AI recommendations, production search rankings, leads, revenue or commercial return. Null local effects do not establish ineffectiveness. Raw fixture comparisons are descriptive only; corrected schema facts make them unsuitable for presentation-only attribution.','', '## Reliability and reproducibility','', 'See `inputs.json` for original file hashes, facts, qrels, exact corpus and settings; `local.json` for all rankings, denominators, paired effects and intervals; `generation-plan.json` for every blinded prompt and order key. Visible-only and metadata/schema-aware channels are separate. One-at-a-time arms compare with control; leave-one-out arms can be contrasted with full treatment using the per-question rows. No model judge is used.','', 'Negative identical condition must have exactly zero effects. Missing-information model questions require uncertainty; local ranking on absent questions is not an answer-quality test. Claim scoring checks entity attribution and quote/value presence and flags unsupported outputs for human review; it does not certify semantic entailment. Free-text answers, citation entailment and unlisted claims require manual review.','',...data.settings.limitations.map(l=>'- '+l),'','No fixtures were published and no live website or application behavior was changed.');
 return lines.join('\n')+'\n';
}
export function plan(data,conditions=['control','treatment'],repetitions=2){
 const jobs=[];
 for(let repeat=0;repeat<repetitions;repeat++)for(const q of questions)for(const condition of conditions){
  if(!data.corpus[condition])throw Error('Unknown condition: '+condition);
  const seed=data.settings.seed+repeat*100+questions.indexOf(q);
  const p=prompt(q,data.corpus[condition].enriched,seed,data.settings.contextCharacters);
  jobs.push({id:hash(condition+q.id+repeat).slice(0,16),condition,question:q.id,repeat,seed,...p});
 }
 return {version:1,settings:{contextCharacters:data.settings.contextCharacters,maxOutputTokens:900,repetitions,conditions,providers:['openai','claude','gemini'],retrieval:'none: fixed full-document allocation, independent of local retrieval',sourceOrder:'same seeded source-ID permutation in each pair',temperature:'omitted consistently; provider defaults recorded as unknown, not assumed equal',tools:'none',retries:0},jobs:shuffle(jobs,data.settings.seed),note:'Condition key stays local. Only prompt is sent. Model identity and settings held fixed within each provider; no inference of identical behavior across provider APIs.'};
}
