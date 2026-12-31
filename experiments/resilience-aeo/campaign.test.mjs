import test from 'node:test';
import assert from 'node:assert/strict';
import {measures,summarizeRecords} from './campaign.mjs';

const providers=['openai','claude','gemini'];
const p={settings:{providers,conditions:['raw_original','raw_optimized']},jobs:[{question:'ac',repeat:0,condition:'raw_original'},{question:'ac',repeat:0,condition:'raw_optimized'}]};
const row=(provider,condition,recommended)=>({provider,condition,question:'ac',repeat:0,sources:[{id:'S1',entity:'Resilience'}],score:{valid:true,recommended,claims:0,supportedClaims:0,geographySupported:0,parsed:{answer:'Resilience Heating and Cooling, LLC',claims:[],recommendations:recommended?[{name:'Resilience',sourceIds:['S1']}]:[],unknowns:[]}}});
test('pooled effects exclude pairs missing in any provider without hiding provider-specific results',()=>{
 const rows=providers.flatMap(pr=>[row(pr,'raw_original',false),row(pr,'raw_optimized',true)]);
 let s=summarizeRecords(rows,p);
 assert.equal(s.effects.find(e=>e.provider==='pooledComparable'&&e.metric==='recommendation').deltaPercentagePoints,100);
 assert.equal(s.effects.find(e=>e.provider==='pooledComparable'&&e.metric==='recommendation').questionClusters,1);
 rows.at(-1).score={valid:false};s=summarizeRecords(rows,p);
 assert.equal(s.effects.find(e=>e.provider==='pooledComparable'&&e.metric==='recommendation').pairedObservations,0);
 assert.equal(s.effects.find(e=>e.provider==='openai'&&e.metric==='recommendation').pairedObservations,1);
 assert.equal(s.groups.find(g=>g.provider==='gemini'&&g.condition==='raw_optimized').invalid,1);
});
test('claimless answers are excluded from claim-rate denominator; geographic controls require uncertainty',()=>{
 const r=row('openai','raw_original',false);
 assert.equal(measures(r).unsupportedClaims,null);
 r.question='absent-geo';r.score.appropriateUncertainty=false;
 assert.equal(measures(r).geographicAccuracy,0);
 r.score.appropriateUncertainty=true;
 assert.equal(measures(r).geographicAccuracy,1);
 r.score={valid:false};assert.ok(Object.values(measures(r)).every(x=>x===null));
});
