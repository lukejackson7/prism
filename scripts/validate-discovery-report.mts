// Offline report/PDF integration check. No production database or provider access.
process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';
for(const key of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD/.test(key))delete process.env[key];
globalThis.fetch=async()=>{throw Error('Offline validation forbids network requests');};
const {readFileSync,writeFileSync,mkdirSync}=await import('node:fs');
const {gunzipSync}=await import('node:zlib');
const {optimizationPlan}=await import('../server/src/optimization.js');
const {renderPdf,reportHtml}=await import('../server/src/commercialReport.js');
const {generateImplementationPrompt}=await import('../server/src/implementationPrompt.js');
const saved=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/report-refinement.json.gz')).toString());
mkdirSync('output/pdf',{recursive:true});
for(const [i,row] of saved.entries()){
 const assessment={...row.assessment,format:'executive' as const,optimizationPlan:optimizationPlan(row.raw,row.visibility)};
 const prefix=`output/pdf/discovery-validation-${i+1}`;
 writeFileSync(prefix+'.html',reportHtml(assessment));
 writeFileSync(prefix+'.pdf',await renderPdf(assessment,{draft:true}));
 const pair=generateImplementationPrompt({assessment,analysis:row.raw.analysis,reportId:row.sourceReportId??1,revision:1,auditId:row.auditId??null});
 writeFileSync(prefix+'-implementation.md',pair.markdown);writeFileSync(prefix+'-testing.md',pair.testingMarkdown);
 console.log(JSON.stringify({prefix,industry:assessment.industry,diagnosedAnswers:assessment.optimizationPlan.discoveryDiagnosis.observations.length}));
}
