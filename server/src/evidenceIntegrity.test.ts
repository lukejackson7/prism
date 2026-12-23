import {test} from 'node:test';
import assert from 'node:assert/strict';
import {projectBusinessData} from './researchEvidence.js';
import {inlineReferences} from './retrievalEvidence.js';
test('preserves service areas and deeply nested offers within a shared budget',()=>{
 const input=[{'@type':'LocalBusiness',areaServed:Array.from({length:23},(_,i)=>({name:'Area '+i})),hasOfferCatalog:{'@type':'OfferCatalog',itemListElement:Array.from({length:10},(_,i)=>({'@type':'Offer',itemOffered:{'@type':'Service',name:'Service '+i}}))}}];
 const p=projectBusinessData(input);const data=p.data as any[];
 assert.equal(data[0].areaServed.length,23);
 assert.equal(data[0].hasOfferCatalog.itemListElement[9].itemOffered.name,'Service 9');
 assert.equal(p.projection.complete,true);
});
test('records bounded and sanitized evidence as incomplete',()=>{
 const p=projectBusinessData(Array.from({length:5000},()=>({name:'Example'})));
 assert.equal(p.projection.complete,false);assert.ok(p.projection.nodes<=4000);
 assert.equal(projectBusinessData({name:'Example',password:'secret'}).projection.complete,false);
});
test('inline links retain their claim passage',()=>{
 const refs=inlineReferences('Compare [Example](https://example.com/service).');
 assert.equal(refs[0].url,'https://example.com/service');assert.match(refs[0].claim,/Compare/);
});
