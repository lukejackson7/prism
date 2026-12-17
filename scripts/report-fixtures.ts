import fs from 'node:fs';
import path from 'node:path';
import {reportHtml,renderPdf,type Assessment} from '../server/src/commercialReport.js';
import {defaultReportSettings} from '../server/src/clientReports.js';

const base:Assessment=JSON.parse(fs.readFileSync('server/fixtures/one-way-report.json','utf8'));
const settings={...defaultReportSettings,consultant:'Prism consulting team',contact:'Contact details not configured'};
const proposal={...base,format:'proposal' as const,settings};
const strong:Assessment={...base,business:'Representative pest control business',website:'https://pest-control.example',summary:'',coverage:{...base.coverage!,contentFindings:0,unresolved:0,technicalUnresolved:0},settings,samples:base.samples.map(s=>({...s,recommended:s.recommendationEligible!==false,mentioned:true,cited:true})),findings:base.findings.filter(f=>f.status==='Pass'),optimizationPlan:undefined};
const incomplete:Assessment={...base,business:'Representative dental practice',website:'https://dental.example',auditDate:'',summary:'',samples:[],count:0,findings:[],optimizationPlan:undefined,coverage:undefined,technical:null,pages:0,limitations:['Website and model research are incomplete.'],settings};
// Follow-up values are illustrative, not historical client performance.
const monthly:Assessment={...base,format:'monthly',settings,date:'2027-01-17',auditDate:'2027-01-16',period:'Illustrative follow-up | 2026-12-18 through 2027-01-17',baseline:{date:base.date,samples:base.samples,competitorMetrics:base.competitorMetrics},samples:base.samples.map((s,i)=>({...s,date:'2027-01-17T18:00:00Z',recommended:s.recommendationEligible!==false&&i%2===0,mentioned:s.recommendationEligible!==false&&i%2===0,cited:s.recommendationEligible!==false&&i%2===0,excerpt:'Illustrative follow-up answer'})),delivered:['2027-01-05 | Illustrative follow-up: business facts verified and baseline measurement archived.']};
monthly.competitorMetrics=base.competitorMetrics?.map((c,i)=>({...c,recommendations:i===0?2:c.recommendations}));
const missingMonthly:Assessment={...incomplete,format:'monthly',period:'2026-12-01 through 2026-12-17'};
const industry:Assessment={...base,business:'Representative plumbing business',summary:'',website:'https://plumbing.example',samples:[],count:0,coverage:undefined,pages:1,optimizationPlan:undefined,findings:[{key:'contacts',label:'Public contact details',status:'Confirmed issue',severity:'medium',detail:'The sampled drain-cleaning service page does not provide a booking phone number.',recommendation:'Add the owner-verified booking phone number to the drain-cleaning page.',urls:['https://plumbing.example/drain-cleaning'],excerpts:['No public email or phone detected on this page.']}],settings};
const fixtures:Record<string,Assessment>={'one-way-executive':{...base,settings},'one-way-proposal':proposal,'monthly-matched-example':monthly,'monthly-no-baseline':missingMonthly,'strong-visibility':strong,'incomplete-dental':incomplete,'plumbing-proposal':{...industry,format:'proposal'},'zero-recommendations':{...base,settings}};
fs.mkdirSync('output/pdf',{recursive:true});
for(const [name,a] of Object.entries(fixtures)){
  fs.writeFileSync(path.join('output/pdf',name+'.html'),reportHtml(a));
  fs.writeFileSync(path.join('output/pdf',name+'.pdf'),await renderPdf(a));
  console.log(name);
}
