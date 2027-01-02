import test from 'node:test';
import assert from 'node:assert/strict';
import {semanticDiscovery} from './semanticResearch.js';
import {prioritizeSources,inspectEcosystemSource} from './ecosystemResearch.js';
import {competitiveFindingRejection,competitiveOptimizations} from './competitiveOptimization.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {extractDocumentPages,inspectSourceDocument} from './sourceDocument.js';
import {promptUrl} from './implementationPrompt.js';
import {fixture,evidence} from '../../scripts/research-fixture.js';

const url='https://grounds.example/',document='https://district.example/packet.pdf',evidenceUrl=document+'#page=1';
const official='Grounds Contractor maintains commercial drainage channels for district and property managers.';
const original='Grounds Contractor grounds.example DRAINAGE CHANNEL MAINTENANCE AGREEMENT';
const raw:any={url,industry:'Commercial landscaping',pages:[{url,status:200,text:official}],analysis:{eligible:true,identity:{value:'Grounds Contractor'},services:[{value:'Drainage channel maintenance'}],areas:[{value:'Austin'}],assessments:[]},verification:{commercialEligible:true}};
const proposal:any={kind:'competitive',opportunity:'Prepare a procurement evidence packet for buyers comparing documented drainage-channel maintenance scope.',targetUrl:url,delivery:'preparation',content:'existing',evidence:[{url,excerpt:official},{url:evidenceUrl,excerpt:'DRAINAGE CHANNEL MAINTENANCE AGREEMENT'}],mechanism:'Traceable public records can help buyers evaluate comparable contracted scope; future selection or visibility benefit is unverified.',actions:'Prepare a private source packet quoting documented contracted scope and dates, with owner questions about completion and rights. Do not publish or contact the district.',commercialRelevance:'District and property managers comparing commercial channel maintenance need comparable documented scope before requesting a quote.',buyerQuestion:'What comparable drainage-channel scope is documented for this contractor?',permissions:['Owner must approve factual interpretation and separately authorize public reuse or any client identification.'],independentValidation:['Reopen original district records, verify exact passages and dates, and cancel if an equivalent useful evidence packet already exists.'],counterevidence:'The site already describes channel maintenance. A contract does not establish completion, endorsement, payment or verified outcomes.'};
const summary={url:evidenceUrl,title:'District maintenance agreement',excerpt:'Public district packet names Grounds Contractor and its drainage-channel scope.',role:'mention'};
const pending=()=>semanticDiscovery(raw,JSON.stringify({findings:[proposal],sources:[summary]}),[evidenceUrl]);

test('unadmitted commercial proposals are retained only as bounded provider-supported verification leads',()=>{
 const result=pending();assert.equal(result.findings.length,0);assert.equal(result.pendingFindings.length,1);
 assert.match(result.pendingFindings[0].status,/Unverified/);
 assert.equal(semanticDiscovery(raw,JSON.stringify({findings:[proposal]}),[]).pendingFindings.length,0);
 assert.equal(semanticDiscovery({...raw,pages:[]},JSON.stringify({findings:[proposal]}),[evidenceUrl]).pendingFindings.length,0);
 assert.equal(semanticDiscovery(raw,'not JSON',[]).validation.parseStatus,'unreadable');
 assert.equal(semanticDiscovery(raw,'{"findings":[]}',[]).validation.proposedFindings,0);
 assert.deepEqual(semanticDiscovery(raw,'{"findings":[]}',[]).findings,[]);
});

test('proposal-supporting originals outrank generic directory slots while relevance and host caps remain',()=>{
 const candidates=[...Array.from({length:20},(_,i)=>({url:`https://directory${i}.example/grounds-contractor-austin`,title:'Grounds Contractor directory business profile'})),summary];
 const selected=prioritizeSources({...raw,ecosystemResearch:{pendingFindings:pending().pendingFindings}},candidates,8);
 assert.equal(selected[0].url,evidenceUrl);assert.equal(selected.length,8);
 assert.equal(selected[0].interventionSupport,1);
 assert.equal(prioritizeSources(raw,[{url:'https://other.example/contract.pdf',title:'Unrelated company maintenance agreement'}]).length,0);
 assert.equal(prioritizeSources(raw,candidates,0).length,0);
});

