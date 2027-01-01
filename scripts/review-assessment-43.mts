import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import Database from 'better-sqlite3';
import {competitiveFindingRejection} from '../server/src/competitiveOptimization.js';
import {interventionFitRejection} from '../server/src/interventionClaims.js';
import {recommendationRejection} from '../server/src/recommendationQuality.js';
import {validatedAssessment} from '../server/src/assessmentAccuracy.js';
import {generateImplementationPrompt} from '../server/src/implementationPrompt.js';
import {clientReportHtml} from '../server/src/clientReports.js';
import {buildIdentity} from '../server/src/runtimeDiagnostics.js';

const fixture=JSON.parse(gunzipSync(fs.readFileSync('server/src/fixtures/assessment-43.json.gz')).toString());
const {operation,reportId,revision,auditId,assessment,configuration}=fixture;
const raw={...fixture.raw,industry:assessment.industry,ecosystemResearch:assessment.optimizationPlan.holisticStrategy.ecosystemResearch};
const current=validatedAssessment(assessment,raw.pages,configuration);
const prompt=generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId,revision,auditId,configuration});
const review={operation,reportId,revision,auditId,configuration:prompt.configuration,
 historicalBuild:fixture.creation,executionBuilds:fixture.executions,reviewBuild:buildIdentity(),runtime:undefined as any,runtimeMatchesReview:false,
 interventions:assessment.optimizationPlan.opportunities.map((o:any)=>({problem:o.problem,work:o.work,admission:recommendationRejection(o,raw),
  factualDependency:o.competitiveFinding?competitiveFindingRejection(raw,o.competitiveFinding):undefined,purchasingFit:o.competitiveFinding?interventionFitRejection(o.competitiveFinding):undefined})),
 selected:current.optimizationPlan!.initialProject!.oneDayScope,rejected:current.optimizationPlan!.rejectedRecommendations!.map((o:any)=>({problem:o.problem,reason:o.rejectionReason})),
 limits:'Offline saved evidence replay; no paid requests, new document verification, external contacts or client-property changes. Historical snapshot and responses remain unchanged.'};
try{const r=await fetch('http://127.0.0.1:3001/api/diagnostics/runtime',{signal:AbortSignal.timeout(3000)});if(r.ok)review.runtime=await r.json();}catch{review.runtime={unavailable:true};}
review.runtimeMatchesReview=!!review.runtime?.sourceFingerprint&&review.runtime.sourceFingerprint===review.reviewBuild.sourceFingerprint;
const folder='output/assessment-43-review';fs.mkdirSync(folder,{recursive:true});
fs.writeFileSync(folder+'/review.json',JSON.stringify(review,null,2));
fs.writeFileSync(folder+'/implementation.md',prompt.markdown);
fs.writeFileSync(folder+'/independent-testing.md',prompt.testingMarkdown);
fs.writeFileSync(folder+'/assessment.html',clientReportHtml(current));
if(process.argv.includes('--save')){
 const db=new Database('data/aeo.db');
 db.transaction(()=>{
  const report:any=db.prepare('SELECT revision,snapshot FROM reports WHERE id=?').get(reportId);
  if(report.revision!==revision||report.snapshot!==JSON.stringify(assessment))throw new Error('Saved assessment changed; no prompt written.');
  db.prepare(`INSERT OR IGNORE INTO implementation_prompts(report_id,report_revision,audit_id,template_version,source_hash,markdown,configuration,testing_markdown) VALUES(?,?,?,?,?,?,?,?)`).run(reportId,revision,auditId,prompt.templateVersion,prompt.sourceHash,prompt.markdown,JSON.stringify(prompt.configuration),prompt.testingMarkdown);
 })();db.close();
}
console.log(JSON.stringify({...review,selected:review.selected,configuration:{packageId:prompt.configuration.packageId,contentDevelopment:prompt.configuration.contentDevelopment}},null,2));
