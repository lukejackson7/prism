import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../../scripts/research-fixture.js';
import {measurementCoverage,newMeasurementPlan} from './measurementPlan.js';
import {normalize} from './intelligenceProviders.js';
import {one,rows} from './intelligenceStore.js';
import {renderingVerdict} from './renderValidation.js';
import {crawl} from './audit.js';
import {renderShell} from './crawlBrowser.js';
import {providerConnectivity} from './providerConnectivity.js';

test('real browser detects HTTP 200 content hidden by ancestor CSS',async()=>{
  const page={url:'https://render.example/service/',status:200,headers:{'content-type':'text/html'},body:'<html><head><style>body{opacity:0}</style></head><body><main><h1>Garage door repair</h1><p>Serving Cedar Park homeowners with garage door repairs and installation appointments.</p></main></body></html>'};
  const result=await renderShell(page,Date.now()+15000,async()=>{throw Error('Fixture must not fetch resources');});
  assert.equal(result.validation.visibleCharacters,0);assert.equal(result.validation.mainCharacters,0);assert.equal(result.validation.status,'failed');
});

test('provider metadata checks verify account access without generation or credential disclosure',async t=>{
  process.env.ANTHROPIC_API_KEY='fixture-claude-secret';process.env.GEMINI_API_KEY='fixture-gemini-secret';
  t.after(()=>{delete process.env.ANTHROPIC_API_KEY;delete process.env.GEMINI_API_KEY;});
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    assert.equal(init.method,undefined);assert.equal(init.body,undefined);assert.match(url,/\/models\//);
    return url.includes('anthropic')?Response.json({capabilities:{server_tools:{web_search:{supported:false}}}}):Response.json({supportedGenerationMethods:['generateContent']});
  });
  const claude=await providerConnectivity('claude','fixture');assert.equal(claude.connected,true);assert.equal(claude.compatible,false);
  const gemini=await providerConnectivity('gemini','fixture');assert.equal(gemini.connected,true);assert.equal(gemini.generationSupported,true);
  assert.doesNotMatch(JSON.stringify([claude,gemini]),/fixture-.*-secret/);
});

test('complete, zero, uncertain, partial and historical scoring preserve valid denominators',()=>{
  const obs=['openai','claude','gemini'].flatMap(provider=>Array.from({length:6},(_,i)=>({provider:'API / '+provider,versionId:i,query:'Who should I hire?',recommended:provider==='openai'?1:0,reviewRequired:false})));
  const c=measurementCoverage(obs,({...newMeasurementPlan(),providers:['openai','claude','gemini'] as const} as import('./measurementPlan.js').MeasurementPlan));
  assert.equal(c.planned,18);assert.equal(c.valid,18);assert.equal(c.partial,false);assert.equal(c.percentage,100/3);
  assert.equal(measurementCoverage(obs.map(o=>({...o,recommended:0})),({...newMeasurementPlan(),providers:['openai','claude','gemini'] as const} as import('./measurementPlan.js').MeasurementPlan)).percentage,0);
  const uncertain=measurementCoverage(obs.map(o=>({...o,reviewRequired:true})),({...newMeasurementPlan(),providers:['openai','claude','gemini'] as const} as import('./measurementPlan.js').MeasurementPlan));assert.equal(uncertain.percentage,null);assert.equal(uncertain.valid,0);
  const partial=measurementCoverage(obs.slice(0,7),({...newMeasurementPlan(),providers:['openai','claude','gemini'] as const} as import('./measurementPlan.js').MeasurementPlan));assert.equal(partial.valid,7);assert.equal(partial.partial,true);assert.equal(partial.byProvider[2].percentage,null);
  assert.equal(measurementCoverage(obs.slice(0,6)).historical,true);
});

test('native execution, refusals and payload provenance remain provider specific',()=>{
  const failed=normalize('claude','m',{stop_reason:'end_turn',content:[{type:'web_search_tool_result',content:{type:'web_search_tool_result_error',error_code:'overloaded'}},{type:'text',text:'Unable to search'}]});
  assert.equal(failed.searches,0);assert.match(failed.rawOutput!,/overloaded/);
  const ungrounded=normalize('gemini','m',{candidates:[{finishReason:'STOP',content:{parts:[{text:'An answer'}]}}]});assert.equal(ungrounded.searches,null);
  const refusal=normalize('openai','m',{status:'completed',output:[{type:'web_search_call',status:'completed'},{type:'message',content:[{type:'refusal',refusal:'Declined'},{type:'output_text',text:'Declined'}]}]});assert.equal(refusal.complete,false);
});