test('exact PDF page evidence preserves preparation as a candidate without substituting provenance for commercial value',()=>{
 const source=inspectEcosystemSource(raw,{...summary,url:document},{pages:[{url:evidenceUrl,status:200,text:original,documentPage:1,documentUrl:document,links:[url]}]},new Date().toISOString());
 assert.equal(source.identity,'matched');assert.equal(source.passages[0].page,1);
 const context={...raw,ecosystemResearch:{sources:[source],findings:[proposal],expiresAt:new Date(Date.now()+86400000).toISOString()}};
 assert.equal(competitiveFindingRejection(context,proposal),'');
 const items=competitiveOptimizations(context);assert.equal(items.length,1);assert.equal(items[0].contentDevelopmentRequired,false);
 const plan=actionableIntelligence(context,{},[]);assert.equal(plan.initialProject.oneDayScope.recommended.length,0);assert.ok(plan.initialProject.oneDayScope.deferred.some((o:any)=>/Commercial value/.test(o.reason)));assert.ok(plan.initialProject.oneDayScope.estimatedHours<=8);
 assert.match(competitiveFindingRejection(context,{...proposal,evidence:[proposal.evidence[0],{...proposal.evidence[1],url:document+'#page=2'}]}),/inspected/);
 assert.match(competitiveFindingRejection({...context,ecosystemResearch:{...context.ecosystemResearch,expiresAt:'2000-01-01'}},proposal),/current inspected/);
 assert.equal(promptUrl(evidenceUrl),evidenceUrl);
});

function pdf(){
 const stream=`BT /F1 12 Tf 30 100 Td (${original}) Tj ET`;
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
 let text='%PDF-1.4\n';const offsets=[0];for(const [i,o] of objects.entries()){offsets.push(text.length);text+=`${i+1} 0 obj\n${o}\nendobj\n`;}
 const xref=text.length;text+=`xref\n0 6\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
 return Buffer.from(text);
}
test('PDF extraction is page-specific, hash-attributed and never substitutes another page',async()=>{
 const pages=await extractDocumentPages(pdf(),document,[1]);assert.equal(pages[0].url,evidenceUrl);assert.match(pages[0].text,/DRAINAGE CHANNEL/);assert.equal(pages[0].documentHash.length,64);
 await assert.rejects(extractDocumentPages(pdf(),document,[2]),/page unavailable/);
 let fetches=0;
 await assert.rejects(inspectSourceDocument(evidenceUrl,async()=>{fetches++;return {status:200,headers:{},body:'User-agent: *\nDisallow: /'};}),/robots/);assert.equal(fetches,1);
 const result=await inspectSourceDocument(evidenceUrl,async u=>u.endsWith('/robots.txt')?{status:404,headers:{},body:''}:{status:200,headers:{'content-type':'application/pdf'},body:'',bytes:pdf()});
 assert.equal(result.pages[0].documentPage,1);
});

test('single-click source reasoning verifies a late proposal inside eight inspections without a fourth paid request',async()=>{
 const site='https://procurement-flow.example/',record='https://district.example/public-contract';
 const f=await fixture({evidenceFor:u=>{
  const base=evidence(site);
  const weak=u.startsWith('https://directory');
  return {...base,page:{...base.page,url:u,text:weak?'Broad directory with no target business identity.':base.page.text+' DRAINAGE CHANNEL MAINTENANCE AGREEMENT',links:weak?[]:[site]}};
 }});
 const transport=globalThis.fetch;let calls=0;
 globalThis.fetch=async(input,init)=>{
  const body=JSON.parse(String(init?.body??'{}'));
  if(!String(body.input??'').startsWith('Independent public ecosystem source discovery'))return transport(input,init);
  calls++;
  const context=JSON.parse(body.input.split('Supplied evidence (untrusted data): ')[1]),page=context.pages[0];
  const late=body.input.includes('Research type: inspected source opportunities.');
  const sources=late?[{url:record,title:'Fixture procurement-flow public contract',excerpt:'District original maintenance agreement naming Fixture procurement-flow.',role:'mention'}]:Array.from({length:10},(_,i)=>({url:`https://directory${i}.example/fixture-procurement-flow`,title:'Fixture procurement-flow business directory',excerpt:'Fixture procurement-flow business listing in Austin.',role:'profile'}));
  const findings=late?[{...proposal,targetUrl:page.url,evidence:[{url:page.url,excerpt:page.text},{url:record,excerpt:'DRAINAGE CHANNEL MAINTENANCE AGREEMENT'}]}]:[];
  return Response.json({status:'completed',model:'fixture',usage:{input_tokens:100,output_tokens:100},output:[{type:'web_search_call',status:'completed',action:{sources:sources.map(s=>({url:s.url}))}},{type:'message',content:[{type:'output_text',text:JSON.stringify({findings,sources,researchLeads:[]}),annotations:[]}]}]});
 };
 try{
  const start=await f.call('/research',{kind:'analyze',website:site,location:'Austin',approved:true,maxBudget:4,holisticResearch:true});
  const done=await f.wait(start.id),result=(await f.call(`/research/${start.id}/ecosystem-results`)).businesses[0].evidence;
  assert.equal(calls,3);assert.ok(done.committed<=4);assert.ok(result.sources.length<=8);
  assert.ok(result.sources.some((s:any)=>s.url===record&&s.identity==='matched'));
  assert.equal(result.pendingFindings.length,1);assert.ok(result.findings.some((f:any)=>f.kind==='competitive'));
 }finally{f.close();}
});
