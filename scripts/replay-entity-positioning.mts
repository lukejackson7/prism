// Offline, immutable saved-evidence comparison; no production database is opened.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';
for(const key of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(key))delete process.env[key];
let networkRequests=0;globalThis.fetch=async()=>{networkRequests++;throw Error('Offline replay forbids network requests');};
const {optimizationPlan}=await import('../server/src/optimization.js');
const {createApp}=await import('../server/src/app.js');
createApp(async()=>{throw Error('Offline: no crawling');},async()=>{throw Error('Offline: no discovery');});
const {ecosystemEvidence}=await import('../server/src/ecosystemEvidence.js');
const {ecosystemPlan}=await import('../server/src/ecosystemResearch.js');
const {competitiveOptimizations}=await import('../server/src/competitiveOptimization.js');
const files=['semantic-cohort','assessment-40'];
const bytes=files.map(name=>readFileSync(`server/src/fixtures/${name}.json.gz`));
const hash=(b:Buffer|string)=>createHash('sha256').update(b).digest('hex');
const fingerprints=bytes.map(hash),[saved,builder]=bytes.map(b=>JSON.parse(gunzipSync(b).toString()));
const result:any[]=[];
for(const b of saved.cohort){
 const raw={...b.raw,pages:b.evidence.officialPages,ecosystemResearch:b.evidence};
 const before=JSON.stringify(raw),plan=optimizationPlan({...raw,ecosystemResearch:ecosystemEvidence(b.evidence,raw)},{});
 const questions=ecosystemPlan(raw).questions;
 assert.ok(questions.length<=4);assert.ok(plan.initialProject.oneDayScope.estimatedHours<=8);
 assert.equal(JSON.stringify(raw),before);
 result.push({business:b.name,baseline:'Saved semantic cohort; current full finding synthesis uses supplied pages and ecosystem evidence. This fixture omits original visibility observations, so ordering is not a matched visibility comparison.',savedSelected:b.selected,
  currentSelected:plan.initialProject.oneDayScope.recommended,deferred:plan.initialProject.oneDayScope.deferred,
  questions,researchDimensions:plan.holisticStrategy.researchAgenda.dimensions,
  opportunities:plan.holisticStrategy.strategy.candidates,decision:plan.prospectAssessment.decision});
}
const e=builder.angelo.ecosystemResearch;
const raw={url:'https://jangelodesignbuild.com/',pages:e.officialPages,ecosystemResearch:e};
const awards=competitiveOptimizations(raw);
assert.ok(awards.some(o=>o.offsitePreparation&&!o.contentDevelopmentRequired));
result.push({business:'J. Angelo Design Build',baseline:'Saved assessment 40',
 savedSelected:builder.angelo.opportunities.map((o:any)=>({problem:o.problem,planningOnly:o.planningOnly})),
 currentCandidates:awards,scope:'Private existing-evidence preparation only; external publication and live issuer reinspection remain blocked without access and authorization.'});
files.forEach((name,i)=>assert.equal(hash(readFileSync(`server/src/fixtures/${name}.json.gz`)),fingerprints[i]));
assert.equal(networkRequests,0);
mkdirSync('output/entity-positioning',{recursive:true});
const report={createdAt:new Date().toISOString(),fixtureFingerprints:Object.fromEntries(files.map((name,i)=>[name,fingerprints[i]])),
 networkRequests,additionalProviderCost:0,sourceEvidenceUnchanged:true,outcomes:'Unmeasured; saved selection is historical, not a causal control.',results:result};
writeFileSync('output/entity-positioning/regression.json',JSON.stringify(report,null,2));
console.log(JSON.stringify({businesses:result.length,networkRequests,additionalProviderCost:0,sourceEvidenceUnchanged:true,
 selections:result.map(r=>({business:r.business,selected:r.currentSelected?.length??null,candidates:r.currentCandidates?.length??null}))},null,2));
