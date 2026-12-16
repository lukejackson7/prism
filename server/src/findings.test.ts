import test from 'node:test';
import assert from 'node:assert/strict';
import {consolidateFindings} from '../../src/findings.js';
import {researchLabel,researchTimestamp,newestResearch} from '../../src/researchLabels.js';
import {optimizationPlan} from './optimization.js';
import {reportHtml,priorityFindings} from './commercialReport.js';
const finding=(url:string,status='Needs review',detail='Review content',key='cases',severity='medium')=>({key,label:key,status,severity,detail,urls:[url],evidence:[{url,excerpt:detail,observedAt:'2026-12-14T17:49:00Z',confidence:'high'}],recommendation:'Review this category'});
test('repeated page findings consolidate without losing evidence, source status or distinct problems',()=>{
 const a=finding('https://example.org/a'),b=finding('https://example.org/b','Needs review','A different problem');
 const input=[a,a,b,finding('https://example.org/c','Pass','Existing content')];
 const [f]=consolidateFindings(input);
 assert.equal(f.status,'Needs review');assert.equal(f.pageCount,2);assert.equal(f.urls.length,3);
 assert.equal(f.details.length,3);assert.equal(f.evidence.length,3);assert.deepEqual(f.recommendations,['Review this category']);
 assert.deepEqual(consolidateFindings([f]),[f]);assert.equal(input.length,4);
 assert.deepEqual(new Set(f.evidence.map((e:any)=>e.excerpt)),new Set(input.flatMap(f=>f.evidence.map(e=>e.excerpt))));
});
test('confirmed page issues dominate passing and uncertain pages without promoting uncertainty',()=>{
 const [f]=consolidateFindings([finding('https://example.org/pass','Pass'),finding('https://example.org/fail','Confirmed issue'),finding('https://example.org/review')]);
 assert.equal(f.status,'Confirmed issue');assert.equal(f.pageCount,1);assert.deepEqual(f.details.map((d:any)=>d.status),['Confirmed issue','Needs review','Pass']);
 assert.equal(consolidateFindings([finding('https://example.org/review')])[0].status,'Needs review');
});
test('status groups precede severity and severity sorts within groups',()=>{
 const input=[finding('https://example.org','Pass','','pass'),finding('https://example.org','Needs review','','review','critical'),finding('https://example.org','Confirmed issue','','low','low'),finding('https://example.org','Confirmed issue','','high','high'),finding('https://example.org','Improvement opportunity','','improve'),finding('https://example.org','Not applicable','','neutral')];
 assert.deepEqual(consolidateFindings(input).map(f=>f.key),['high','low','improve','review','pass','neutral']);
});
test('optimization and report opportunities count distinct supported categories',()=>{
 const input=[finding('https://example.org/a','Confirmed issue','Missing title','title'),finding('https://example.org/b','Confirmed issue','Missing title','title'),finding('https://example.org/c','Pass','A title','title'),finding('https://example.org/d','Improvement opportunity','Improve process','services')];
 const plan=optimizationPlan({findings:input});assert.equal(plan.opportunities.length,2);assert.equal(plan.technicalDeficiencies,1);assert.equal(plan.improvements,1);assert.equal(plan.opportunities[0].key,'services');const title=plan.opportunities.find(o=>o.key==='title')!;assert.equal(title.evidence.length,3);assert.equal(title.pageCount,2);assert.equal(title.materials.length,2);for(const url of ['https://example.org/a','https://example.org/b'])assert.ok(title.materials.some((m:any)=>m.content.includes(url)));
 const observations=input.map(f=>({...f,excerpts:f.evidence.map(e=>e.excerpt)}));assert.equal(priorityFindings(observations).length,2);
 const html=reportHtml({business:'Fixture',website:'https://example.org',date:'2026-12-14',title:'Assessment',summary:'Summary',plan:'Plan',pages:4,technical:70,auditDate:'2026-12-14',visibility:null,count:0,samples:[],findings:observations,limitations:[],delivered:[],competitors:[]});
 assert.equal((html.match(/<h3>title<\/h3>/g)||[]).length,1);for(const f of input)assert.ok(html.includes(f.urls[0]));assert.ok(html.includes('Pass / A title'));
});
test('saved research uses persisted creation time in local time and sorts newest first',()=>{
 assert.equal(researchTimestamp('2026-12-14T17:49:00Z','America/Chicago'),'Dec 14, 2026, 11:49 AM');
 const old={id:'old',kind:'find',industry:'event production',location:'Austin',createdAt:'2026-12-13T17:49:00Z'},recent={...old,id:'new',createdAt:'2026-12-14T17:49:00Z'};
 assert.deepEqual(newestResearch([old,recent]).map(o=>o.id),['new','old']);assert.equal(researchLabel(recent).startsWith('Austin event production'),true);
 assert.notEqual(researchLabel(old),researchLabel(recent));assert.ok(researchLabel({...recent,kind:'analyze',website:'https://www.example.org/path'}).startsWith('example.org'));
 assert.equal(researchTimestamp('invalid'),'Creation date unavailable');
});
