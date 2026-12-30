import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,evidence} from '../../scripts/research-fixture.js';
import {rows,write} from './intelligenceStore.js';

test('one-click roofing research continues independent questions, uses configured alternatives within budget and never reroutes blocked questions',async()=>{
 const f=await fixture({legacySingleProvider:false,evidenceFor:url=>{
   const e=evidence(url);e.page.text+=' Roof replacement.';
   e.analysis.services.push({value:'Roof replacement',url,excerpt:e.page.text,confidence:'high'});
   return e;
 }});
 const original=globalThis.fetch,attempted=new Map<string,number>();
 let blocked:string|undefined,transient:string|undefined,refused:string|undefined,timedOut:string|undefined,claudeCalls=0,openaiCalls=0;
 globalThis.fetch=async(input,init)=>{
   const b=JSON.parse(String(init?.body??'{}')),prompt=String(b.input??b.messages?.[0]?.content??'');
   if(!prompt.startsWith('Independent public ecosystem source discovery'))return original(input,init);
   const count=(attempted.get(prompt)??0)+1;attempted.set(prompt,count);
   if(String(input).includes('openai')){
     openaiCalls++;
     if(!blocked){blocked=prompt;return Response.json({error:{code:'invalid_response',type:'invalid_request_error',message:'Request blocked.'}},{status:400});}
     if(!transient&&prompt!==blocked){transient=prompt;return Response.json({error:{message:'Fixture service unavailable'}},{status:503,headers:{'retry-after':'60'}});}
     if(!refused&&prompt!==blocked&&prompt!==transient){refused=prompt;return Response.json({status:'completed',model:'fixture',usage:{input_tokens:100,output_tokens:100},output:[{type:'message',content:[{type:'refusal',refusal:'Fixture explicit refusal'}]}]});}
     if(!timedOut&&![blocked,transient,refused].includes(prompt)){timedOut=prompt;return Response.json({error:{message:'Fixture gateway timeout'}},{status:504});}
     if(openaiCalls===5)write("UPDATE intelligence_providers SET enabled=0 WHERE provider='openai'");
     return Response.json({status:'completed',model:'fixture',usage:{input_tokens:100,output_tokens:100},output:[{type:'web_search_call',status:'completed'},{type:'message',content:[{type:'output_text',text:'Mock search completed without admitted business facts',annotations:[]}]}]});
   }
   assert.ok(String(input).includes('anthropic'));claudeCalls++;
   assert.notEqual(prompt,blocked,'Provider block must not be evaded through another provider');assert.notEqual(prompt,refused);assert.notEqual(prompt,timedOut);
   return Response.json({model:'fixture',stop_reason:'end_turn',usage:{input_tokens:100,output_tokens:100},content:[{type:'web_search_tool_result',content:[]},{type:'text',text:'Mock independent source search, no live claims'}]});
 };
 try{
   const created=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin, Texas',count:10,maxBudget:5,approved:true,holisticResearch:true});
   const done=await f.wait(created.id);
   assert.equal(done.counts.verified,10);assert.equal(done.counts.measured,10);
   assert.equal(openaiCalls,5);assert.ok(claudeCalls>1,'Later businesses continue through the configured alternative after the primary provider becomes unavailable');assert.equal(attempted.get(blocked!),1);assert.equal(attempted.get(refused!),1);assert.equal(attempted.get(timedOut!),1);assert.equal(attempted.get(transient!),2);
   assert.ok(done.committed<=5);assert.equal(done.maxBudget,5);
   const runs=rows("SELECT r.id,r.provider,s.status FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.channel='Ecosystem'");
   assert.equal(runs.filter(r=>r.status==='failed').length,4);assert.equal(runs.filter(r=>r.provider==='claude'&&r.status==='ecosystem_complete').length,claudeCalls);
   assert.ok(done.tasks.some((t:any)=>String(t.key).startsWith('ecosystem-dispatch:')&&t.state==='review'));
   assert.ok(done.results.every((r:any)=>r.optimizationPlan.holisticStrategy.ecosystemResearch.dispatchCoverage.length>=2));
 }finally{globalThis.fetch=original;f.close();}
});
