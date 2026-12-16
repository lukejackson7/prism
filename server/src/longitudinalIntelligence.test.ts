import test from 'node:test';
import assert from 'node:assert/strict';
import {compareSamples} from './commercial.js';
import type {Sample} from './commercialReport.js';
const sample=(extra:Partial<Sample>={}):Sample=>({provider:'openai',model:'fixture',configuration:'saved-config',prompt:'Who provides repairs?',source:'API',
  date:'2026-12-14',mentioned:false,recommended:false,cited:false,excerpt:'',urls:[],...extra});
test('historical comparisons require fresh matching configuration and retain uncertain denominators',()=>{
  const before=[sample({recommended:true}),sample({reviewRequired:true})];
  const after=[sample({date:'2026-12-16'}),sample({date:'2026-12-16',reviewRequired:true})];
  const [comparison]=compareSamples(before,after);
  assert.equal(comparison.before.recommendationDenominator,1);assert.equal(comparison.after.recommendationDenominator,1);
  assert.equal(comparison.recommendationChange,-1);assert.match(comparison.interpretation,/Sampling variation/);
  for(const changed of [{model:'new-model'},{configuration:'new-config'},{prompt:'New question'},{source:'Consumer'},{date:'2026-12-14'}]){
    assert.equal(compareSamples(before,[sample(changed)]).length,0);
  }
  assert.equal(compareSamples([sample({model:'Undisclosed'})],[sample({model:'Undisclosed',date:'2026-12-16'})]).length,0);
  assert.equal(compareSamples([sample({reviewRequired:true})],after)[0].recommendationChange,null);
});