test('HTTP 200 source content and failed browser rendering remain independent evidence',async()=>{
  const validation=renderingVerdict({visibleCharacters:0,mainCharacters:0,exposedMarkup:false,errors:[],blockedResources:0});
  assert.equal(validation.status,'failed');assert.equal(renderingVerdict({...validation,blockedResources:1}).status,'inconclusive');
  const url='https://garage.example/cedar-park/';
  const result=await crawl(url,{maxPages:1,delay:0},async target=>({status:200,headers:{'content-type':'text/html'},body:target.endsWith('/robots.txt')?'User-agent: *\nAllow: /':target.endsWith('.xml')?'<urlset><url><loc>'+url+'</loc></url></urlset>':'<title>Service page</title><style>body{opacity:0}</style><main><h1>Garage Doors</h1><p>Garage door service and repair for customers in Cedar Park. Call for scheduling and estimates.</p></main>'}),async resource=>({html:resource.body,validation}));
  assert.equal(result.pages[0].httpAvailable,true);assert.ok(result.pages[0].text.length>60);
  const finding=result.findings.find(f=>f.key==='visual-rendering')!;assert.equal(finding.status,'Confirmed issue');assert.ok(finding.urls.includes(url));assert.match(finding.recommendation,/normal browser/);assert.doesNotMatch(finding.detail,/WordPress|Yoast/);
});

test('turnkey shared 12-observation measurement retains checkpoints, failures and authorized budgets',async()=>{
  const f=await fixture({legacySingleProvider:false});
  try{
    const run=async()=>{const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:20,approved:true});return f.wait(start.id);};
    const settings=await f.call('/intelligence/settings');assert.equal(settings.providers.find((p:any)=>p.provider==='gemini').enabled,false);
    const originalFetch=globalThis.fetch;globalThis.fetch=async(url:any,init?:RequestInit)=>{assert.ok(!String(url).includes('generativelanguage.googleapis.com'),'Paused Gemini must never receive requests');return originalFetch(url,init);};
    const complete=await run();assert.equal(complete.phase,'complete',complete.error);assert.equal(complete.searches.planned,12);assert.equal(f.calls.visibility,12);
    for(const r of complete.results){assert.equal(r.visibility.count,12);assert.equal(r.visibility.recommendationRate,0);assert.equal(r.visibility.measurementCoverage.partial,false);assert.equal(r.visibility.measurementCoverage.coverage,1);assert.equal(r.visibility.byProvider.length,2);}
    const native=rows("SELECT r.provider,s.native_response,s.searches,u.estimated FROM market_runs r JOIN provider_responses s ON s.id=r.id JOIN provider_usage u ON u.run_id=r.id WHERE r.campaign_id=?",complete.groups[0].campaignId);assert.equal(native.length,12);assert.ok(native.every(r=>r.native_response&&r.searches>0&&r.estimated>0));
    const paid=f.calls.visibility;await f.call('/research/'+complete.id+'/authorize',{approved:true,maxBudget:20});await f.wait(complete.id);assert.equal(f.calls.visibility,paid);
    delete process.env.ANTHROPIC_API_KEY;const partial=await run();assert.equal(partial.phase,'partially_complete');assert.equal(partial.searches.planned,12);assert.equal(partial.searches.successful,6);assert.equal(partial.searches.failures.length,6);
    const c=partial.results[0].visibility.measurementCoverage;assert.equal(c.partial,true);assert.equal(c.valid,6);assert.equal(c.byProvider.find((p:any)=>p.provider==='claude').percentage,null);assert.equal(c.percentage,0);
    process.env.ANTHROPIC_API_KEY='fixture-never-live';const before=f.calls.visibility;await f.call('/research/'+partial.id+'/authorize',{approved:true,maxBudget:20});const recovered=await f.wait(partial.id);assert.equal(f.calls.visibility-before,6);assert.equal(recovered.results[0].visibility.count,12);
    const transport=globalThis.fetch;let temporary=true;
    globalThis.fetch=async(url:any,init?:RequestInit)=>{if(temporary&&String(url).includes('api.anthropic.com')){temporary=false;return Response.json({error:{type:'rate_limit_error',message:'Temporary rate limit'}},{status:429,headers:{'retry-after':'0'}});}return transport(url,init);};
    const retried=await run();assert.equal(retried.phase,'complete',retried.error);assert.equal(retried.results[0].visibility.count,12);assert.ok(retried.tasks.some((t:any)=>t.key.endsWith(':claude')&&t.attempts===2));assert.equal(retried.results[0].visibility.measurementCoverage.valid,12);
    const tiny=await f.call('/research',{kind:'analyze',website:'https://tiny.example/',maxBudget:.00001,approved:true});const exhausted=await f.wait(tiny.id);assert.match(exhausted.error,/budget/i);assert.equal(exhausted.committed,0);
    assert.ok(one('SELECT value FROM settings WHERE key=?','measurement.plan.'+complete.groups[0].campaignId));
  }finally{f.close();}
});
