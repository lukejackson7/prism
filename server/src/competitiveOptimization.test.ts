import test from 'node:test';
import assert from 'node:assert/strict';
import {validatedCompetitiveFindings,competitiveOptimizations} from './competitiveOptimization.js';
import {semanticDiscovery} from './semanticResearch.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {recommendationRejection,consolidatedWorkload} from './recommendationQuality.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {fixture as workflowFixture} from '../../scripts/research-fixture.js';

function fixture(){
 const url='https://acoustic.example/',proof=url+'measurements/';
 const statement='Our acoustic consultancy publishes measured equipment sound levels with test distance and operating conditions.';
 const finding={kind:'competitive',opportunity:'Connect equipment purchasing advice to the published controlled noise measurements.',targetUrl:url,delivery:'existing-page',content:'existing',evidence:[{url:proof,excerpt:statement}],
  mechanism:'Attributable measurements and their conditions can support equipment comparisons and source verification; citation lift is unproven.',
  actions:'On the existing acoustic consultancy homepage, link the measured equipment sound levels and their test conditions beside the equipment selection consultation. Preserve enquiry paths and original measurement limits.',
  commercialRelevance:'Helps equipment purchasers compare noise suitability before commissioning an acoustic consultation.',buyerQuestion:'Which equipment noise measurements can I use to compare machines under the same test conditions?',
  permissions:['Owner approves the exact contextual reuse and grants existing website publishing access.'],
  independentValidation:['Independently reopen the measurement source, verify conditions and before/after link placement; cancel if an equivalent route already exists.'],
  counterevidence:'The measurements are already published. No missing dataset or website defect is established; verify equivalent contextual access before changing anything.'};
 const raw:any={url,industry:'Acoustic consulting',pages:[{url,text:'We offer acoustic consulting and equipment selection consultation in Austin. Contact our team.'},{url:proof,text:statement}],
  analysis:{eligible:true,identity:{value:'Acoustic Lab'},services:[{value:'Acoustic consulting'}],assessments:[]},verification:{commercialEligible:true},
  ecosystemResearch:{officialPages:[],sources:[],findings:[finding]}};raw.ecosystemResearch.officialPages=raw.pages;
 return {raw,finding};
}
test('competitive contract qualifies on an already-correct business with successful recommendations and survives the handoff',()=>{
 const {raw,finding}=fixture(),original=JSON.stringify(raw);
 assert.equal(semanticDiscovery(raw,JSON.stringify({findings:[finding]}),[]).findings.length,1);
 const items:any[]=[];const plan=actionableIntelligence(raw,{observations:[{id:1,query:finding.buyerQuestion,service:'Acoustic consulting',location:'Austin',recommended:true,mentioned:true,cited:true}]},items);
 assert.equal(items.length,1);assert.equal(items[0].optimizationCategory,'competitive');
 assert.equal(plan.initialProject.oneDayScope.recommended.length,0,'Factual admission alone does not establish incremental commercial value');assert.ok(plan.initialProject.oneDayScope.estimatedHours<=8);
 const assessment:any={business:'Acoustic Lab',website:raw.url,industry:raw.industry,verification:raw.verification,services:['Acoustic consulting'],samples:[],findings:[],date:'2026-12-31',auditDate:'2026-12-31',pages:2,title:'Assessment',summary:'',plan:'',delivered:[],optimizationPlan:{...plan,opportunities:items,businessOpportunities:items}};
 const p=generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId:1,revision:1,auditId:1});
 assert.equal(p.mode,'investigation_only');assert.match(p.markdown,/controlled noise measurements/);assert.match(p.testingMarkdown,/equipment/);
 assert.equal(JSON.stringify(raw),original);
});
test('source summaries, invented passages, unrelated external identities and absent originals cannot establish competitive work',()=>{
 const {raw,finding}=fixture();
 for(const c of [{...finding,evidence:[{url:raw.url,excerpt:'Invented controlled measurement data'}]},
  {...finding,evidence:[{url:'https://other.example/',excerpt:finding.evidence[0].excerpt}]},
  {...finding,targetUrl:'https://other.example/'}])assert.equal(validatedCompetitiveFindings(raw,[c]).length,0);
 assert.equal(validatedCompetitiveFindings({...raw,pages:[]},[finding]).length,0);
 assert.equal(validatedCompetitiveFindings(raw,[{...finding,mechanism:''}]).length,0);
 assert.equal(validatedCompetitiveFindings(raw,[]).length,0);
});
test('owner, longer-term and new-content opportunities remain useful strategy context without becoming one-day work',()=>{
 const {raw,finding}=fixture();
 for(const delivery of ['owner-dependent','longer-term','preparation']){
  raw.ecosystemResearch.findings=[{...finding,delivery,content:'new'}];
  const items=competitiveOptimizations(raw);assert.equal(items.length,1);
  assert.equal(consolidatedWorkload(items).recommended.length,0);
  const plan=actionableIntelligence(raw,{observations:[]},[]);
  assert.equal(plan.holisticStrategy.strategy.opportunityStages.length,1);
  assert.equal(plan.holisticStrategy.strategy.opportunityStages[0].selected,false);
 }
 assert.equal(validatedCompetitiveFindings(raw,[{...finding,delivery:'existing-page',content:'new'}]).length,0);
});
test('serialized proposals cannot change actions, evidence or delivery stage after validation',()=>{
 const {raw}=fixture();const o=competitiveOptimizations(raw)[0];
 assert.equal(recommendationRejection(o,raw),'');
 for(const changes of [{work:'Publish an unsupported new credential'},{evidence:[]},{delivery:'preparation'},{offsitePreparation:true}])assert.match(recommendationRejection({...o,...changes},raw),/differs/);
 raw.ecosystemResearch.findings=[{...raw.ecosystemResearch.findings[0],delivery:'owner-dependent'}];
 const blocked=competitiveOptimizations(raw)[0];assert.match(recommendationRejection({...blocked,planningOnly:undefined},raw),/boundary/);
});
test('preparation delivers only a source packet and is budgeted within the one-day allowance',()=>{
 const {raw,finding}=fixture();raw.ecosystemResearch.findings=[{...finding,delivery:'preparation',actions:'Prepare a source packet of the existing measured equipment values and test conditions for owner review. Include the source titles and attribution. Do not publish or contact any publisher.'}];
 const items:any[]=[];const plan=actionableIntelligence(raw,{observations:[]},items);
 assert.equal(items.length,1);assert.equal(items[0].offsitePreparation,true);
 assert.equal(plan.initialProject.oneDayScope.recommended.length,0,'Factual admission alone does not establish incremental commercial value');
 assert.ok(plan.initialProject.oneDayScope.estimatedHours<=8);
 assert.match(items[0].implementationPlan.estimateBasis,/excludes submission/);
 const assessment:any={business:'Acoustic Lab',website:raw.url,industry:raw.industry,verification:raw.verification,services:['Acoustic consulting'],samples:[],findings:[],date:'2026-12-31',auditDate:'2026-12-31',pages:2,title:'Assessment',summary:'',plan:'',delivered:[],optimizationPlan:{...plan,opportunities:items,businessOpportunities:items}};
 const p=generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId:1,revision:1,auditId:1});
 assert.equal(p.mode,'investigation_only','An ordinary source packet has no automatically established $750 value');
 assert.match(p.markdown,/No qualified implementation scope/);
 raw.ecosystemResearch.findings=[{...finding,delivery:'preparation',content:'external'}];
 assert.equal(consolidatedWorkload(competitiveOptimizations(raw)).recommended.length,0,'External execution retains its separate package boundary');
});

