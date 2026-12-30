import assert from 'node:assert/strict';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {createApp} from '../server/src/app.js';
import {discoverBusinesses} from '../server/src/discovery.js';
import {requestSearch} from '../server/src/intelligenceProviders.js';
import {inspectPage} from '../server/src/crawlEvidence.js';
import {db} from '../server/src/db.js';
import {write,one} from '../server/src/intelligenceStore.js';
const keys=['services','locations','projects','cases','questions','expertise','identity-consistency','clarity','accessibility','structured-data','internal-linking'];
export function evidence(url:string){
 const name='Fixture '+new URL(url).hostname.split('.')[0],text=`${name}. Roof repair. Serving Austin, Texas homeowners. public@example.com`;
 const claim=(value:string)=>({value,url,excerpt:text,confidence:'high'});
 const page=inspectPage(url,{status:200,headers:{},body:''},`<title>${name}</title><h1>${name}</h1><p>${text}</p>`,false);
 const analysis={identity:claim(name),services:[claim('Roof repair')],areas:[claim('Austin, Texas')],customers:[],contacts:[claim('public@example.com')],differentiators:[],conflicts:[],assessments:keys.map(key=>({key,status:key==='services'?'Improvement opportunity':'Insufficient evidence',problem:'The service page does not explain the next step.',why:'Customers need a request process.',work:'Add the supported contact address next to the service information.',difficulty:'Low',priority:'High',confidence:'high',evidence:[{url,excerpt:text}],required:['CMS access'],materials:[{kind:'service content',content:'Contact public@example.com to ask about roof repair.'}]}))};
 return {name,page,analysis};
}
export async function fixture(options:{legacySingleProvider?:boolean;evidenceFor?:(url:string)=>ReturnType<typeof evidence>;uniqueBatches?:boolean;customerQuestions?:unknown[]}={}){
 // Existing replay/worker regressions exercise saved single-provider operations.
 // New multi-provider tests opt into the current creation contract explicitly.
 const legacySingleProvider=options.legacySingleProvider??true;
 const businessEvidence=options.evidenceFor??evidence;
 if(process.env.NODE_ENV!=='test'||process.env.DATABASE_PATH!==':memory:')throw new Error('Research fixtures require NODE_ENV=test and an isolated DATABASE_PATH.');
 process.env.OPENAI_API_KEY='fixture-never-live';if(!legacySingleProvider){process.env.ANTHROPIC_API_KEY='fixture-never-live';process.env.GEMINI_API_KEY='fixture-never-live';}process.env.PORT=String(20000+Math.floor(Math.random()*30000));
 const calls={discovery:[] as any[],analysis:0,visibility:0,crawls:0};let partial=false,analysisTimeout=false,visibilityTimeout=false,processingFailure=false;const discoveryTimeouts=new Set<number>(),emptyDiscoveryRounds=new Set<number>();let stalledVisibility:false|'request'|'body'=false;let releaseVisibility:((value:Response)=>void)|undefined;
 const lateVisibility=()=>releaseVisibility?.(Response.json({status:'completed',model:'fixture',usage:{input_tokens:999,output_tokens:999},output:[{type:'web_search_call',status:'completed'},{type:'message',content:[{type:'output_text',text:'Late response must not be persisted',annotations:[]}]}]}));
 let releaseDiscovery:(()=>void)|undefined;let discoveryGate:Promise<void>|undefined;
 const original=globalThis.fetch;
 const app=createApp(async url=>{calls.crawls++;const {page}=businessEvidence(url);return {url,score:80,pages:[page],findings:[],identity:{companyName:page.companyName},limitations:[]} as any;},(raw,_deps,onReserved)=>{
   calls.discovery.push(raw);
   return discoverBusinesses(raw,{search:requestSearch,transport:async url=>({status:200,headers:{},body:`<body>${businessEvidence(url).name}</body>`})},onReserved).then(result=>{if(processingFailure){processingFailure=false;throw Error('Fixture post-discovery processing failure');}return result;});
 });
 globalThis.fetch=async(url:any,init?:RequestInit)=>{
  if(!legacySingleProvider&&url==='https://api.anthropic.com/v1/messages'){calls.visibility++;return Response.json({model:'fixture-claude',stop_reason:'end_turn',usage:{input_tokens:100,output_tokens:100},content:[{type:'web_search_tool_result',content:[{type:'web_search_result',url:'https://directory.example/list'}]},{type:'text',text:'No providers recommended in this successful response.'}]});}
  if(!legacySingleProvider&&String(url).startsWith('https://generativelanguage.googleapis.com/')){calls.visibility++;return Response.json({modelVersion:'fixture-gemini',usageMetadata:{promptTokenCount:100,candidatesTokenCount:100},candidates:[{finishReason:'STOP',content:{parts:[{text:'No providers recommended in this successful response.'}]},groundingMetadata:{webSearchQueries:['local providers'],groundingChunks:[{web:{uri:'https://directory.example/list'}}]}}]});}
  assert.equal(url,'https://api.openai.com/v1/responses','Fixture blocks every non-mocked provider destination');
  const b=JSON.parse(String(init?.body));let answer:string;
  if(!b.tools){calls.analysis++;if(analysisTimeout){analysisTimeout=false;throw new DOMException('The operation was aborted due to timeout','TimeoutError');}const page=JSON.parse(b.input.split('Website sources: ')[1])[0];answer=JSON.stringify(businessEvidence(page.url).analysis);}
  else if(String(b.input).startsWith('Independent business discovery')){
   const raw=calls.discovery.at(-1);if(discoveryGate){const gate=discoveryGate;discoveryGate=undefined;await gate;}if(discoveryTimeouts.delete(raw.round??0))throw new DOMException('The operation was aborted due to timeout','TimeoutError');const total=emptyDiscoveryRounds.has(raw.round)?0:partial?(raw.round?3:2):(raw.batchSize??raw.count);const offset=partial?0:(raw.excludeWebsites?.length??0);
   answer=JSON.stringify({customerQuestions:options.customerQuestions,businesses:Array.from({length:total},(_,i)=>{const website=`https://${options.uniqueBatches?'round'+calls.discovery.length+'-':''}batch${raw.count}-${i+offset}.example/`;return {business_name:businessEvidence(website).name,website,source_urls:[website]};})});
   assert.ok(b.max_output_tokens>=(raw.batchSize??raw.count)*220,'Discovery output allowance scales with selected quantity');
  }else{calls.visibility++;if(visibilityTimeout){visibilityTimeout=false;throw new DOMException('The operation was aborted due to timeout','TimeoutError');}if(stalledVisibility){const mode=stalledVisibility;stalledVisibility=false;if(mode==='request')return new Promise<Response>(resolve=>{releaseVisibility=resolve;});return new Response(new ReadableStream({start(){/* deliberately ignores abort */}}));}answer='No providers recommended in this successful response.';}
  return Response.json({status:'completed',model:b.model,usage:{input_tokens:100,output_tokens:100},output:[...(b.tools?[{type:'web_search_call',status:'completed',action:{sources:[{url:'https://directory.example/list'}]}}]:[]),{type:'message',content:[{type:'output_text',text:answer,annotations:[]}]}]});
 };
 const server=app.listen(0,'127.0.0.1');await once(server,'listening');
 const root='http://127.0.0.1:'+(server.address() as AddressInfo).port;
 const call=async(path:string,body?:unknown,method=body===undefined?'GET':'POST')=>{const creation=path==='/research'&&method==='POST'&&legacySingleProvider;const supplied=path==='/research'&&method==='POST'?{holisticResearch:false,...(body as any)}:body;const input=creation?{...(supplied as any),approved:undefined}:supplied;const r=await original(root+'/api'+path,{method,headers:{'Content-Type':'application/json','Connection':'close'},body:JSON.stringify(input)});const value=await r.json();assert.ok(r.ok,JSON.stringify(value));
 if(creation){if(value.phase==='screening'){for(let i=0;i<100;i++){const state=await original(root+'/api/research/'+value.id);if((await state.json()).phase==='confirmation')break;await new Promise(r=>setTimeout(r,5));}}const saved=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.'+value.id)!.value);delete saved.measurementPlan;write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(saved),'research.operation.'+value.id);if((body as any)?.approved)return call('/research/'+value.id+'/authorize',{approved:true,maxBudget:(body as any).maxBudget});}
 return value;};
 const wait=async(id:string)=>{for(let n=0;n<150;n++){const op=await call('/research/'+id);if(['complete','partially_complete','paused'].includes(op.phase))return op;await new Promise(r=>setTimeout(r,100));}throw Error('Research did not finish');};
 return {app,root,call,wait,calls,stallVisibility:(mode:'request'|'body')=>{stalledVisibility=mode;},lateVisibility,failDiscoveryProcessing:()=>{processingFailure=true;},setPartial:()=>{partial=true;},emptyDiscoveryRound:(round:number)=>emptyDiscoveryRounds.add(round),timeoutDiscovery:(round:number)=>discoveryTimeouts.add(round),timeoutAnalysis:()=>{analysisTimeout=true;},timeoutVisibility:()=>{visibilityTimeout=true;},holdDiscovery:()=>{discoveryGate=new Promise<void>(resolve=>{releaseDiscovery=resolve;});return ()=>releaseDiscovery?.();},close:()=>{globalThis.fetch=original;server.close();server.closeAllConnections();db.close();delete process.env.OPENAI_API_KEY;delete process.env.ANTHROPIC_API_KEY;delete process.env.GEMINI_API_KEY;}};
}
