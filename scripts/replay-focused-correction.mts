// Saved fixtures only: no application database, crawls or paid research.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';
let networkRequests=0;globalThis.fetch=async()=>{networkRequests++;throw Error('Offline correction replay forbids requests');};
const {royaltyReplay}=await import('../server/src/royaltyReplay.js');
const {replayPhase2}=await import('../server/src/phase2Replay.js');
const {validatedAssessment}=await import('../server/src/assessmentAccuracy.js');
const {actionableIntelligence}=await import('../server/src/actionableIntelligence.js');
const {reportHtml}=await import('../server/src/commercialReport.js');
const {opportunitiesHtml}=await import('../server/src/opportunityPresentation.js');
const paths=['royalty-assessment-28.json.gz','blue-premier-24.json.gz','integrity-replay.json.gz','phase2-answers.json.gz'].map(p=>'server/src/fixtures/'+p);
const hash=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const hashes=paths.map(hash),directory='output/focused-correction';mkdirSync(directory,{recursive:true});
const royalty=royaltyReplay(),blue=JSON.parse(gunzipSync(readFileSync(paths[1])).toString()),phase2=replayPhase2();
const correctedRoyalty=validatedAssessment(royalty.fixture.assessment,[...royalty.fixture.pages,...royalty.fixture.analysis.differentiators]);
assert.deepEqual(correctedRoyalty.samples,royalty.fixture.assessment.samples);
assert.deepEqual(royalty.prompt.configuration,royalty.fixture.configuration);
writeFileSync(directory+'/royalty.html',reportHtml({...correctedRoyalty,format:'executive'}));
const opportunities=structuredClone(blue.assessment.optimizationPlan.opportunities.filter((o:any)=>!o.comparativeFeature));
const plan=actionableIntelligence(blue.raw,blue.visibility,opportunities,blue.library);
const correctedBlue=validatedAssessment({...blue.assessment,optimizationPlan:{...blue.assessment.optimizationPlan,...plan,opportunities,businessOpportunities:plan.confirmedImplementationOpportunities}},blue.raw.pages);
assert.deepEqual(correctedBlue.samples,blue.assessment.samples);
writeFileSync(directory+'/blue-premier.html',reportHtml({...correctedBlue,format:'executive'}));
const results=[{name:royalty.fixture.assessment.business,mode:royalty.prompt.mode,questionCount:royalty.corrected.questions.length,selectionCount:royalty.corrected.questions.filter(q=>q.intendedPurpose==='provider_selection').length,
  decision:correctedRoyalty.optimizationPlan?.prospectAssessment?.decision,preservedAuthorization:royalty.fixture.preservation.spendingAuthorization},
  ...phase2.businesses.map((b:any)=>{
    writeFileSync(directory+'/'+b.auditId+'-competitive.html',opportunitiesHtml(b.engine));
    assert.equal(b.engine.opportunities.filter((o:any)=>o.state==='qualified').length,0);
    assert.equal(b.researchAfter.questions.length,10);
    return {name:b.name,auditId:b.auditId,qualifiedCompetitive:0,questionCount:b.researchAfter.questions.length,
      questions:b.researchAfter.questions,opportunities:b.engine.opportunities.map((o:any)=>({question:o.question,responseIds:o.responseIds,outcomes:o.outcomes,pages:o.affectedPages,state:o.state})),
      ...(b.auditId===643?{decision:correctedBlue.optimizationPlan?.prospectAssessment?.decision}: {})};
  })];
assert.equal(results.length,6);assert.deepEqual(paths.map(hash),hashes);assert.equal(networkRequests,0);
const summary={sourceCommit:'03adad5',networkRequests,fixturesUnchanged:true,databaseOpened:false,
  preservation:'Saved answers, authorization, pricing, package configuration and research budgets are unchanged. Questions are unmeasured candidates within the existing ten-slot preparation and six selection slots.',
  fixtures:paths.map((p,i)=>({path:p,sha256:hashes[i]})),results};
writeFileSync(directory+'/replay.json',JSON.stringify(summary,null,2));
console.log(JSON.stringify({directory,networkRequests,fixturesUnchanged:true,results:results.map(({name,...r})=>({name,questionCount:r.questionCount}))},null,2));
