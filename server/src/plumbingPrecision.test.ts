import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from './app.js';
import {plumbingPrecisionReplay} from '../../scripts/plumbing-precision-fixture.js';
import {ecosystemPlan,sourceRelevance,prioritizeSources} from './ecosystemResearch.js';
import {extractClaims} from './ecosystemClaims.js';
import {primaryServiceRelevant} from './interventionTargeting.js';
import {consolidateProjects,recommendationRejection} from './recommendationQuality.js';

test('saved Austin operation: all ten targets, publisher exclusion, report #34 and bounded commercial scopes',()=>{
 createApp(async()=>{throw Error('Offline crawl blocked');},async()=>{throw Error('Offline discovery blocked');});
 const result=plumbingPrecisionReplay();
 assert.ok(result.afterQueries<result.beforeQueries/2);
 assert.ok(result.results.every((r:any)=>r.after.proactive.length===0),'No automatic fact-relocation projects');
});

const raw={url:'https://target.example/',industry:'Plumbing',researchLocation:'Austin, Texas',analysis:{identity:{value:'Target Plumbing'},services:[{value:'Plumbing'}],areas:[{value:'Austin'}]}};
test('preinspection rejects unrelated geography, other businesses and generic indexes without filling the cap',()=>{
 const urls=['https://directory.example/tx/austin/target-plumbing','https://directory.example/texas/corpus-christi/target-plumbing','https://directory.example/us/mo/marionville/plumbers','https://otherplumber.example/austin','https://contractorlicenseindex.com/permits/tx/austin/'];
 const selected=prioritizeSources(raw,urls.map(url=>({url,key:url})));
 assert.deepEqual(selected.map(s=>s.url),[urls[0]]);
 assert.ok(!sourceRelevance(raw,{url:urls[3],query:'Target Plumbing Austin'}).eligible);
 assert.ok(ecosystemPlan(raw).questions.every(q=>q.query.includes('"Target Plumbing"')));
});
test('nested listing subjects retain their facts while publisher contacts, schema and review claims are withheld',()=>{
 const claims=extractClaims([{url:'https://directory.example/target-plumbing',text:'Target Plumbing. Phone: 512-555-0100\nCustomer Reviews Phone: 512-555-9999\nDirectory. Phone: 800-555-9999',structuredData:[{'@graph':[{'@type':'WebPage',mainEntity:{'@type':'Plumber',name:'Target Plumbing',telephone:'512-555-0100'}},{'@type':'Organization',name:'Directory',telephone:'800-555-9999',areaServed:['US','CA']}]}]}],'external source',raw);
 assert.ok(claims.some(c=>c.field==='phone'&&c.value==='512-555-0100'));
 assert.ok(!claims.some(c=>/9999|Directory|\["US"/.test(c.value)));
});
test('primary page relevance excludes shared navigation, footer and generic reviews while preserving real multi-service pages',()=>{
 const unrelated={url:raw.url+'hvac/filter',title:'HVAC Filter Replacement',headings:[{level:'h1',text:'HVAC Filter Replacement'}],text:'Plumbing Services HVAC Filter Replacement We replace air filters. What Our Customers Are Saying They repaired my plumbing. Complete List of Home Services Plumbing repairs and installation.'};
 assert.equal(primaryServiceRelevant(raw,unrelated),false);
 const relevant={url:raw.url+'services',title:'Commercial Services',text:'We provide commercial plumbing and HVAC services for Austin schools and medical buildings.'};
 assert.equal(primaryServiceRelevant(raw,relevant),true);
 assert.match(recommendationRejection({key:'services',affectedUrls:[raw.url+'uninspected'],work:'Clarify the service route',evidence:[{url:relevant.url,excerpt:relevant.text}]},{...raw,pages:[relevant]}),/primary page/);
});
test('overlapping interventions form one transitive project and retain each acceptance check',()=>{
 const p=consolidateProjects([{pages:['a'],work:'scope',validation:['check scope']},{pages:['b'],work:'route',validation:['check route']},{pages:['a','b'],work:'links',validation:['check links']}]);
 assert.equal(p.length,1);assert.equal(p[0].validation.length,3);assert.deepEqual(new Set(p[0].pages),new Set(['a','b']));
});
