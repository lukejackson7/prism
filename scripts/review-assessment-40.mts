import fs from 'node:fs';
import Database from 'better-sqlite3';
import {generateImplementationPrompt} from '../server/src/implementationPrompt.js';
import {validatedAssessment} from '../server/src/assessmentAccuracy.js';
import {reportPriorities,clientReportHtml} from '../server/src/clientReports.js';
import {competitiveFindingRejection,competitiveFindingSchema,competitiveOptimizations,validatedCompetitiveFindings} from '../server/src/competitiveOptimization.js';
import {recommendationRejection,consolidatedWorkload} from '../server/src/recommendationQuality.js';

const operation='f29ac2bf-6fef-49ec-a83c-70e0149786a0';
const save=process.argv.includes('--save');
const db=new Database('data/aeo.db',{readonly:!save});
const report:any=db.prepare('SELECT * FROM reports WHERE id=40').get();
const assessment=JSON.parse(report.snapshot),raw=JSON.parse((db.prepare('SELECT findings FROM audits WHERE id=?').get(report.audit_id) as any).findings);
const folder='output/assessment-40-review';fs.mkdirSync(folder,{recursive:true});
const prompt=generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId:40,revision:report.revision,auditId:report.audit_id});
fs.writeFileSync(folder+'/implementation.md',prompt.markdown);
fs.writeFileSync(folder+'/independent-testing.md',prompt.testingMarkdown);
fs.writeFileSync(folder+'/assessment.html',clientReportHtml(assessment));
const current=validatedAssessment(assessment,raw.pages);
const traces:any[]=[];
for(let id=414;id<=426;id++){
 const saved:any=db.prepare('SELECT value FROM settings WHERE key=?').get(`research.plan.${operation}.${id}`);if(!saved)continue;
 const p=JSON.parse(saved.value),e=p.holisticStrategy?.ecosystemResearch;
 const sourceRaw:any=db.prepare('SELECT a.findings,p.business_name FROM prospects p JOIN audits a ON a.id=p.last_audit_id WHERE p.id=?').get(id);
 const audit=JSON.parse(sourceRaw.findings),context={...audit,industry:assessment.industry,ecosystemResearch:e};
 const admitted=competitiveOptimizations(context);
 traces.push({businessId:id,business:sourceRaw.business_name,
   generatedCompetitive:e?.findings?.filter((f:any)=>f.kind==='competitive').length??0,
   admittedCompetitive:admitted.length,
   proposalRuns:(e?.dispatchCoverage??[]).map((c:any)=>{
    const response:any=db.prepare('SELECT answer,status FROM provider_responses WHERE id=?').get(c.runId??0);
    let parsed:any;try{parsed=JSON.parse(response?.answer??'');}catch{}
    return {runId:c.runId,kind:c.kind,status:response?.status,jsonAvailable:!!parsed,proposedFindings:parsed?.findings?.length??0,
     competitive:(parsed?.findings??[]).filter((f:any)=>f.kind==='competitive').map((f:any)=>({opportunity:f.opportunity,schemaValid:competitiveFindingSchema.safeParse(f).success,rejectionReason:competitiveFindingRejection(context,f),admitted:validatedCompetitiveFindings(context,[f]).length===1}))};
   }),
   competitive:(e?.findings??[]).filter((f:any)=>f.kind==='competitive').map((f:any)=>({proposal:f,admitted:validatedCompetitiveFindings(context,[f]).length===1})),
   currentCompetitiveDisposition:admitted.map(o=>({id:o.id,rejection:recommendationRejection(o,context),scope:consolidatedWorkload([o])})),
   historicalDeferred:p.initialProject?.oneDayScope?.deferred??[],
   historicalRejected:(p.rejectedRecommendations??[]).map((o:any)=>({problem:o.problem,work:o.work,reason:o.rejectionReason,currentReason:recommendationRejection(o,context)})),
   sourceCoverage:{inspected:e?.sources?.filter((s:any)=>s.status==='inspected').length??0,matched:e?.sources?.filter((s:any)=>s.identity==='matched').length??0,dispatch:e?.dispatchCoverage?.map((c:any)=>({kind:c.kind,status:c.status,runId:c.runId}))}});
}
fs.writeFileSync(folder+'/pipeline-trace.json',JSON.stringify(traces,null,2));
const old:any=db.prepare('SELECT id,markdown FROM implementation_prompts WHERE report_id=40 ORDER BY id LIMIT 1').get();
const result={source:{operation,reportId:40,revision:report.revision,auditId:report.audit_id},oldPromptBytes:Buffer.byteLength(old.markdown),newPromptBytes:Buffer.byteLength(prompt.markdown),reduction:1-Buffer.byteLength(prompt.markdown)/Buffer.byteLength(old.markdown),mode:prompt.mode,scope:current.optimizationPlan?.initialProject?.oneDayScope,priorities:reportPriorities(assessment)};
fs.writeFileSync(folder+'/review.json',JSON.stringify(result,null,2));
if(save)db.transaction(()=>{
 const current:any=db.prepare('SELECT revision FROM reports WHERE id=40').get();
 if(current.revision!==report.revision)throw new Error('Assessment changed during replay; no prompt saved.');
 db.prepare(`INSERT OR IGNORE INTO implementation_prompts(report_id,report_revision,audit_id,template_version,source_hash,markdown,configuration,testing_markdown)
 VALUES(?,?,?,?,?,?,?,?)`).run(40,report.revision,report.audit_id,prompt.templateVersion,prompt.sourceHash,prompt.markdown,JSON.stringify(prompt.configuration),prompt.testingMarkdown);
 console.log('Saved new prompt history entry; assessment snapshot and historical prompts preserved.');
})();
console.log(JSON.stringify({...result,scope:result.scope?.range,priorities:result.priorities.map(p=>({title:p.title,urls:p.urls}))},null,2));
db.close();
