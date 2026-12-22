// Reproduce the correction entirely from saved assessment #24 and official pages.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {actionableIntelligence} from '../server/src/actionableIntelligence.js';
import {validatedAssessment} from '../server/src/assessmentAccuracy.js';
import {generateImplementationPrompt} from '../server/src/implementationPrompt.js';
import {reportHtml} from '../server/src/commercialReport.js';

const f=JSON.parse(gunzipSync(fs.readFileSync('server/src/fixtures/blue-premier-24.json.gz')).toString());
const original=JSON.stringify(f),transport=globalThis.fetch;let networkRequests=0;
globalThis.fetch=async()=>{networkRequests++;throw Error('Saved-evidence replay forbids network requests');};
try{
 const opportunities=structuredClone(f.assessment.optimizationPlan.opportunities.filter((o:any)=>!o.comparativeFeature));
 const plan=actionableIntelligence(f.raw,f.visibility,opportunities,f.library);
 const assessment=validatedAssessment({...f.assessment,optimizationPlan:{...f.assessment.optimizationPlan,...plan,opportunities,businessOpportunities:plan.confirmedImplementationOpportunities},plan:plan.confirmedImplementationOpportunities.map((o:any)=>o.work).join('\n')});
 const prompt=generateImplementationPrompt({assessment,analysis:f.raw.analysis,reportId:24,revision:f.revision,auditId:f.auditId});
 assert.deepEqual(assessment.samples,f.assessment.samples);
 assert.deepEqual(assessment.competitorMetrics,f.assessment.competitorMetrics);
 assert.equal(JSON.stringify(f),original);assert.equal(networkRequests,0);
 const directory='output/blue-premier-24';fs.mkdirSync(directory,{recursive:true});
 fs.writeFileSync(directory+'/corrected-assessment.html',reportHtml(assessment));
 fs.writeFileSync(directory+'/implementation-prompt.md',prompt.markdown);
 fs.writeFileSync(directory+'/independent-testing-prompt.md',prompt.testingMarkdown);
 const review={source:{assessment:24,revision:f.revision,audit:f.auditId,originalTemplate:f.templateVersion,correctedTemplate:prompt.templateVersion},networkRequests,measurementsUnchanged:true,
   comparisons:plan.competitors.flatMap((c:any)=>c.comparisons.map((p:any)=>({name:c.name,...p}))),scope:plan.initialProject.oneDayScope};
 fs.writeFileSync(directory+'/review.json',JSON.stringify(review,null,2));
 console.log(JSON.stringify({directory,source:review.source,networkRequests,scope:review.scope},null,2));
}finally{globalThis.fetch=transport;}
