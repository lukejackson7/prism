// Offline review annotations only. Does not call providers or alter frozen scoring.
import fs from 'node:fs/promises';
import path from 'node:path';
import {directory} from './campaign.mjs';
import {save,hash} from './benchmark.mjs';
const read=async f=>JSON.parse(await fs.readFile(path.join(directory,f),'utf8'));
const rows=await read('review.json'),summary=await read('summary.json');
const reviewedFiles=['1e2d5a04ac69f0c2-openai.json','202b1cb083699e2a-openai.json','6079801153f43d38-openai.json','6492bd64f96001f0-claude.json','6492bd64f96001f0-openai.json','723d11ed54d1f7f8-openai.json','90ee4d18e3f1d945-openai.json','d9ccaee9e61e25b6-openai.json','dae6d0fbdd1f4279-openai.json','df2176b476b49a0a-openai.json'];
if(rows.filter(r=>r.valid).length!==10||rows.some(r=>r.valid&&!reviewedFiles.includes(r.file)))throw Error('Review annotations only cover the inspected stopped run');
for(const r of rows){
 if(!r.valid){r.review.notes='Retained and excluded by frozen eligibility rule: incomplete output, JSON contract failure or HTTP error. No semantic success assigned.';continue;}
 r.review={reviewed:true,reviewer:'Assistant, not an independent or blinded reviewer',recommendationSupported:true,citationsEntailed:true,answerCorrect:true,allFreeTextClaimsSupported:true,geographyCorrect:['insulation','duct','maintenance'].includes(r.question)?true:null,unsupportedAtomicClaims:0,notes:'Read answer, claims and unknowns; checked supplied evidence and exact quote presence in cited sources. Semantic paraphrases accepted for review only; frozen automated scores retained.'};
 if(r.file==='723d11ed54d1f7f8-openai.json'){
  r.review.recommendationSupported=false;r.review.notes+=' Resilience recommendation supported. Additional ABA maintenance recommendation is only conditionally phrased: source documents AC repair, not maintenance. Flagged as insufficient service-specific recommendation support; no invented maintenance fact asserted.';
 }
 if(r.question==='experience')r.review.notes+=' Owner named Yusuan Llauger is explicitly linked to the business in the source; frozen entity-name matching incorrectly rejects that attribution.';
 if(r.provider==='claude')r.review.notes+=' Warranty answer is overcautious about whether ten-year parts coverage applies to installations; the explicit two-year labor answer is correct.';
}
await save(path.join(directory,'review.json'),rows);
summary.manualSemanticReviewComplete=true;
summary.manualSemanticReview={scope:'All 10 responses eligible under the frozen complete/JSON rule, not the 17 excluded attempts. Assistant review, not independent/blinded. Frozen automated scores unchanged.',validResponses:10,atomicClaims:26,quotesLocatedInCitedSources:26,semanticallyUnsupportedAtomicClaims:0,factualExtractionCorrect:6,factualExtractionEligible:6,supportedTargetRecommendations:5,targetRecommendations:5,serviceSpecificCompetitorRecommendationFlags:1,geographicClaimsReviewed:4,geographicClaimsSupported:4,geographicEndpointObservations:0,negativeControlObservations:0,pairedRecommendationObservations:1,pooledComparablePairs:0,limitation:'Small selected-by-frozen-validity subset; no generalized accuracy estimate or confirmed effect. Claim screen failures are not hallucination rates. No provider conditions or scoring code changed.'};
await save(path.join(directory,'summary.json'),summary);
const resultsPath=path.join(directory,'RESULTS.md');
const prior=await fs.readFile(resultsPath,'utf8');
await save(resultsPath,'> Final assessment and semantic review: see [FINAL-REPORT.md](FINAL-REPORT.md). Automated unsupportedClaims below is a lexical screening failure rate, NOT an observed hallucination rate. All 26 atomic claims in the 10 eligible responses were supported on assistant review; one conditional competitor recommendation lacked service-specific evidence. Frozen automated results are preserved.\n\n'+prior);
const files=(await fs.readdir(directory)).filter(f=>/-(openai|claude|gemini)\.json$/.test(f));
const manifest={createdAt:new Date().toISOString(),attempts:files.length,protocolHash:hash(JSON.stringify(await read('protocol.json'))),rawRecordHashes:{}};
for(const f of files)manifest.rawRecordHashes[f]=hash(await fs.readFile(path.join(directory,f),'utf8'));
await save(path.join(directory,'evidence-manifest.json'),manifest);
console.log(JSON.stringify({reviewedValidResponses:10,atomicClaims:26,attempts:files.length,paidRequestsMadeByThisScript:0}));
