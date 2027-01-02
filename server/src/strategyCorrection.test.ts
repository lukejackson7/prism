import test from 'node:test';
import assert from 'node:assert/strict';
import {commercialQualification,consolidatedWorkload} from './recommendationQuality.js';
import {interventionPriority,compareInterventions} from './interventionPriority.js';
import {holisticStrategy} from './holisticStrategy.js';
import {semanticResearchContext} from './semanticResearch.js';
import {sourceRelevance,inspectEcosystemSource} from './ecosystemResearch.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {reportHtml} from './commercialReport.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {db,migrateCore} from './db.js';
import {initIntelligence,write} from './intelligenceStore.js';
import {initResearchBudgets,researchCommitted} from './researchBudget.js';
import {initRuntimeDiagnostics,withResearchDiagnostics} from './runtimeDiagnostics.js';
import {ecosystemSearchQuote,dispatchEcosystemSearch} from './ecosystemDispatch.js';

const url='https://lab.example/';
const excerpt='Matched tests measured machine A at 52 dBA and machine B at 64 dBA at one metre, under the same load. Conditions and uncertainty are documented.';
const evidence=[{url,excerpt}];
export const valueAssessment={currentState:evidence,buyerDecision:'Select a machine for the documented noise constraint.',incrementalValue:'Develop an attributed comparison of the two measured configurations, showing comparable conditions and limits rather than only unstructured test notes.',significance:'substantive',contribution:'source-evidence',visibilityContribution:'An attributable comparison may be useful to source readers; lift is unmeasured.',equivalenceCheck:'Inspect the existing destination and cancel if an equivalent comparison already exists.',alternativesConsidered:'A navigation link alone would not interpret the test conditions or support a valid comparison; no work is preferable to equivalent packaging.',valueFor750:'sufficient',valueReason:'A bounded technical comparison with documented test conditions and uncertainty supports a consequential equipment choice; actual buyer acceptance remains unmeasured.'};
const task={id:'lab-comparison',key:'services',status:'Improvement opportunity',confidence:'high',difficulty:'Low',urls:[url],page:url,evidence,work:'Develop the documented machine comparison and inspect the conditions and limits.',problem:'Test records are not interpreted for a comparable equipment choice.',valueAssessment};

test('confidence, explanation length, links and fact relocation never establish commercial value',()=>{
 for(const industry of ['Roofing','Home building','Dental care','Acoustic consulting']){
  const generic={...task,valueAssessment:undefined,industry,work:'Group the existing expertise claims and add internal links.',why:'A persuasive explanation of visibility benefits. '.repeat(100),priority:'High'};
  assert.equal(commercialQualification([generic],true).suitable,false);
  assert.equal(consolidatedWorkload([generic]).recommended.length,0);
  assert.equal(interventionPriority(generic).valueAssessment.commercialSignificance,'unknown');
 }
 assert.equal(commercialQualification([task],true).suitable,true);
 assert.equal(commercialQualification([{...task,valueAssessment:{...valueAssessment,valueFor750:'insufficient'}}],true).suitable,false);
 assert.equal(commercialQualification([{...task,valueAssessment:{...valueAssessment,contribution:'presentation-only'}}],true).suitable,false);
 assert.equal(commercialQualification([{...task,valueAssessment:{...valueAssessment,currentState:[{url,excerpt:'Invented condition'}]}}],true).suitable,false);
 assert.equal(commercialQualification([{...task,planningOnly:'Owner-dependent rights'}],true).suitable,false);
 assert.equal(commercialQualification([{...task,confidence:'medium'}],true).suitable,false);
});

test('serious out-of-package findings precede easy work and stay in client and implementation context',()=>{
 const serious={...task,id:'blocked',key:'identity-consistency',status:'Confirmed issue',businessPriority:0,implementationImpact:0,planningOnly:'Owner-dependent verified replacement contact required',problem:'Wrong contact route conflicts with the current service inquiry route.',work:'Resolve the verified contact route after replacement facts are approved.'};
 assert.ok(compareInterventions(serious,task)<0);
 const raw={url,industry:'Acoustic consulting',pages:[{url,text:excerpt}],analysis:{eligible:true,identity:{value:'Lab'},services:[],assessments:[]},verification:{commercialEligible:true}};
 const plan=actionableIntelligence(raw,{},[serious]);
 assert.equal(plan.criticalFindings.length,1);
 assert.equal(plan.initialProject.oneDayScope.recommended.length,0);
 const a:any={business:'Lab',website:url,industry:raw.industry,verification:raw.verification,services:[],samples:[],findings:[],date:'2027-01-01',pages:1,title:'Review',summary:'',plan:'',delivered:[],competitors:[],limitations:[],count:0,optimizationPlan:{...plan,opportunities:[serious]}};
 assert.match(reportHtml(a),/Critical findings/);
 const prompt=generateImplementationPrompt({assessment:a,analysis:raw.analysis,pages:raw.pages,reportId:1,revision:1,auditId:null});
 assert.equal(prompt.mode,'investigation_only');
 assert.match(prompt.markdown,/Wrong contact route/);
});

