import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {validatedAssessment} from './assessmentAccuracy.js';
import {clientReportHtml,reportPriorities} from './clientReports.js';
import {competitiveOptimizations,sourcePreparation,competitiveFindingRejection} from './competitiveOptimization.js';
import {consolidatedWorkload,recommendationRejection} from './recommendationQuality.js';
import {packageConfiguration} from '../../src/implementationConfiguration.js';
import {primaryServiceRelevant} from './interventionTargeting.js';

const fixture=JSON.parse(gunzipSync(fs.readFileSync('server/src/fixtures/assessment-40.json.gz')).toString());
test('builder targets qualify through explicit building work and supporting contact routes without shared-menu leakage',()=>{
 const url='https://builder.example/';
 const pages=[{url,text:'Capital Construction Company builds architect-driven custom homes in Austin, Texas.',links:[url+'contact/']},{url:url+'contact/',text:'Contact the office about your project.',links:[]}];
 const context={url,industry:'Custom home builders',pages};
 assert.equal(primaryServiceRelevant(context,pages[0]),true);
 assert.equal(primaryServiceRelevant(context,pages[1]),false);
 const o={key:'services',problem:'Connect the custom-home planning process to the existing inquiry route.',work:'Link the documented planning steps from the homepage to the existing contact route.',urls:pages.map(p=>p.url),evidence:[{url,excerpt:pages[0].text}]};
 assert.equal(recommendationRejection(o,context),'');
 assert.ok(recommendationRejection({...o,urls:[url+'unvisited/']},context));
 const menuOnly={url,text:'Home Services Custom homes Contact\nWe sell office stationery.',headings:[{level:1,text:'Office stationery'}]};
 assert.equal(primaryServiceRelevant({...context,pages:[menuOnly]},menuOnly),false);
});
test('assessment 40 retains purchasing research but defers tasks needing unresolved owner facts',()=>{
 const {assessment,raw}=fixture,before=JSON.stringify(assessment);
 const a=validatedAssessment(assessment,raw.pages),priorities=reportPriorities(a);
 assert.equal(priorities.filter(p=>['services','expertise'].includes(p.key)).length,0);
 assert.ok(a.optimizationPlan!.businessOpportunities!.some(o=>o.planningOnly?.startsWith('Owner-dependent')));
 const html=clientReportHtml(a);
 priorities.forEach((p,i)=>assert.ok(!html.includes(`<h3>${i+1}. ${p.title}</h3><p>${p.title}</p>`)));
 const prompt=generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId:40,revision:1,auditId:1095});
 // Retain all ten response/question references and bounded source provenance.
 // The old 70 KB ceiling passed only while those records were omitted.
 assert.ok(Buffer.byteLength(prompt.markdown)<85000,'Bounded paired-provider handoff must not expand into raw research logs');
 assert.ok(prompt.markdown.includes('https://billtautehomes.com/about/'));
 assert.ok(prompt.markdown.includes('Original')||prompt.markdown.includes('original'));
 assert.ok(prompt.testingMarkdown.includes('actual diff'));
 assert.equal(JSON.stringify(assessment),before);
});

test('legacy award packet without issuer originals is rejected even though private preparation fits capacity',()=>{
 const e=fixture.angelo.ecosystemResearch;
 const raw={url:'https://jangelodesignbuild.com/',pages:e.officialPages,ecosystemResearch:e};
 const finding=e.findings.find((f:any)=>f.kind==='competitive');assert.ok(finding);
 assert.equal(sourcePreparation(finding),true);
 assert.match(competitiveFindingRejection(raw,finding),/Verification dependency/);
 assert.equal(competitiveOptimizations(raw).length,0);
 const c={...finding,actions:'Prepare a source packet and publish a new guide on the website.'};
 assert.equal(sourcePreparation(c),false);
 assert.equal(competitiveOptimizations({...raw,ecosystemResearch:{...e,findings:[{...finding,evidence:[{url:raw.url,excerpt:'Invented award credential unsupported by saved original records'}]}]}}).length,0);
});

test('explicit initial strategic drafting is bounded by configuration, evidence and one-day effort',()=>{
 const configuration=packageConfiguration('initial');configuration.contentDevelopment=true;
 const o={key:'services',problem:'Help prospective custom-home customers understand the published planning process before inquiry.',work:'Create a purchasing guide using the verified consultation and budget steps.',why:'Help custom-home buyers prepare for an initial consultation.',status:'Improvement opportunity',confidence:'high',priority:'High',difficulty:'Low',urls:['https://billtautehomes.com/'],evidence:[{url:'https://billtautehomes.com/',excerpt:'Custom home builders in Austin'}]};
 const assessment={...fixture.assessment,optimizationPlan:{opportunities:[o]},findings:[]};
 const input={assessment,reportId:40,revision:1,auditId:1095};
 assert.equal(generateImplementationPrompt(input).mode,'investigation_only');
 const enabled=generateImplementationPrompt({...input,configuration});
 assert.equal(enabled.mode,'investigation_only','Enabling production capacity does not establish buyer value');
 assert.ok(enabled.markdown.includes('No qualified implementation scope'));
 assert.ok(enabled.markdown.includes('Commercial value unresolved'));
 assert.equal(consolidatedWorkload(Array.from({length:30},()=>o),configuration).estimatedHours<=8,true);
 assert.equal(packageConfiguration('foundation').contentDevelopment,false);
 const c={...fixture.angelo.opportunities.find((p:any)=>p.competitiveFinding).competitiveFinding,
  opportunity:'Draft a source-bounded introduction to the published custom-home service for prospective clients.',
  actions:'Draft a purchasing guide quoting the published custom-home service description. Deliver privately for owner review; no publication or outreach.',content:'new',delivery:'preparation',
  mechanism:'A concise, attributed explanation of the published custom-home offering may help buyers assess fit before inquiry; visibility improvement is unproven.',
  commercialRelevance:'Custom-home buyers can identify the published offering before contacting the builder.',buyerQuestion:'What custom-home service does the builder describe?',
  permissions:['Synthetic owner approval grants exact reuse of the published service description in a private draft.'],
  independentValidation:['Independently compare all draft statements to the original published service description and preserve its limits.'],
  counterevidence:'The service is already described on the website; cancel an equivalent introduction and do not claim missing content or a defect.'};
 const e=fixture.angelo.ecosystemResearch;
 c.evidence=[{url:e.officialPages[0].url,excerpt:e.officialPages[0].text.slice(0,400)}];
 const candidate=competitiveOptimizations({url:c.targetUrl,pages:e.officialPages,ecosystemResearch:{...e,findings:[c]}})[0];
 const business={...fixture.assessment,business:'J. Angelo Design Build',website:c.targetUrl,findings:[],optimizationPlan:{opportunities:[candidate],holisticStrategy:{ecosystemResearch:e}}};
 assert.equal(generateImplementationPrompt({...input,assessment:business,configuration}).mode,'investigation_only','Repackaging an existing service description has no demonstrated substantive value');
});
