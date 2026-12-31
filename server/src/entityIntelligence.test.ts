import test from 'node:test';
import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import {EntityResearch} from '../../src/components/BusinessIntelligence.js';
import {entityResearchAgenda,interventionDossier} from './entityIntelligence.js';
import {ecosystemPlan} from './ecosystemResearch.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {corroborationLinks} from './holisticStrategy.js';
import type {Assessment} from './commercialReport.js';

const website='https://lab.example/';
function fixture(){
 const excerpt='Our acoustic laboratory publishes a measured equipment noise dataset with documented sampling methods.';
 const value='measured equipment noise dataset';
 return {url:website,industry:'Acoustic consulting',pages:[{url:website,text:excerpt}],analysis:{identity:{value:'Example Acoustic Lab'},services:[{value:'Acoustic consulting'}],researchLeads:[{dimension:'original',subject:value,rationale:'Documented noise measurements can inform a machinery buyer about acoustic suitability.',buyerQuestion:'What equipment noise levels should a purchaser expect?',query:'Example Acoustic Lab measured equipment noise dataset publication',evidence:[{url:website,excerpt}]}],differentiators:[{value,excerpt,url:website,confidence:'high'}]}};
}
test('original evidence searches adapt to grounded business facts and do not manufacture work',()=>{
 const raw=fixture(),before=JSON.stringify(raw),p=ecosystemPlan(raw);
 assert.ok(p.questions.some(q=>q.kind==='original evidence and publication'&&q.query.includes('measured equipment noise dataset')));
 assert.equal(JSON.stringify(raw),before);
 for(const modified of [{...raw,pages:[]},{...raw,analysis:{...raw.analysis,researchLeads:[]}}]){
   assert.equal(ecosystemPlan(modified).questions.some(q=>q.kind==='original evidence and publication'),false);
   assert.equal(entityResearchAgenda(modified,{}).researchLeads.length,0);
 }
 const plan=actionableIntelligence(raw,{},[]);
 assert.equal(plan.confirmedImplementationOpportunities.length,0);
 assert.equal(plan.holisticStrategy.researchAgenda.researchLeads.length,1);
 assert.equal(plan.initialProject.oneDayScope.eligible,false);
});
test('provider source observations retain response attribution without claiming hidden sources or independent authority',()=>{
 const visibility={observations:[{id:11,provider:'Fixture',model:'frozen',date:'2026-12-30',query:'Which lab can measure machinery noise?',location:'Austin',service:'Acoustic consulting',
   citations:['https://publisher.example/profile'],retrieval:{sources:[{url:website}]}},{id:12,provider:'Other',query:'Noise testing?',reviewRequired:true}],
   observedCompetitors:[{name:'Another Lab',url:'https://other.example/',responseId:11}]};
 const agenda=entityResearchAgenda(fixture(),visibility);
 assert.equal(agenda.providerSources[0].sources.length,2);
 assert.equal(agenda.providerSources[0].competitors[0].name,'Another Lab');
 assert.match(agenda.providerSources[0].sources[1].relationship,/independence unverified/);
 assert.equal(agenda.providerSources[1].sources.length,0);
 assert.equal(agenda.providerSources[1].reviewRequired,true);
 const html=renderToStaticMarkup(createElement(EntityResearch,{plan:{holisticStrategy:{researchAgenda:agenda}}}));
 assert.match(html,/publisher.example\/profile/);assert.match(html,/response 11/);assert.match(html,/retrieval remains unknown/);
});
test('research agenda survives investigation-only handoff without promoting leads to paid scope and redacts private data',()=>{
 const raw=fixture(),plan=actionableIntelligence(raw,{},[]);
 plan.holisticStrategy.researchAgenda.researchLeads[0].requiredPermissions.push('api_key=sk-private-test-value');
 const a={business:'Example Acoustic Lab',website,industry:raw.industry,services:[],samples:[],findings:[],date:'2026-12-30',optimizationPlan:{...plan,opportunities:[],businessOpportunities:[]}} as unknown as Assessment;
 const result=generateImplementationPrompt({assessment:a,pages:raw.pages,analysis:raw.analysis,reportId:1,revision:1,auditId:1});
 assert.equal(result.mode,'investigation_only');
 for(const text of [result.markdown,result.testingMarkdown]){
   assert.match(text,/measured equipment noise dataset/);assert.match(text,/research dimensions|Research dimension/);
   assert.match(text,/one-day/);assert.match(text,/No assessment-supported task selected/);
   assert.doesNotMatch(text,/sk-private-test-value/);
 }
});
test('intervention dossier carries commercial uncertainty and independent factual and outcome checks',()=>{
 const d=interventionDossier({problem:'Wrong inquiry route on exact existing profile',work:'Correct the approved contact field',evidence:[{url:'https://platform.example/profile',excerpt:'Phone: old number'}],why:'Reduce entity ambiguity',required:['Authorized profile access'],independentAcceptance:['Reopen final public record.']});
 assert.equal(d.requiredPermissions[0],'Authorized profile access');assert.equal(d.supportingEvidence.length,1);
 assert.match(d.expectedCommercialRelevance,/unverified/);assert.match(d.independentValidation.join(' '),/separate checker/i);
 assert.match(d.outcomeValidation,/confounders/);
});

test('corroboration derives from business evidence across issuers and cancels existing verification routes',()=>{
 const url='https://heating.example/',page=url+'heating-repair/',record='https://credential.example/records/example-heating';
 const text='We provide heating repair in Austin. North Star Institute certified contractor. Call to request heating repair.';
 const raw={url,industry:'HVAC',pages:[{url:page,text,headings:[{text:'Heating repair'}],links:[],externalLinks:[]}],
   analysis:{services:[{value:'Heating repair'}],differentiators:[{value:'North Star Institute certified contractor',url:page,excerpt:text,confidence:'high'}]},
   ecosystemResearch:{sources:[{url:record,status:'inspected',identity:'matched',recordRole:'original issuer',passages:[{url:record,excerpt:'Example Heating holds North Star Institute certification.'}]}]}};
 const candidates=corroborationLinks(raw);assert.equal(candidates.length,1);
 assert.match(candidates[0].work,/North Star Institute/);assert.match(candidates[0].work,/visible descriptive link/);
 assert.match(candidates[0].limitations.join(' '),/not proof of issuer authority/);
 assert.equal(corroborationLinks({...raw,ecosystemResearch:{sources:[{...raw.ecosystemResearch.sources[0],recordRole:'business-authored review profile'}]}}).length,0);
 assert.equal(corroborationLinks({...raw,pages:[{...raw.pages[0],externalLinks:[record]}]}).length,0);
 assert.equal(corroborationLinks({...raw,ecosystemResearch:{sources:[{...raw.ecosystemResearch.sources[0],identity:'unresolved'}]}}).length,0);
 assert.equal(corroborationLinks({...raw,ecosystemResearch:{sources:[{...raw.ecosystemResearch.sources[0],passages:[{url:record,excerpt:'Example Heating North Star Institute certification expired.'}]}]}}).length,0);
});
