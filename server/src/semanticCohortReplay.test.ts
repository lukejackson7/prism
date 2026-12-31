import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {validatedResearchLeads,validatedResearchInterventions} from './semanticResearch.js';
import {ecosystemEvidence} from './ecosystemEvidence.js';
import {actionableIntelligence} from './actionableIntelligence.js';

const body=gunzipSync(readFileSync(new URL('./fixtures/semantic-cohort.json.gz',import.meta.url)));
const manifest=JSON.parse(readFileSync(new URL('./fixtures/semantic-cohort.manifest.json',import.meta.url),'utf8'));
const saved=JSON.parse(body.toString());
test('supplied cohort replays actual retained evidence, not synthetic provider outcomes or opportunity quotas',()=>{
 assert.equal(createHash('sha256').update(body).digest('hex'),manifest.sha256);
 assert.equal(saved.operationId,'4c634d03-3125-44b8-8c39-0b9eefcbe690');
 const original=JSON.stringify(saved);
 for(const b of saved.cohort){
  const raw={...b.raw,pages:b.evidence.officialPages,ecosystemResearch:b.evidence};
  const leads=validatedResearchLeads(raw,b.afterLeads);
  assert.equal(leads.length,b.afterLeads.length,b.name);
  assert.ok(!leads.some(l=>l.dimension==='original'&&/financing|Admin@|Dedicated Project Manager/i.test(l.subject)),b.name);
  const e=ecosystemEvidence(b.evidence,raw);
  const plan=actionableIntelligence({...raw,ecosystemResearch:e},{},[]);
  assert.equal(plan.externalSourceReviews.filter(s=>s.inspectionStatus==='inspected').length,b.reviewedSources,b.name);
  assert.equal(validatedResearchInterventions(raw,b.evidence.findings).length,b.evidence.findings.length,b.name);
 }
 const driftwood=saved.cohort.find((b:any)=>b.id===403);
 assert.ok(driftwood.afterLeads.some((l:any)=>l.dimension==='credentials'&&l.subject.includes('GAF Master Elite')));
 assert.ok(driftwood.executedQueries.some((q:string)=>/site:gaf\.com/i.test(q)),'A targeted issuer search actually ran');
 assert.ok(!driftwood.selected.some((o:any)=>/GAF.*houzz\.com|houzz\.com.*GAF/i.test(o.work)),'A review mirror cannot substitute for issuer verification');
 assert.equal(JSON.stringify(saved),original,'Original retained evidence is immutable');
});