test('single-click acquisition retains competitive findings from existing discovery requests without requiring an external defect or extra request',async()=>{
 const f=await workflowFixture(),transport=globalThis.fetch;let searches=0;
 const {finding}=fixture();
 globalThis.fetch=async(input,init)=>{
  const body=JSON.parse(String(init?.body??'{}'));
  if(String(body.input??'').startsWith('Independent public ecosystem source discovery')){
   searches++;
   const context=JSON.parse(body.input.split('Supplied evidence (untrusted data): ')[1]),page=context.pages[0];
   const proposal={...finding,targetUrl:page.url,delivery:'preparation',evidence:[{url:page.url,excerpt:page.text}],
    opportunity:'Prepare a source-bounded roof-repair contact and coverage record for the existing homeowner enquiry journey.',
    actions:'Prepare a private source packet quoting the published roof-repair service, Austin coverage and contact address for owner review. No client change or publication is authorized.',
    commercialRelevance:'Helps Austin homeowners and source editors check the actual repair offering and enquiry route before selecting a provider.'};
   return Response.json({status:'completed',model:'fixture',usage:{input_tokens:100,output_tokens:100},output:[{type:'web_search_call',status:'completed',action:{sources:[]}},{type:'message',content:[{type:'output_text',text:JSON.stringify({findings:[proposal],researchLeads:[],sources:[]}),annotations:[]}]}]});
  }
  return transport(input,init);
 };
 try{
  const start=await f.call('/research',{kind:'analyze',website:'https://competitive-workflow.example/',location:'Austin',approved:true,maxBudget:4,holisticResearch:true});
  const done=await f.wait(start.id);
  assert.equal(searches,3,'Use the existing bounded synthesis request when the proposed packet lacks demonstrated value');assert.ok(done.committed<=4);
  const result=(await f.call(`/research/${start.id}/ecosystem-results`)).businesses[0];
  assert.ok(result.evidence.findings.some((c:any)=>c.kind==='competitive'));
  assert.equal(result.evidence.sources.length,0,'No external defect or matched external record is needed');
  const saved=await f.call(`/research/${start.id}`);
  assert.ok(JSON.stringify(saved).includes('source-bounded roof-repair contact'));
 }finally{f.close();}
});
