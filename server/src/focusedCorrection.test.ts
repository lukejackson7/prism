import test from 'node:test';
import assert from 'node:assert/strict';
import {serviceCategories,purchasingServiceLabel} from '../../src/serviceCategories.js';
import {conceptEvidence,serviceDetails,supportedComparison,reconcileComparison} from './serviceSemantics.js';
import {independentComparisons} from './comparativeIntelligence.js';
import {competitiveOpportunities,opportunityLines} from './competitiveOpportunities.js';
import {opportunitiesHtml} from './opportunityPresentation.js';
import {allocatePurchasingQuestions} from './purchasingIntelligence.js';
import {customerQuestions,prepareGeneratedQuestions} from './customerQuestions.js';

test('itemized scope and bundled parts/labor do not establish itemized parts-and-labor pricing',()=>{
  assert.equal(conceptEvidence('Our repairs include a two-year parts and labor warranty.','pricing').length,0);
  assert.ok(conceptEvidence('Our itemized pricing separates parts and labor costs.','pricing').length);
  const target={url:'https://target.example/',excerpt:'We provide written pool repair estimates before work begins.'};
  const detail=serviceDetails.estimate.find(d=>d.label==='itemized parts and labor')!;
  const negative=['We provide an itemized scope of work with a written estimate.',
    'Our written estimate includes parts and labor.',
    'Our itemized quote lists tasks, materials, exclusions and project timelines.',
    'We provide a written itemized scope for parts and labor installation.',
    'Our written estimate has an itemized scope covering parts and labor costs.',
    'Our written estimate has an itemized scope of work for parts and labor and the total project cost.'];
  const positive=['Our written estimate itemizes parts and labor costs.',
    'Our written quote provides separate prices for parts and labor.',
    'Our written estimate lists parts and labor charges separately.'];
  for(const excerpt of [...negative,...positive]){
    const supported=positive.includes(excerpt),c={feature:'estimate',semanticStatus:'needs_detail',missingDetails:[detail.label],targetEvidence:[target],competitorEvidence:[{url:'https://peer.example/',excerpt}]};
    assert.equal(detail.pattern.test(excerpt),supported,excerpt);
    assert.equal(supportedComparison(c),supported,excerpt);
    assert.equal(!!reconcileComparison(c,[target]),supported,excerpt);
    const raw={pages:[{url:target.url,text:target.excerpt}],analysis:{services:[{value:'pool repair'}]}};
    const comparisons=independentComparisons(raw,[{pages:[{url:'https://peer.example/',text:'We offer pool repair. '+excerpt}]}],'Peer');
    assert.equal(comparisons.some(c=>c.missingDetails.includes(detail.label)),supported,excerpt);
  }
});

test('mixed providers report each recommendation and citation without blanket omission',()=>{
  const url='https://target.example/services',query='Which pool equipment repair providers should I contact in Austin, Texas?';
  const excerpt='We repair pool equipment in Austin, Texas. Request pool equipment repair through our contact form.';
  const raw={url:'https://target.example/',industry:'pool care',pages:[{url,text:excerpt}],analysis:{services:[{value:'pool equipment repair',url,excerpt}],areas:[{value:'Austin, Texas',url,excerpt}]}};
  const base={query,service:'pool equipment repair',location:'Austin, Texas',recommendationEligible:true,reviewRequired:false};
  const observations=[{...base,id:1,provider:'API / openai',recommended:1,mentioned:1,cited:0,answer:'Contact Target Pools.'},
    {...base,id:2,provider:'API / claude',recommended:0,mentioned:0,citations:['https://target.example/services'],answer:'Providers to compare:\n- **Peer Pools** — Pool repair. [Repair](https://peer.example/services/pool-repair/)'}];
  const engine=competitiveOpportunities(raw,{observations});
  assert.equal(engine.opportunities.length,1);assert.deepEqual(engine.opportunities[0].responseIds,[2]);
  const html=opportunitiesHtml(engine),lines=opportunityLines(engine).join('\n');
  for(const text of [html,lines]){
    assert.match(text,/openai.*response 1.*recommended.*mentioned.*website not cited/);
    assert.match(text,/claude.*response 2.*not recommended.*not mentioned.*website cited/);
    assert.doesNotMatch(text,/business (?:was )?absent/i);
  }
});

test('new questions normalize labels, reject marketing and ambiguous labels, and keep industry context',()=>{
  for(const label of ['Our trusted team','Quality comfort solutions','Professional services','Repairs','Installation','Professional home repair','Highly knowledgeable HVAC team'])assert.equal(purchasingServiceLabel(label),undefined,label);
  assert.equal(purchasingServiceLabel('  Heater   Repair  '),'Heater Repair');
  assert.equal(purchasingServiceLabel('Indoor air quality testing'),'Indoor air quality testing');
  assert.deepEqual(serviceCategories([{value:'  Heater   Repair  '}]),['Heater Repair']);
  for(const industry of ['HVAC','pool care']){
    const service='Heater Repair',claim={value:service,url:'https://target.example/services',excerpt:`We provide heater repair for ${industry} in Austin, Texas.`};
    const questions=customerQuestions(industry,'Austin, Texas'),before=JSON.stringify(questions);
    const result=allocatePurchasingQuestions(industry,'Austin, Texas',questions,[{id:1,services:[claim]}]);
    const specialty=result.questions.find(q=>q.service===service)!;assert.ok(specialty);
    assert.ok(specialty.query.includes(industry));assert.equal(result.questions.length,10);
    assert.equal(result.questions.filter(q=>q.intendedPurpose==='provider_selection').length,6);
    assert.equal(JSON.stringify(questions),before);
    const generated=questions.map(q=>({...q,rationale:'Buying decision'}));
    generated[0]={...generated[0],service,query:'Which heater repair providers should I contact in Austin, Texas?'};
    const repaired=prepareGeneratedQuestions('Austin, Texas',generated,industry);
    assert.ok(repaired.questions.every(q=>q.query.includes(industry)));
    assert.equal(repaired.questions.length,10);
  }
});
