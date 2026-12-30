import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {competitiveOpportunities,opportunityLines} from './competitiveOpportunities.js';
import {interventionTargets} from './interventionTargeting.js';
import {freezeMeasurement,compareFrozenMeasurement} from './matchedResearch.js';
import {opportunitiesHtml} from './opportunityPresentation.js';
import {replayPhase2} from './phase2Replay.js';

test('target service, buying intent and geography; reject unrelated or unsupported pages',()=>{
  const raw={url:'https://test.example/',industry:'HVAC',analysis:{areas:[{value:'Austin, Texas'}]},pages:[
    {url:'https://test.example/attic-insulation-services/',text:'Our insulation improves energy efficiency in Austin.'},
    {url:'https://test.example/services/ac-repair/',text:'Our air conditioning repair service in Austin restores cooling.'},
    {url:'https://test.example/service-area/',text:'We serve Austin and surrounding neighborhoods with heating and cooling.'},
    {url:'https://test.example/about/',text:'Our licensed HVAC team has 20 years of experience in Austin.'}]};
  const obs={service:'HVAC',location:'Austin, Texas',query:'Which residential HVAC providers should I contact?'};
  assert.equal(interventionTargets(raw,obs)[0].url,raw.pages[1].url);
  assert.equal(interventionTargets(raw,{...obs,query:'Which providers offer neighborhood coverage?'})[0].url,raw.pages[2].url);
  assert.equal(interventionTargets(raw,{...obs,query:'Compare documented experience'})[0].url,raw.pages[3].url);
  assert.deepEqual(interventionTargets({...raw,pages:[raw.pages[0]]},obs),[]);
  assert.deepEqual(interventionTargets({...raw,analysis:{areas:[]},pages:[{url:raw.pages[1].url,text:'Air conditioning repair services in Dallas.'}]},obs),[]);
  assert.deepEqual(interventionTargets(raw,{...obs,service:'pool equipment repair'}),[]);
  assert.deepEqual(interventionTargets({...raw,pages:[{url:raw.pages[1].url,text:'We do not offer HVAC repair or cooling services in Austin.'}]},obs),[]);
});

test('all saved businesses produce identical work and revisions after crawl reorder; client projection retains internal evidence',()=>{
  const fixture=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/integrity-replay.json.gz')).toString());
  const records=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/phase2-answers.json.gz')).toString()).records;
  for(const b of fixture.businesses){
    const observations=records.filter((r:any)=>b.auditId===643?[647,650].includes(r.id):r.id>=681);
    const raw={...b.raw,industry:b.industry},a=competitiveOpportunities(raw,{observations}),reverse=competitiveOpportunities({...raw,pages:[...raw.pages].reverse()},{observations});
    assert.deepEqual(a,reverse,b.business_name);
    for(const o of a.opportunities)assert.ok(o.targetingEvidence.every((p:any)=>p.passages.length));
  }
  for(const b of replayPhase2().businesses){
    const before=JSON.stringify(b.engine),html=opportunitiesHtml(b.engine);
    for(const o of b.engine.opportunities){assert.ok(!html.includes(o.revision));assert.ok(!html.includes(o.id));}
    assert.doesNotMatch(html,/Permissions\/resources|Future measurement|experimental_hypothesis|responseIds|Customer evidence:|independent testing/i);
    if(b.engine.opportunities.length)assert.match(opportunityLines(b.engine).join('\n'),/Future measurement/);
    assert.equal(JSON.stringify(b.engine),before);
    const targets=b.engine.opportunities.flatMap((o:any)=>o.affectedPages);
    assert.ok(!targets.some((url:string)=>/attic-insulation|ductless-mini-split|service-areas\/manor/.test(url)),b.name);
    if(b.auditId===643)assert.deepEqual([...new Set(targets)].sort(),['https://www.bluepremierpools.com/contact','https://www.bluepremierpools.com/services']);
    if(b.auditId===645)assert.equal(targets.length,0);
    if(b.auditId===79){
      assert.ok(!targets.includes('https://www.alamoaustinair.com/service-area/'),'A city list and branded title alone do not establish service relevance in primary content');
      const mixed=b.engine.opportunities.find((o:any)=>o.responseIds.includes(687))!;
      assert.deepEqual(mixed.responseIds,[687]);
      assert.equal(mixed.outcomes.find((r:any)=>r.responseId===687).recommended,false);
      const claude=mixed.outcomes.find((r:any)=>r.responseId===688);
      assert.equal(claude.recommended,true);assert.equal(claude.cited,true);
      assert.match(html,/claude, response 688: recommended; mentioned; website cited/);
      assert.doesNotMatch(html,/business was absent from the saved answers/i);
    }
    if(b.auditId===671)assert.ok(!b.engine.opportunities.some((o:any)=>/neighborhood coverage/.test(o.question)));
  }
});

test('measurement freezing cannot claim independent completion from paths or the same normalized identity',()=>{
  const evidence={implementationEvidence:'records/diff.json',independentCompletionEvidence:'records/review.json',liveAt:'2026-12-23T12:00:00Z'};
  for(const identities of [{},{implementer:'Alice'},{implementer:'Alice',independentReviewer:'  ALICE  '},{implementer:'  ',independentReviewer:'Bob'}]){
    assert.equal(freezeMeasurement([],{...evidence,...identities}).implementationStatus,'not_independently_recorded');
  }
  assert.equal(freezeMeasurement([],{...evidence,implementer:'Alice',independentReviewer:'Bob'}).implementationStatus,'independently_recorded');
  const legacy={...freezeMeasurement([],evidence),implementationStatus:'independently_recorded'};
  assert.equal(compareFrozenMeasurement(legacy,[]).implementationStatus,'not_independently_recorded');
});
