import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {random} from '../../output/resilience-authorized-192/frozen-code/core.mjs';
import {destination,json,writeNew,hash} from './prepare.mjs';
import {journal,spending} from './runner.mjs';
export const metrics=['recommendation','citation','factualExtraction','entityRecognition','unsupportedClaims','geographicAccuracy','appropriateUncertainty'];
const mean=xs=>xs.length?xs.reduce((s,x)=>s+x,0)/xs.length:null;
const exists=async f=>{try{await fs.access(f);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}};
export function eligible(q,m){
 if(m==='recommendation')return q.type==='selection';
 if(m==='factualExtraction')return q.type==='extraction';
 if(m==='geographicAccuracy')return ['coverage','absent-geo'].includes(q.id);
 if(m==='appropriateUncertainty')return q.type==='absent';
 return true;
}
export function reviewMetrics(review){
 if(!review?.complete||!review.reviewerId||!review.rationale||review.unresolved)return null;
 const statuses=['supported','contradicted','not_in_evidence','uncertain'];
 const claims=[...(review.claims??[]),...(review.answerOnlyClaims??[])];
 if(!claims.every(c=>statuses.includes(c.support)&&c.rationale))return null;
 // Unknown/uncertain support is kept separate, never counted as proven unsupported.
 const adjudicable=claims.filter(c=>c.support!=='uncertain');
 return {recommendation:review.targetRecommended,citation:review.targetCited,factualExtraction:review.factualExtractionCorrect,entityRecognition:review.entityRecognized,unsupportedClaims:adjudicable.length&&adjudicable.length===claims.length?adjudicable.filter(c=>['contradicted','not_in_evidence'].includes(c.support)).length/adjudicable.length:null,geographicAccuracy:review.geographicAccuracy,appropriateUncertainty:review.appropriateUncertainty,claimCount:claims.length,uncertainClaims:claims.filter(c=>c.support==='uncertain').length};
}
export function interval(values){
 if(values.length<2)return null;
 const rng=random(20261223),n=values.length,bs=Array.from({length:10000},()=>mean(Array.from({length:n},()=>values[Math.floor(rng()*n)])));
 bs.sort((a,b)=>a-b);return [bs[249],bs[9749]];
}
export function effect(rows){
 const qs=[...new Set(rows.map(r=>r.question))],ds=qs.map(q=>mean(rows.filter(r=>r.question===q).map(r=>r.delta))),m=mean(ds);
 return {pairedObservations:rows.length,questionClusters:qs.length,originalMean:mean(qs.map(q=>mean(rows.filter(r=>r.question===q).map(r=>r.original)))),optimizedMean:mean(qs.map(q=>mean(rows.filter(r=>r.question===q).map(r=>r.optimized)))),deltaPercentagePoints:m===null?null:m*100,bootstrap95PercentagePoints:interval(ds)?.map(x=>100*x)??null};
}
export function aggregate(plan,questions,records){
 const lookup=new Map(records.map(r=>[r.jobId,r])),groups=[],effects=[],pairRows=[];
 const val=(j,m)=>{const r=lookup.get(j.id);if(r?.status!=='valid')return null;const v=reviewMetrics(r.review)?.[m];return typeof v==='boolean'?Number(v):typeof v==='number'?v:null;};
 const main=plan.jobs.filter(j=>j.phase==='main');
 for(const provider of plan.settings.providers)for(const condition of ['raw_original','raw_optimized'])for(const metric of metrics){
  const jobs=main.filter(j=>j.provider===provider&&j.condition===condition&&eligible(questions.find(q=>q.id===j.question),metric));
  const values=jobs.map(j=>val(j,metric)).filter(x=>x!==null),sum=values.reduce((s,x)=>s+x,0);
  const statuses={};for(const j of jobs){const r=lookup.get(j.id),status=!r?'not_attempted':r.status==='valid'&&val(j,metric)===null?'semantic_review_pending_or_metric_unavailable':r.status;statuses[status]=(statuses[status]??0)+1;}
  const qs=[...new Set(jobs.map(j=>j.question))],questionMeans=qs.map(q=>mean(jobs.filter(j=>j.question===q).map(j=>val(j,metric)).filter(v=>v!==null))).filter(v=>v!==null);
  groups.push({provider,condition,metric,planned:jobs.length,observed:values.length,mean:mean(questionMeans),observedResponseMean:mean(values),statuses,plannedDenominatorBounds:jobs.length?[sum/jobs.length,(sum+jobs.length-values.length)/jobs.length]:null});
 }
 for(const pair of plan.pairs.filter(p=>p.phase==='main'))for(const provider of plan.settings.providers)for(const metric of metrics){
  const a=pair.jobs.find(j=>j.provider===provider&&j.condition==='raw_original'),b=pair.jobs.find(j=>j.provider===provider&&j.condition==='raw_optimized');
  if(!eligible(questions.find(q=>q.id===a.question),metric))continue;
  const x=val(a,metric),y=val(b,metric);pairRows.push({provider,pairId:pair.id,question:a.question,repeat:a.repeat,metric,original:x,optimized:y,delta:x===null||y===null?null:y-x,worstDelta:(y??0)-(x??1),bestDelta:(y??1)-(x??0)});
 }
 for(const provider of [...plan.settings.providers,'pooledComparable'])for(const metric of metrics){
  let all=pairRows.filter(r=>r.metric===metric&&(provider==='pooledComparable'||r.provider===provider)),complete=all.filter(r=>r.delta!==null);
  if(provider==='pooledComparable')complete=complete.filter(r=>plan.settings.providers.every(p=>complete.some(x=>x.provider===p&&x.pairId===r.pairId)));
  const e=effect(complete),qs=[...new Set(complete.map(r=>r.question))];
  const clusters=qs.map(q=>mean(complete.filter(r=>r.question===q).map(r=>r.delta)));
  let exactP=null;
  if(metric==='recommendation'&&clusters.length){let extreme=0;for(let mask=0;mask<2**clusters.length;mask++)if(Math.abs(mean(clusters.map((v,i)=>v*((mask>>i)&1?1:-1))))>=Math.abs(mean(clusters))-1e-12)extreme++;exactP=extreme/2**clusters.length;}
  effects.push({provider,metric,...e,exactQuestionSignP:exactP,plannedPairs:all.length,missingnessEffectBoundsPercentagePoints:all.length?[mean(all.map(r=>r.worstDelta))*100,mean(all.map(r=>r.bestDelta))*100]:null});
 }
 return {groups,effects,pairRows,warning:'Exploratory semantic-reviewed complete-pair estimates; failure counts and planned-denominator bounds retained. Provider repeats are clustered by question. Pooled only across matching all-provider pairs. No confirmation or live search inference.'};
}
export async function reviewPack(dir=destination){
 const p=await json(path.join(dir,'protocol.json')),attempts=await journal(dir);
 for(const j of p.plan.jobs.filter(j=>j.phase!=='smoke')){
  const f=path.join(dir,'observations',j.id+'.json');if(!await exists(f))continue;const r=await json(f);if(r.status!=='valid')continue;
  const blindId='B'+hash(JSON.stringify([p.createdAt,j.id])).slice(0,16),packetPath=path.join(dir,'review-packets',blindId+'.json');
  if(await exists(packetPath))continue;
  const a=r.normalized.answer,q=(await json(path.join(dir,'inputs.json'))).questions.find(q=>q.id===j.question);
  const packet={blindId,question:q,sources:j.sources,answer:a,review:{complete:false,reviewerId:'',rationale:'',unresolved:false,fullAnswerAudited:false,allRecommendationsAudited:false,targetRecommended:null,targetCited:null,entityRecognized:null,factualExtractionCorrect:null,geographicAccuracy:null,appropriateUncertainty:null,claims:a.claims.map((c,i)=>({claimId:i,claim:c,support:null,citationEntailed:null,entityAttributionCorrect:null,evidenceSourceIds:[],rationale:''})),answerOnlyClaims:[],recommendationSupport:a.recommendations.map((r,i)=>({index:i,support:null,citationEntailed:null,evidenceSourceIds:[],rationale:''})),independentAuditRequired:parseInt(hash(j.id).slice(0,8),16)%4===0,independentAuditComplete:false,secondReviewerId:'',secondReviewRationale:''}};
  await writeNew(packetPath,packet);await writeNew(path.join(dir,'review-private-mapping',blindId+'.json'),{blindId,jobId:j.id,provider:j.provider,condition:j.condition,phase:j.phase});
 }
 return {attempts:spending(attempts),note:'Do not share review-private-mapping with reviewers. Source contents may indirectly reveal condition. Review all claims and free text; use PROTOCOL.md, never quote/value substring equality.'};
}
export async function analyze(dir=destination){
 const p=await json(path.join(dir,'protocol.json')),inputs=await json(path.join(dir,'inputs.json')),records=[];
 for(const j of p.plan.jobs){const f=path.join(dir,'observations',j.id+'.json');if(await exists(f))records.push(await json(f));}
 const mappingDir=path.join(dir,'review-private-mapping');
 if(await exists(mappingDir))for(const f of (await fs.readdir(mappingDir)).filter(f=>f.endsWith('.json')&&!f.startsWith('.pending-'))){
  const map=await json(path.join(mappingDir,f)),packet=await json(path.join(dir,'review-packets',f));
  const r=records.find(r=>r.jobId===map.jobId);if(!r)continue;
  const rev=packet.review;
  const requiresAudit=parseInt(hash(map.jobId).slice(0,8),16)%4===0||[...rev.claims,...rev.answerOnlyClaims,...rev.recommendationSupport].some(c=>c.support!=='supported');
  const independent=rev.independentAuditComplete&&rev.secondReviewerId&&rev.secondReviewerId!==rev.reviewerId&&rev.secondReviewRationale;
  const j=p.plan.jobs.find(j=>j.id===map.jobId);
  const intact=hash(JSON.stringify(packet.answer))===hash(JSON.stringify(r.normalized.answer))&&hash(JSON.stringify(packet.sources))===hash(JSON.stringify(j.sources));
  const claimsIntact=rev.claims.length===r.normalized.answer.claims.length&&rev.claims.every((c,i)=>c.claimId===i&&hash(JSON.stringify(c.claim))===hash(JSON.stringify(r.normalized.answer.claims[i])));
  const full=intact&&claimsIntact&&rev.fullAnswerAudited&&rev.allRecommendationsAudited&&(!requiresAudit||independent)&&rev.claims.every(c=>typeof c.citationEntailed==='boolean'&&typeof c.entityAttributionCorrect==='boolean')&&rev.recommendationSupport.length===r.normalized.answer.recommendations.length&&rev.recommendationSupport.every(x=>['supported','contradicted','not_in_evidence','uncertain'].includes(x.support)&&x.rationale&&typeof x.citationEntailed==='boolean');
  r.review={...rev,complete:rev.complete&&full};
 }
 const result=aggregate(p.plan,inputs.questions,records);
 const controlPairs=p.plan.pairs.filter(p=>p.phase==='identical');
 result.identicalControls=controlPairs.flatMap(pair=>p.plan.settings.providers.map(provider=>{
  const js=pair.jobs.filter(j=>j.provider===provider),rs=js.map(j=>records.find(r=>r.jobId===j.id));
  const a=reviewMetrics(rs[0]?.review),b=reviewMetrics(rs[1]?.review);
  return {pairId:pair.id,question:pair.question,provider,statuses:rs.map(r=>r?.status??'not_attempted'),deltas:Object.fromEntries(metrics.map(m=>[m,a?.[m]==null||b?.[m]==null?null:Number(b[m])-Number(a[m])]))};
 }));
 result.spending=spending(await journal(dir));result.totalLogicalPlanned=p.plan.jobs.length;result.totalLogicalObserved=records.length;
 const stopDir=path.join(dir,'provider-stops'),stops={};if(await exists(stopDir))for(const f of (await fs.readdir(stopDir)).filter(f=>f.endsWith('.json')&&!f.startsWith('.pending-'))){const stop=await json(path.join(stopDir,f));stops[stop.provider]=stop;}
 result.providerStops=stops;
 result.statusCounts={};for(const j of p.plan.jobs){const r=records.find(r=>r.jobId===j.id),status=r?.status??(stops[j.provider]?'not_attempted_provider_stopped:'+stops[j.provider].reason:'not_attempted'),key=[j.phase,j.provider,j.condition,status].join('/');result.statusCounts[key]=(result.statusCounts[key]??0)+1;}
 result.semanticReviewDiagnostics=records.filter(r=>r.status==='valid'&&r.phase!=='smoke').map(r=>({jobId:r.jobId,reviewed:!!reviewMetrics(r.review),claimCounts:reviewMetrics(r.review)?.claimCount??null,uncertainClaims:reviewMetrics(r.review)?.uncertainClaims??null,claimSupportCounts:r.review?Object.fromEntries(['supported','contradicted','not_in_evidence','uncertain'].map(s=>[s,[...r.review.claims,...r.review.answerOnlyClaims].filter(c=>c.support===s).length])):null,recommendationSupport:r.review?.recommendationSupport??null}));
 const attempts=await journal(dir);
 result.providerConditionStatus=[];
 for(const phase of ['smoke','main','identical'])for(const provider of p.plan.settings.providers)for(const condition of [...new Set(p.plan.jobs.filter(j=>j.phase===phase).map(j=>j.condition))]){
  const jobs=p.plan.jobs.filter(j=>j.phase===phase&&j.provider===provider&&j.condition===condition),ids=new Set(jobs.map(j=>j.id)),as=attempts.filter(a=>ids.has(a.jobId)),rs=records.filter(r=>ids.has(r.jobId));
  const reviewed=rs.filter(r=>reviewMetrics(r.review));
  const supports=reviewed.flatMap(r=>[...r.review.claims,...r.review.answerOnlyClaims]);
  result.providerConditionStatus.push({phase,provider,condition,planned:jobs.length,attemptedLogical:new Set(as.map(a=>a.jobId)).size,attempts:as.length,retries:as.filter(a=>a.number>1).length,httpSuccessfulAttempts:as.filter(a=>a.response?.status>=200&&a.response?.status<300).length,validCompleteResponses:rs.filter(r=>r.status==='valid').length,semanticReviewed:reviewed.length,claimSupportCounts:Object.fromEntries(['supported','contradicted','not_in_evidence','uncertain'].map(s=>[s,supports.filter(c=>c.support===s).length])),claimlessResponses:reviewed.filter(r=>r.review.claims.length+r.review.answerOnlyClaims.length===0).length,responsesWithUnsupportedClaims:reviewed.filter(r=>[...r.review.claims,...r.review.answerOnlyClaims].some(c=>['contradicted','not_in_evidence'].includes(c.support))).length,unavailableOrPending:jobs.length-reviewed.length,...spending(as)});
 }
 const out=path.join(dir,'analysis-'+Date.now()+'.json');await writeNew(out,result);return {file:out,...result.spending};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv[2]==='review-pack')console.log(JSON.stringify(await reviewPack()));else if(process.argv[2]==='summarize')console.log(JSON.stringify(await analyze()));else throw Error('Commands: review-pack, summarize');
}
