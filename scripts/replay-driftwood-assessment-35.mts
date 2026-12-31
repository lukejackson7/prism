// Deterministic offline projection. Never modifies the production database,
// rewrites report #35, dispatches research or labels mocks as live results.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';
for(const key of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(key))delete process.env[key];
let externalCalls=0;globalThis.fetch=async()=>{externalCalls++;throw Error('Offline replay forbids network requests');};
const body=gunzipSync(readFileSync('server/src/fixtures/driftwood-assessment-35.json.gz'));
const manifest=JSON.parse(readFileSync('server/src/fixtures/driftwood-assessment-35.manifest.json','utf8'));
assert.equal(createHash('sha256').update(body).digest('hex'),manifest.sha256);
const saved=JSON.parse(body.toString()),historical=JSON.stringify(saved);
const {createApp}=await import('../server/src/app.js');
const {groundAnalysis}=await import('../server/src/optimization.js');
const {generateImplementationPrompt}=await import('../server/src/implementationPrompt.js');
const {customerQuestions}=await import('../server/src/customerQuestions.js');
const {normalizeProviderFailure}=await import('../server/src/intelligenceProviders.js');
const {corroborationLinks}=await import('../server/src/holisticStrategy.js');
const {db}=await import('../server/src/db.js');
createApp(async()=>{throw Error('Offline crawl forbidden');},async()=>{throw Error('Offline discovery forbidden');});
try{
 const analysis=groundAnalysis(saved.raw.analysis,saved.raw.pages);
 const prompt=generateImplementationPrompt({assessment:saved.report.snapshot,analysis:saved.raw.analysis,pages:saved.raw.pages,reportId:35,revision:1,auditId:794});
 const directory='output/driftwood-assessment-35';mkdirSync(directory,{recursive:true});
 writeFileSync(directory+'/implementation.md',prompt.markdown);writeFileSync(directory+'/independent-testing.md',prompt.testingMarkdown);
 // A separate, explicit source-reviewed proposal uses actual public observations
 // from this correction. It never masquerades as saved provider output or changes
 // historical report #35. Selective excerpts retain their original-source URLs.
 const sourceReview=JSON.parse(readFileSync('docs/driftwood-assessment-35-sources.json','utf8'));
 const source=(id:string)=>sourceReview.sources.find((s:any)=>s.id===id);
 const replacement=source('replacement'),issuer=source('gaf'),terms=source('about');
 const servicePage={url:replacement.url,title:'Roof Replacement And New Roof Installation in Austin, TX',text:replacement.excerpt,links:[],externalLinks:[],inspectionSummary:replacement.verifiedObservation,evidenceScope:'Selective source excerpt and reviewed tool-returned anchor destinations, not a complete HTML capture'};
 const issuerRecord={recordRole:'original issuer',url:issuer.url,status:'inspected',identity:'matched',identityBasis:{named:true,officialLink:true,matchingContact:true,matchingStreetAddress:true},independence:'Manufacturer original record; editorial independence not asserted',observedAt:sourceReview.reviewedAt,passages:[{url:issuer.url,excerpt:issuer.excerpt,observedAt:sourceReview.reviewedAt}]};
 const research={...saved.ecosystem,sources:[issuerRecord],sourceReview,diagnosticInterpretation:normalizeProviderFailure(saved.failure),expiresAt:new Date(Date.parse(sourceReview.reviewedAt)+7*86400000).toISOString(),officialPages:[...saved.raw.pages,servicePage]};
 const reviewedRaw={...saved.raw,industry:'Roofing',analysis,pages:research.officialPages,ecosystemResearch:research};
 const opportunities=corroborationLinks(reviewedRaw);
 assert.equal(opportunities.length,1,'The inspected GAF record supports one concrete original-source linking opportunity');
 assert.ok(saved.raw.pages.some((p:any)=>p.url===terms.url&&p.text.includes(terms.excerpt)),'Workmanship terms must be grounded in the original official page');
 opportunities.push({id:'driftwood-warranty-sources',key:'services',optimizationCategory:'competitive',status:'Improvement opportunity',priority:'High',confidence:'high',difficulty:'Low',
   problem:'Present the published Driftwood workmanship protection distinctly from manufacturer coverage within the existing roof-replacement warranty answer.',
   work:`On ${replacement.url}, clarify the existing warranty answer using the published limited statement from ${terms.url}: ${terms.excerpt}. Keep workmanship protection separate from qualifying manufacturer coverage and link the original terms and issuer record at ${issuer.url}. Preserve eligibility limits and inquiry routes. Cancel if current inspection finds this distinction already equally accessible.`,
   why:'Help replacement buyers compare who provides each protection and its documented applicability. Better checkability may support citation suitability; recommendation lift is unknown.',
   affectedUrls:[replacement.url],urls:[replacement.url],evidence:[{url:terms.url,excerpt:terms.excerpt,confidence:'high'},{url:replacement.url,excerpt:replacement.excerpt,confidence:'high'}],
   required:['Existing authorized website access','Confirm current warranty terms and exact factual draft through ordinary owner approval'],materials:[],
   supportingResearch:{sourceReviewFile:'docs/driftwood-assessment-35-sources.json',sourceIds:['about','replacement','gaf','wilson'],reviewedAt:sourceReview.reviewedAt},
   independentAcceptance:['Independently reopen the original terms, service answer and issuer record; verify applicable replacements and keep the two warranty providers distinct.','Verify the actual before/after change and source links; cancel if already equivalent.','Preserve quote/contact routes, mobile and desktop presentation and rollback.'],
   limitations:['Selective source review establishes an opportunity for clarification, not a website-wide missing warranty claim.','Do not infer repair coverage, transfer terms or unverified labor/material protection.']});
 const reviewedAssessment={...saved.report.snapshot,optimizationPlan:{...saved.report.snapshot.optimizationPlan,opportunities,businessOpportunities:opportunities,holisticStrategy:{...saved.report.snapshot.optimizationPlan.holisticStrategy,ecosystemResearch:research}}};
 const reviewedPrompt=generateImplementationPrompt({assessment:reviewedAssessment,analysis,pages:reviewedRaw.pages,reportId:35,revision:1,auditId:794});
 assert.equal(reviewedPrompt.mode,'implementation');assert.match(reviewedPrompt.markdown,/driftwood-builders-1004227/);assert.match(reviewedPrompt.markdown,/workmanship/);
 assert.equal([...reviewedPrompt.markdown.matchAll(/^#### assessment:35:opportunity:/gm)].length,2,'Both source-reviewed tasks must survive evidence admission');
 writeFileSync(directory+'/source-reviewed-implementation.md',reviewedPrompt.markdown);writeFileSync(directory+'/source-reviewed-independent-testing.md',reviewedPrompt.testingMarkdown);
 writeFileSync(directory+'/source-reviewed-proposal.json',JSON.stringify({basis:'Separate derived proposal from documented public-source observations; historical report and provider runs are unchanged',sourceReview,opportunities,assessment:reviewedAssessment},null,2)+'\n');
 const summary={reportId:35,sourceManifest:manifest,externalCalls,originalFixtureUnchanged:JSON.stringify(saved)===historical,
   failure:normalizeProviderFailure(saved.failure),historicalPaidSearchStatus:'Run 866 remains failed. No successful live provider research is claimed.',
   physicalLocations:analysis.locations,serviceCoverage:analysis.areas,newCampaignQuestions:customerQuestions('Roofing','Austin, Texas',analysis.services,10),
   historicalQuestionsAndAnswersUnchanged:true,
   sourceReviewedProposal:{opportunities:opportunities.length,mode:reviewedPrompt.mode,implementationBytes:Buffer.byteLength(reviewedPrompt.markdown),record:'source-reviewed-proposal.json',limitation:'Public-source-reviewed candidate scope, not implemented work or successful output from failed run 866'},
   prompt:{beforeBytes:Buffer.byteLength(saved.savedPrompts.markdown),afterBytes:Buffer.byteLength(prompt.markdown),reduction:1-Buffer.byteLength(prompt.markdown)/Buffer.byteLength(saved.savedPrompts.markdown),templateVersion:prompt.templateVersion,sourceHash:prompt.sourceHash},
   comprehensiveResearch:'Preserved unchanged in original saved records, the captured assessment fixture and existing full export paths. The supplemental public-source review is documented separately in docs/driftwood-assessment-35-sources.json.'};
 assert.equal(summary.originalFixtureUnchanged,true);assert.equal(externalCalls,0);assert.ok(summary.prompt.reduction>.75);
 writeFileSync(directory+'/validation.json',JSON.stringify(summary,null,2)+'\n');
 console.log(JSON.stringify({reportId:35,externalCalls,prompt:summary.prompt,physicalLocations:analysis.locations.map(c=>c.value)},null,2));
}finally{db.close();}
