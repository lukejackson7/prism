import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {validatedAssessment} from './assessmentAccuracy.js';
import {clientReportHtml,reportPriorities} from './clientReports.js';
import {competitiveOptimizations,sourcePreparation} from './competitiveOptimization.js';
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
test('assessment 40 consolidates purchasing work and reduces the handoff without losing original sources',()=>{
 const {assessment,raw}=fixture,before=JSON.stringify(assessment);
 const a=validatedAssessment(assessment,raw.pages),priorities=reportPriorities(a);
 assert.equal(priorities.filter(p=>['services','expertise'].includes(p.key)).length,1);
 assert.ok(priorities.find(p=>p.key==='services')?.work.includes('selection-cost discussion'));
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

test('legacy award packet is preparation; publication and invented passages still fail their boundaries',()=>{
 const e=fixture.angelo.ecosystemResearch;
 const raw={url:'https://jangelodesignbuild.com/',pages:e.officialPages,ecosystemResearch:e};
 const o=competitiveOptimizations(raw)[0];assert.ok(o);
 assert.equal(sourcePreparation(o.competitiveFinding),true);
 assert.equal(o.contentDevelopmentRequired,false);assert.equal(o.planningOnly,undefined);
 assert.equal(recommendationRejection(o,raw),'');
 assert.equal(consolidatedWorkload([o]).recommended.length,1);
 const c={...o.competitiveFinding,actions:'Prepare a source packet and publish a new guide on the website.'};
 assert.equal(sourcePreparation(c),false);
 assert.ok(recommendationRejection({...o,work:c.actions},raw));
 assert.equal(competitiveOptimizations({...raw,ecosystemResearch:{...e,findings:[{...o.competitiveFinding,evidence:[{url:raw.url,excerpt:'Invented award credential unsupported by saved original records'}]}]}}).length,0);
});

test('explicit initial strategic drafting is bounded by configuration, evidence and one-day effort',()=>{
 const configuration=packageConfiguration('initial');configuration.contentDevelopment=true;
 const o={key:'services',problem:'Help prospective custom-home customers understand the published planning process before inquiry.',work:'Create a purchasing guide using the verified consultation and budget steps.',why:'Help custom-home buyers prepare for an initial consultation.',status:'Improvement opportunity',confidence:'high',priority:'High',difficulty:'Low',urls:['https://billtautehomes.com/'],evidence:[{url:'https://billtautehomes.com/',excerpt:'Custom home builders in Austin'}]};
 const assessment={...fixture.assessment,optimizationPlan:{opportunities:[o]},findings:[]};
 const input={assessment,reportId:40,revision:1,auditId:1095};
 assert.equal(generateImplementationPrompt(input).mode,'investigation_only');
 const enabled=generateImplementationPrompt({...input,configuration});
 assert.equal(enabled.mode,'implementation');
 assert.ok(enabled.markdown.includes('Recommended implementation: Revalidate, then Create a purchasing guide'));
 assert.ok(enabled.markdown.includes('shared one-day budget'));
 assert.equal(consolidatedWorkload(Array.from({length:30},()=>o),configuration).estimatedHours<=8,true);
 assert.equal(packageConfiguration('foundation').contentDevelopment,false);
 const c={...fixture.angelo.opportunities.find((p:any)=>p.competitiveFinding).competitiveFinding,
  actions:'Draft a purchasing guide explaining the published custom-home consultation and planning process. Deliver privately for owner review; no publication or outreach.',content:'new',delivery:'preparation'};
 const e=fixture.angelo.ecosystemResearch;
 const candidate=competitiveOptimizations({url:c.targetUrl,pages:e.officialPages,ecosystemResearch:{...e,findings:[c]}})[0];
 const business={...fixture.assessment,business:'J. Angelo Design Build',website:c.targetUrl,findings:[],optimizationPlan:{opportunities:[candidate],holisticStrategy:{ecosystemResearch:e}}};
 assert.equal(generateImplementationPrompt({...input,assessment:business,configuration}).mode,'implementation','Configured strategic drafting belongs to competitive work at the official destination, without external execution rights');
});
