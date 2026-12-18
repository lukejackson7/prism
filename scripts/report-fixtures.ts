import fs from 'node:fs';
import path from 'node:path';
import {reportHtml,renderPdf,type Assessment} from '../server/src/commercialReport.js';
import {measurementCoverage} from '../server/src/measurementPlan.js';
import {defaultReportSettings} from '../server/src/clientReports.js';
import {reportFilename} from '../server/src/clientEvidence.js';

const base:Assessment=JSON.parse(fs.readFileSync('server/fixtures/one-way-report.json','utf8'));
const settings={...defaultReportSettings,consultant:'',contact:''};
const proposal={...base,format:'proposal' as const,settings};
const strong:Assessment={...base,business:'Representative pest control business',website:'https://pest-control.example',summary:'',coverage:{...base.coverage!,contentFindings:0,unresolved:0,technicalUnresolved:0},settings,samples:base.samples.map(s=>({...s,recommended:s.recommendationEligible!==false,mentioned:true,cited:true})),findings:base.findings.filter(f=>f.status==='Pass'),optimizationPlan:undefined};
const incomplete:Assessment={...base,business:'Representative dental practice',website:'https://dental.example',auditDate:'',summary:'',samples:[],count:0,findings:[],optimizationPlan:undefined,coverage:undefined,technical:null,pages:0,limitations:['Website and model research are incomplete.'],settings};
// Follow-up values are illustrative, not historical client performance.
const monthly:Assessment={...base,format:'monthly',settings,date:'2027-01-17',auditDate:'2027-01-16',period:'Illustrative follow-up | 2026-12-18 through 2027-01-17',baseline:{date:base.date,samples:base.samples,competitorMetrics:base.competitorMetrics},samples:base.samples.map((s,i)=>({...s,date:'2027-01-17T18:00:00Z',recommended:s.recommendationEligible!==false&&i%2===0,mentioned:s.recommendationEligible!==false&&i%2===0,cited:s.recommendationEligible!==false&&i%2===0,excerpt:'Illustrative follow-up answer'})),delivered:['2027-01-05 | Illustrative follow-up: business facts verified and baseline measurement archived.']};
monthly.competitorMetrics=base.competitorMetrics?.map((c,i)=>({...c,recommendations:i===0?2:c.recommendations}));
const missingMonthly:Assessment={...incomplete,format:'monthly',period:'2026-12-01 through 2026-12-17'};
const industry:Assessment={...base,business:'Representative plumbing business',summary:'',website:'https://plumbing.example',samples:[],count:0,coverage:undefined,pages:1,optimizationPlan:undefined,findings:[{key:'contacts',label:'Public contact details',status:'Confirmed issue',severity:'medium',detail:'The sampled drain-cleaning service page does not provide a booking phone number.',recommendation:'Add the owner-verified booking phone number to the drain-cleaning page.',urls:['https://plumbing.example/drain-cleaning'],excerpts:['No public email or phone detected on this page.']}],settings};
const fixtures:Record<string,Assessment>={'one-way-executive':{...base,settings},'one-way-proposal':proposal,'monthly-matched-example':monthly,'monthly-no-baseline':missingMonthly,'strong-visibility':strong,'incomplete-dental':incomplete,'plumbing-proposal':{...industry,format:'proposal'},'zero-recommendations':{...base,settings}};
// Layout stress cases reuse saved observations; renamed businesses are illustrative.
fixtures['long-names-small-sample']={...base,settings,business:'San Antonio Residential Pest Control and Wildlife Management Services',samples:base.samples.filter(s=>s.recommendationEligible!==false).slice(0,2),competitorMetrics:[{name:'Greater San Antonio and Hill Country Residential Pest Prevention and Wildlife Services',count:2,recommendations:2,recommendationDenominator:2,comparableRecommendations:true},{name:'Zero Recommendation Peer',count:2,recommendations:0,recommendationDenominator:2,comparableRecommendations:true},{name:'Unavailable Peer',count:10,recommendations:4,recommendationDenominator:6,comparableRecommendations:true}]};
fixtures['unavailable-competitors']={...base,settings,competitorMetrics:[]};
fixtures['informational-only']={...base,settings,samples:base.samples.filter(s=>s.recommendationEligible===false),competitorMetrics:[]};
fixtures['extended-consultant-note']={...base,settings,consultantSummary:base.findings.filter(f=>f.status==='Improvement opportunity').map(f=>f.detail+' '+f.recommendation).join('\n\n')};
// Illustrative platform distributions exercise presentation only; no research is executed.
const platformSamples=base.samples.filter(s=>s.recommendationEligible!==false).slice(0,6).flatMap((s,i)=>['openai','claude','gemini'].map(provider=>({...s,provider,recommended:provider==='openai'?i<3:provider==='claude'?i<2:false,reviewRequired:false})));
const platformPlan={version:2 as const,providers:['openai','claude','gemini'] as ('openai'|'claude'|'gemini')[],questionCount:6};
function platformFixture(samples:Assessment['samples']):Assessment{
  return {...base,business:'Illustrative platform assessment',settings,samples,count:samples.length,competitorMetrics:[],measurementCoverage:measurementCoverage(samples.map(s=>({provider:s.provider,query:s.prompt,recommended:Number(s.recommended),reviewRequired:!!s.reviewRequired,recommendationEligible:s.recommendationEligible})),platformPlan)};
}
fixtures['complete-platforms']=platformFixture(platformSamples);
fixtures['partial-platforms']=platformFixture(platformSamples.filter(s=>s.provider==='openai'||s.provider==='claude').map((s,i)=>({...s,reviewRequired:s.provider==='claude'&&i%3===0})));
fixtures['zero-platforms']=platformFixture(platformSamples.map(s=>({...s,recommended:false})));
fixtures['unavailable-platforms']=platformFixture([]);
fixtures['review-pending-platforms']=platformFixture(platformSamples.map(s=>({...s,reviewRequired:true})));
fixtures['limited-findings']={...industry,format:'executive',settings:{...settings,consultant:'Example Consultant',contact:'consultant@example.org'}};
// Synthetic, explicitly labelled evidence exercises layout only; it is not client research.
fixtures['illustrative-comparative-evidence']={...base,business:'Illustrative comparison fixture',settings,competitorMetrics:[{name:'Illustrative comparison competitor',count:10,recommendations:4,recommendationDenominator:6,comparableRecommendations:true}],findings:[],optimizationPlan:{opportunities:[],competitors:[{name:'Illustrative comparison competitor',comparisons:[{problem:'Illustrative target content states the service offered; the comparison page also explains information required for a quote.',targetEvidence:[{url:'https://target.example/services',excerpt:'Illustrative service information, created only for layout validation.'}],competitorEvidence:[{url:'https://competitor.example/services',excerpt:'Illustrative quote requirements: service address, requested service and preferred appointment time. Synthetic evidence for layout validation.'}]}]}]}};
fs.mkdirSync('output/pdf',{recursive:true});
for(const [name,a] of Object.entries(fixtures)){
  fs.writeFileSync(path.join('output/pdf',name+'.html'),reportHtml(a));
  fs.writeFileSync(path.join('output/pdf',name+'.pdf'),await renderPdf(a));
  console.log(name);
}
fs.writeFileSync(path.join('output/pdf','draft-assessment.pdf'),await renderPdf({...base,settings},{draft:true}));
// Reviewable saved-research example remains a draft; generation does not approve a report.
fs.copyFileSync(path.join('output/pdf','draft-assessment.pdf'),path.join('output/pdf',reportFilename(base,true)));