test('no strategic template is triggered by an arbitrary supported advantage',()=>{
 const raw={url,pages:[{url,text:excerpt}],analysis:{differentiators:[{value:'52 dBA',url,excerpt,confidence:'high'}]}};
 assert.deepEqual(holisticStrategy(raw,{}).opportunities,[]);
});

test('synthesis context retains actual questions, citations and sampled competitor information within its byte limit',()=>{
 const raw={url,pages:[{url,text:excerpt}],strategicContext:{observations:[{id:1,query:'Which machine should I choose?',citations:['https://publisher.example/measurements'],recommended:false}],competitors:[{name:'Other Lab',url:'https://other.example/',pages:[{url:'https://other.example/',text:'Matched-condition measurement comparisons.'}]}]}};
 const text=semanticResearchContext(raw),c=JSON.parse(text);
 assert.ok(Buffer.byteLength(text)<=30000);
 assert.equal(c.observedSearchBehavior[0].citations[0],'https://publisher.example/measurements');
 assert.match(c.competitiveEvidence[0].pages[0].text,/Matched-condition/);
});

test('payment routes and unrelated sample guarantees do not spend scarce inspection slots',()=>{
 const raw={url,analysis:{identity:{value:'Lab Company'}}};
 for(const candidate of [{url:'https://paylink.paytrace.com/?amountReadOnly=true',provenance:'Relevant official-site outbound link'}, {url:'https://issuer.example/sample-guarantee.pdf',provenance:'Relevant official-site outbound link'}])assert.equal(sourceRelevance(raw,candidate).eligible,false);
 const source=inspectEcosystemSource(raw,{url:'https://issuer.example/record'},{pages:[{url:'https://issuer.example/record',status:200,text:'Lab — website https://lab.example/',links:[url]}]},'2027-01-01');
 assert.equal(source.identity,'unresolved','A short generic name is not a verified alias');
});

test('saturated synthesis keeps business pages, inspected originals and source behavior without altering exact whitespace',()=>{
 const original='Documented measurements\nMachine A: 52 dBA.\nMachine B: 64 dBA.';
 const pages=Array.from({length:15},(_,i)=>({url:url+'page/'+i,text:original+' More observations.'.repeat(200)}));
 const raw={url,pages,ecosystemResearch:{sources:Array.from({length:8},(_,i)=>({url:'https://record.example/'+i,status:'inspected',identity:'matched',passages:Array.from({length:3},()=>({url:'https://record.example/'+i,excerpt:original+' More observations.'.repeat(200)}))}))},strategicContext:{observations:Array.from({length:12},(_,i)=>({id:i,query:'Which documented machine is quieter?',citations:['https://record.example/0']}))}};
 const text=semanticResearchContext(raw),c=JSON.parse(text);
 assert.ok(Buffer.byteLength(text)<=30000);
 assert.ok(c.pages.length&&c.inspectedSources.length&&c.observedSearchBehavior.length);
 assert.ok(c.pages[0].text.includes(original),'Original newlines remain quotable');
 assert.ok(pages[0].text.includes(c.pages[0].text),'No reconstructed quotation');
});

test('complete evidence-only synthesis needs no redundant web search; discovery still requires one',async()=>{
 migrateCore();initIntelligence(false);initRuntimeDiagnostics();initResearchBudgets();
 const previous=process.env.OPENAI_API_KEY;process.env.OPENAI_API_KEY='fixture-no-network';
 const operation='strategy-synthesis-no-search';
 write('INSERT INTO settings(key,value) VALUES(?,?)','research.operation.'+operation,JSON.stringify({id:operation,maxBudget:2,groups:[],items:[],createdAt:'2027-01-01'}));
 const raw={url,pages:[{url,text:excerpt}],analysis:{identity:{value:'Lab'}},ecosystemResearch:{reviewInspectedSources:true}};
 const search=async()=>({model:'fixture',answer:'{"findings":[]}',complete:true,searches:0,citations:[],sources:[],input:100,output:100,reported:null,rawOutput:'fixture'});
 try{await withResearchDiagnostics(operation,async()=>{
  const q=ecosystemSearchQuote(raw,1,'openai',[],['inspected source opportunities']);
  const result=await dispatchEcosystemSearch(raw,1,{approved:true,token:q.token},'openai',search,[],['inspected source opportunities']);
  assert.equal(result.coverage[0].status,'ecosystem_complete');
  assert.equal(result.findings.length,0);assert.ok(researchCommitted(operation)>0);
  const discovery=ecosystemSearchQuote(raw,2,'openai',[],['branded organic and local']);
  const failed=await dispatchEcosystemSearch(raw,2,{approved:true,token:discovery.token},'openai',search,[],['branded organic and local']);
  assert.equal(failed.coverage[0].status,'failed');
 });}finally{if(previous===undefined)delete process.env.OPENAI_API_KEY;else process.env.OPENAI_API_KEY=previous;}
});
