import test from 'node:test';
import assert from 'node:assert/strict';
import {holisticStrategy,proactiveSupport} from './holisticStrategy.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {validatedAssessment} from './assessmentAccuracy.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {qualifiedProposal} from './clientReports.js';
import type {Assessment} from './commercialReport.js';
import {interventionTargets} from './interventionTargeting.js';
import {commercialQualification,recommendationRejection,maintenanceOnly} from './recommendationQuality.js';

function fixture(){
 const url='https://pools.example/',service=url+'pool-equipment-repair/',proof=url+'commercial/';
 const scope='Pool equipment repair for pumps and heaters in Austin. Request an equipment assessment by phone.';
 const detail='Our pool equipment repair supports apartment communities in Austin with documented equipment service records.';
 const claim=(value:string,page:string,excerpt:string)=>({value,url:page,excerpt,confidence:'high'});
 const raw={url,industry:'Pool care',pages:[{url:service,text:scope,headings:[{text:'Pool Equipment Repair'}],links:[]},{url:proof,text:detail,headings:[{text:'Apartment communities'}],links:[]}],analysis:{eligible:true,identity:claim('Example Pools',url,'Example Pools'),services:[claim('Pool equipment repair',service,scope)],areas:[claim('Austin',service,scope)],customers:[claim('apartment communities',proof,detail)],differentiators:[],contacts:[],assessments:[]},verification:{commercialEligible:true}};
 const visibility={count:1,observations:[{id:1,query:'Which pool equipment repair providers should apartment managers compare in Austin?',service:'Pool equipment repair',location:'Austin',recommended:false,mentioned:false,cited:false,provider:'Fixture',model:'fixture',channel:'API',configuration:'frozen',eligibility:{eligible:true}}]};
 return {raw,visibility};
}

test('verified proactive capability reuse qualifies without a website defect and survives report/prompt revalidation',()=>{
 const {raw,visibility}=fixture(),original=JSON.stringify(raw),items:any[]=[];
 const plan=actionableIntelligence(raw,visibility,items);
 assert.equal(items.length,1);assert.equal(items[0].optimizationCategory,'competitive');
 assert.equal(plan.prospectAssessment.decision,'Ready to pitch');assert.equal(plan.initialProject.oneDayScope.eligible,true);
 assert.ok(plan.initialProject.oneDayScope.estimatedHours<=8);
 const a={business:'Example Pools',website:raw.url,industry:raw.industry,verification:raw.verification,services:['Pool equipment repair'],samples:[],findings:[],date:'2026-12-26',auditDate:'2026-12-26',pages:2,technical:100,title:'Assessment',summary:'',plan:'',counts:{},delivered:[],optimizationPlan:{opportunities:items,businessOpportunities:items,...plan}} as unknown as Assessment;
 assert.equal(validatedAssessment(a,raw.pages).optimizationPlan?.businessOpportunities?.length,1);
 assert.equal(qualifiedProposal(a),true);
 plan.holisticStrategy.ownerQuestions.push({page:'https://pools.example/private?token=fake-private-query',question:'API_KEY=sk-fake-sensitive-value',ask:'Owner question',unlocks:'Source review'});
 const prompt=generateImplementationPrompt({assessment:a,analysis:raw.analysis,pages:raw.pages,reportId:1,revision:1,auditId:1});
 assert.equal(prompt.mode,'implementation');assert.match(prompt.markdown,/apartment communities/);assert.match(prompt.markdown,/cancel if already equivalent/i);
 assert.doesNotMatch(prompt.markdown,/sk-fake-sensitive-value|fake-private-query/);
 assert.equal(JSON.stringify(raw),original);
});

test('already accessible facts, unsupported claims and unrelated specialties produce no proactive paid work',()=>{
 for(const mode of ['already-present','ungrounded','unrelated','unverified','generic-customer','cosmetic-history']){
   const {raw,visibility}=fixture();
   if(mode==='already-present')raw.pages[0].text+=' Supports apartment communities.';
   if(mode==='ungrounded')raw.analysis.customers[0].excerpt='Invented service claim';
   if(mode==='unrelated'){raw.pages[1].text='We offer lawn mowing for apartment communities.';raw.analysis.customers[0].excerpt=raw.pages[1].text;}
   if(mode==='unverified')raw.analysis.customers[0].confidence='medium';
   if(mode==='generic-customer'){raw.analysis.customers[0].value='residential and commercial customers';raw.analysis.customers[0].excerpt=raw.pages[1].text='Our pool equipment repair supports residential and commercial customers in Austin with equipment service records.';}
   if(mode==='cosmetic-history'){raw.analysis.customers[0].value='Founded in 2006';raw.analysis.customers[0].excerpt=raw.pages[1].text='Founded in 2006, our pool equipment repair company serves apartment communities in Austin with equipment service records.';}
   const h=holisticStrategy(raw,visibility);assert.equal(h.opportunities.length,0,mode);
   assert.ok(h.ownerQuestions.length>0,mode);
 }
});

test('proactive scope is withheld if original evidence disappears or current page already carries the fact',()=>{
 const {raw,visibility}=fixture(),o=holisticStrategy(raw,visibility).opportunities[0];assert.ok(o);
 assert.equal(proactiveSupport(o,raw.pages),true);assert.equal(proactiveSupport(o,[]),false);
 raw.pages[0].text+=' apartment communities';assert.equal(proactiveSupport(o,raw.pages),false);
});

test('uncertain and out-of-scope questions cannot unlock proactive work; coverage stays unknown',()=>{
 const {raw,visibility}=fixture();
 assert.equal(holisticStrategy(raw,{observations:visibility.observations.map(o=>({...o,reviewRequired:true}))}).opportunities.length,0);
 assert.equal(holisticStrategy(raw,{observations:visibility.observations.map(o=>({...o,eligibility:{eligible:false}}))}).opportunities.length,0);
 const h=holisticStrategy({...raw,pages:[],analysis:{}},{observations:[]});
 assert.ok(h.coverage.every(c=>c.status==='Not assessed'));assert.equal(h.researchBudget.additionalRequests,0);
 assert.match(h.diagnosis.missingInformation.at(-1)!.detail,/No missing listing/);
});

test('known neighboring-town pages cannot become the primary target for a different market',()=>{
 const {raw,visibility}=fixture();
 const town={url:raw.url+'pool-service-buda/',text:'Pool equipment repair in Buda. We repair pool pumps and heaters. Request an equipment assessment in Buda.',headings:[{text:'Pool equipment repair in Buda'}],links:[]};
 raw.pages=[town];raw.analysis.areas.push({value:'Buda',url:town.url,excerpt:town.text,confidence:'high'});
 assert.equal(interventionTargets(raw,visibility.observations[0]).length,0);
 assert.equal(interventionTargets(raw,{...visibility.observations[0],location:'Buda'}).length,1);
});

test('saved pool no-op, whitespace-only and masked-email findings cannot independently qualify paid scope',()=>{
 const evidence=[{url:'https://example.test/contact',excerpt:'This static form opens your email app addressed to [email protected].'}];
 const noOp={key:'identity-consistency',status:'Improvement opportunity',problem:'No direct identity conflict is evident.',work:'No identity correction is evidenced. Maintain the same business name.',evidence};
 assert.match(recommendationRejection(noOp,{}),/No substantive change/);
 const masked={...noOp,problem:'The form recipient conflicts with the official contact.',work:'Update the form recipient to the correct contact.'};
 assert.match(recommendationRejection(masked,{}),/Masked or unavailable/);
 const spacing={key:'clarity',problem:'A heading lacks a space.',work:'Correct the heading spacing.',evidence,status:'Improvement opportunity',confidence:'high'};
 assert.equal(maintenanceOnly(spacing),true);assert.equal(commercialQualification([spacing],true).suitable,false);
 const generic={...spacing,problem:'Generic local marketing claims.',work:'Review generic community descriptions and replace with verified service details.'};
 assert.equal(maintenanceOnly(generic),true);assert.equal(commercialQualification([generic],true).suitable,false);
});
