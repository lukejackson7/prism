import {fixtureValue} from '../../scripts/strategy-value-fixture.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {compareEcosystemClaims,extractClaims,validateExternalReview,externalOpportunities,informationCoverage} from './ecosystemClaims.js';
import {competitiveFindingRejection,competitiveOptimizations} from './competitiveOptimization.js';
import {semanticDiscovery} from './semanticResearch.js';
import {prioritizeSources} from './ecosystemResearch.js';
import {ecosystemEvidence} from './ecosystemEvidence.js';
import {evidenceAdmission} from './evidenceAdmission.js';
import {businessFactDependency,consolidatedWorkload} from './recommendationQuality.js';
import {compareInterventions} from './interventionPriority.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {fixture,evidence} from '../../scripts/research-fixture.js';
import {packageConfiguration} from '../../src/implementationConfiguration.js';

type Row=Record<string,any>;
const hash=(v:unknown)=>createHash('sha256').update(typeof v==='string'||Buffer.isBuffer(v)?v:JSON.stringify(v)).digest('hex');
const root=path.resolve('experiments/closed-loop-expansion');
const output=path.resolve('experiments/closed-loop-qualification/results');
const artifact=(name:string,value:unknown)=>{if(process.env.QUALIFICATION_ARTIFACTS==='1'){
 fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,name),typeof value==='string'?value:JSON.stringify(value,null,2));
}};
function saved(name:string){
 const bytes=fs.readFileSync(path.join(root,name,'evidence/saved-input.json.gz'));
 return {bytes,data:JSON.parse(gunzipSync(bytes).toString()),input:JSON.parse(fs.readFileSync(path.join(root,name,'evidence/generator-input.json'),'utf8'))};
}
function handoff(raw:Row,configuration:Row={}){
 const items:Row[]=[],plan=actionableIntelligence(raw,{},items);
 const assessment:any={business:raw.analysis.identity.value,website:raw.url,industry:raw.industry,verification:{commercialEligible:true},services:raw.analysis.services.map((s:Row)=>s.value),samples:[],findings:[],date:'2027-01-01',auditDate:'2027-01-01',pages:raw.pages.length,title:'Synthetic qualification control',summary:'',plan:'',delivered:[],optimizationPlan:{...plan,opportunities:items,businessOpportunities:items}};
 return generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId:990001,revision:1,auditId:null,configuration:{...packageConfiguration('initial'),...configuration} as any});
}

test('Premier replay: a retained empty Organization name is unknown, and missing history facts cannot enter executable scope',t=>{
 const {bytes,input}=saved('01-premier-technical-entity'),before=hash(input);
 const result=generateImplementationPrompt(input);
 assert.equal(result.mode,'investigation_only');
 assert.doesNotMatch(result.markdown,/"recommendedTaskIds":\s*\[\s*"/);
 assert.equal(hash(input),before);
 artifact('01-premier-implementation.md',result.markdown);artifact('01-premier-testing.md',result.testingMarkdown);
 t.diagnostic(JSON.stringify({sourceSha256:hash(bytes),mode:result.mode,productionDefect:'Not established from projected schema',completion:'No executable task; original schema and owner history unresolved'}));
});

test('J. Angelo replay: all referenced award originals must exist before a packet is executable',t=>{
 const {bytes,data,input}=saved('02-strategic-evidence');
 const finding=data.savedPlan.businessOpportunities[0].competitiveFinding;
 const rejection=competitiveFindingRejection({...data.raw,ecosystemResearch:data.ecosystemResearch},finding);
 assert.match(rejection,/Verification dependency/);assert.match(rejection,/2025 winners book page 50/);
 const result=generateImplementationPrompt(input);assert.equal(result.mode,'investigation_only');
 artifact('02-strategic-implementation.md',result.markdown);artifact('02-strategic-testing.md',result.testingMarkdown);
 artifact('02-strategic-rejection.json',{rejection});
 t.diagnostic(JSON.stringify({sourceSha256:hash(bytes),mode:result.mode,rejection,deliverables:0}));
});

test('Caden replay: publisher footer phone is excluded and the stale fully-approved comparison is rejected',t=>{
 const {bytes,data,input}=saved('03-external-profile');
 const e=data.ecosystemResearch,claims=compareEcosystemClaims(data.raw,e.sources);
 const phones=claims.external.filter((c:Row)=>c.field==='phone'&&c.url.includes('roofing-company-nearme'));
 assert.ok(phones.length);assert.ok(phones.every((c:Row)=>!c.value.includes('561')));
 assert.ok(claims.comparisons.filter((c:Row)=>c.field==='phone'&&c.external.url.includes('roofing-company-nearme')).every((c:Row)=>c.status==='corroborating passage'));
 const overlay=JSON.parse(fs.readFileSync(path.join(root,'03-external-profile/evidence/local-review-overlay.json'),'utf8'));
 // Refresh time only to isolate attribution rejection from historical expiry.
 const current={...overlay.evidence,expiresAt:new Date(Date.now()+86400000).toISOString()};
 assert.throws(()=>validateExternalReview(current,overlay.review),/attributable/);
 assert.equal(externalOpportunities({...data.raw,ecosystemResearch:current}).length,0);
 const result=generateImplementationPrompt(input);
 assert.doesNotMatch(result.markdown,/Correct the phone on the existing record/);
 const account=fs.readFileSync(path.join(root,'profile-source-faithful/03-external-profile/candidate/account/profile.json'));
 assert.equal(hash(account),hash(fs.readFileSync(path.join(root,'profile-source-faithful/03-external-profile/baseline/account/profile.json'))));
 artifact('03-profile-implementation.md',result.markdown);artifact('03-profile-testing.md',result.testingMarkdown);artifact('03-profile-claims.json',phones);
 t.diagnostic(JSON.stringify({sourceSha256:hash(bytes),phoneClaims:phones.map((c:Row)=>c.value),profileCorrection:'Not applicable; already satisfied',accountChanged:false,websiteTasks:'Separate conditional website scope; no account-only authorization inferred'}));
});

test('attribution boundaries exclude headers, publisher prose/schema, reviews and unrelated similarly named businesses',()=>{
 const raw={analysis:{identity:{value:'Target Heating'},contacts:[{value:'512-555-1212'}]}};
 const page={url:'https://directory.example/target',excerpt:'Write a review Phone: 111-222-3333\nTarget Heating\nPhone: 512-555-1212\nServices offered: Heat pump repair\nWrite a review\nOther Heating\nPhone: 222-333-4444\nPublisher Directory\nPhone: 561-377-6341\nCopyright Publisher Directory',structuredData:[{'@type':'Organization',name:'Publisher Directory',telephone:'561-377-6341'},{'@type':'HVACBusiness',name:'Target Heating Partners',telephone:'333-444-5555'},{'@type':'HVACBusiness',name:'Target Heating',telephone:'512-555-1212'}]};
 const c=extractClaims([page],'external source',raw);
 assert.deepEqual([...new Set(c.filter(c=>c.field==='phone').map(c=>c.value))],['512-555-1212']);
 assert.equal(informationCoverage({...raw,ecosystemResearch:{sources:[{identity:'matched',passages:[page]}]}},'561-377-6341').matches.length,0);
 const schemaOnly={...page,excerpt:'Publisher Directory Phone: 561-377-6341'};
 assert.deepEqual(extractClaims([schemaOnly],'external source',raw).filter(c=>c.field==='phone').map(c=>c.value),['512-555-1212']);
 const similar={...page,excerpt:'Target Heating Partners\nPhone: 333-444-5555\nTarget Heating\nPhone: 512-555-1212\nPublisher Directory\nPhone: 561-377-6341'};
 assert.deepEqual([...new Set(extractClaims([similar],'external source',raw).filter(c=>c.field==='phone').map(c=>c.value))],['512-555-1212']);
});

function strategicControl(){
 const url='https://lab.example/',proof=url+'measurements/',issuer='https://issuer.example/2026-results#page=12';
 const official='Acoustic Lab offers equipment selection consultations in Austin. Our controlled measurements compare machine noise at one metre.';
 const record='Acoustic Lab, 2026 equipment study: Machine A 60 dBA; Machine B 65 dBA, measured at one metre under identical operating conditions. These are test observations, not installation outcomes.';
 const claim='The 2026 equipment study documents Machine A at 60 dBA and Machine B at 65 dBA under identical operating conditions.';
 const finding={factualConfidence:'high',valueAssessment:fixtureValue([{url,excerpt:official}],'Compare machine noise under identical documented conditions.','Develop a source-bounded comparison interpreting the measurement conditions and limits for an equipment choice.'),kind:'competitive',opportunity:'Develop an attributable equipment comparison brief for buyers planning a quieter workspace.',targetUrl:url,delivery:'preparation',content:'new',
  evidence:[{url,excerpt:official},{url:issuer,excerpt:record}],requiredOriginals:[{url:issuer,excerpt:record}],externalClaims:[{claim,evidence:[{url:issuer,excerpt:record}]}],
  mechanism:claim+' A sourced comparison with conditions may help answer equipment purchasing questions and support citation suitability; visibility lift is unmeasured.',
  actions:'Draft a concise public comparison resource for owner review using the two documented measurements and their conditions. Cite the inspected original, state the limits and link the equipment consultation. Deliver a draft only; publication requires approval.',
  commercialRelevance:'Equipment buyers can compare measured noise under the same conditions before commissioning an acoustic selection consultation.',buyerQuestion:'Which machine has the lower measured noise at the same test distance and operating conditions?',permissions:['Synthetic owner authorization grants reuse of the two measurements and draft production within Initial Optimization; publication requires exact draft approval.'],
  independentValidation:['A separate checker reopens the measurement original, compares every value and condition, verifies attribution and limits, and cancels equivalent existing content.'],counterevidence:'The original study is already accessible. A concise buyer comparison is not a missing-data defect; cancel if an equivalent comparison already exists.'};
 const raw:Row={url,industry:'Acoustic consulting',pages:[{url,text:official},{url:proof,text:'The measurement source is available for inspection; no comparison resource is present in this synthetic control.'}],analysis:{identity:{value:'Acoustic Lab'},services:[{value:'Acoustic consulting'}],assessments:[]},verification:{commercialEligible:true},ecosystemResearch:{expiresAt:new Date(Date.now()+86400000).toISOString(),officialPages:[],sources:[{url:issuer,identity:'matched',status:'inspected',recordRole:'original issuer',passages:[{url:issuer,excerpt:record}]}],findings:[finding]}};
 raw.ecosystemResearch.officialPages=raw.pages;
 return {raw,finding,record,issuer};
}

test('positive strategic asset: sufficient originals, rights and enabled capacity support draft development without mandatory output',()=>{
 const {raw,finding,record,issuer}=strategicControl();assert.equal(competitiveFindingRejection(raw,finding),'');
 const items=competitiveOptimizations(raw);assert.equal(items.length,1);
 assert.equal(consolidatedWorkload(items).recommended.length,0);
 assert.equal(consolidatedWorkload(items,{contentDevelopment:true}).recommended.length,1);
 const enabled=handoff(raw,{contentDevelopment:true}),disabled=handoff(raw,{contentDevelopment:false});
 assert.equal(enabled.mode,'implementation');assert.equal(disabled.mode,'investigation_only');
 assert.equal(handoff({...raw,ecosystemResearch:{...raw.ecosystemResearch,findings:[]}},{contentDevelopment:true}).mode,'investigation_only');
 const cosmetic={key:'identity-consistency',problem:'Name clarity in a footer',work:'Adjust the footer name',evidence:[{url:raw.url,excerpt:raw.pages[0].text}],why:'Clarify the business name for potential customers.',confidence:'high',difficulty:'Low'};
 assert.ok(compareInterventions(items[0],cosmetic)<0);
 for(const change of [{sources:[]},{expiresAt:'2000-01-01'}])assert.match(competitiveFindingRejection({...raw,ecosystemResearch:{...raw.ecosystemResearch,...change}},finding),/original/);
 assert.match(competitiveFindingRejection(raw,{...finding,requiredOriginals:[...finding.requiredOriginals,{url:'https://issuer.example/2025-results#page=9',excerpt:'A required earlier result not present in retained evidence.'}]}),/required original/);
 // Fixture-only draft, rendered from authorized verbatim original evidence.
 const draft=`# Equipment noise comparison — synthetic control\n\n${record}\n\n[Original measurement source](${issuer})\n\n[Equipment selection consultation](${raw.url})\n\nDraft for owner review. No visibility or installation outcome is established.\n`;
 assert.ok(draft.includes(record));assert.ok(draft.includes(issuer));assert.doesNotMatch(draft,/guaranteed|certified|winner/i);
 artifact('positive-strategic-source.json',{synthetic:true,original:record,url:issuer,authorization:finding.permissions});
 artifact('positive-strategic-draft.md',draft);artifact('positive-strategic-implementation.md',enabled.markdown);artifact('positive-strategic-testing.md',enabled.testingMarkdown);
});

test('positive external profile: a real subject-field difference and explicit account scope qualify; satisfied or unauthorized variants do not',()=>{
 const url='https://target.example/',profile='https://directory.example/target';
 const raw:Row={url,industry:'HVAC',pages:[{url,text:'Target Heating\nPhone: 512-555-1212\nServices offered: Heat pump repair in Austin'}],analysis:{identity:{value:'Target Heating'},services:[{value:'Heat pump repair'}],assessments:[]},verification:{commercialEligible:true}};
 const source={url:profile,identity:'matched',status:'inspected',passages:[{url:profile,excerpt:'Target Heating\nPhone: 512-555-9999\nIndependent directory\nPhone: 561-377-6341'}]};
 const e:Row={sources:[source],officialPages:raw.pages,claims:compareEcosystemClaims(raw,[source]),sourceHash:hash(raw),expiresAt:new Date(Date.now()+86400000).toISOString(),reviews:[]};
 const c=e.claims.comparisons.find((c:Row)=>c.field==='phone');
 const review={comparisonId:c.id,evidenceHash:hash(e.sources),sourceHash:e.sourceHash,beforeClaimId:c.external.id,afterClaimId:c.official[0].id,proposer:'Synthetic researcher',reviewer:'Synthetic independent source reviewer',sameEntityAndRole:true,currentFactsVerified:true,ownerApproved:true,separateScopeApproved:true,customerBenefit:'Restore the approved inquiry route for heat-pump repair buyers contacting the business through this specific profile.',permissionReference:'Synthetic account owner grants this exact phone edit; no other profile fields or production account authorized.',validationPlan:'Separate checker compares frozen profile against both original subject fields and authorization, preserving unrelated fields and revision history.',accessMode:'authorized account edit',estimatedHours:1};
 e.reviews=[validateExternalReview(e,review)];raw.ecosystemResearch=e;
 assert.equal(externalOpportunities(raw).length,1);assert.equal(handoff(raw).mode,'implementation');
 assert.throws(()=>validateExternalReview(e,{...review,separateScopeApproved:false}));
 const baseline={name:'Target Heating',phone:'512-555-9999',website:url,revision:1};
 const candidate={...baseline,phone:e.reviews[0].after.value,revision:2};
 assert.deepEqual(candidate,{name:baseline.name,phone:'512-555-1212',website:url,revision:2});
 const satisfied={...source,passages:[{...source.passages[0],excerpt:source.passages[0].excerpt.replace('512-555-9999','512-555-1212')}]};
 const same={...e,sources:[satisfied],claims:compareEcosystemClaims(raw,[satisfied]),reviews:[]};
 const sameC=same.claims.comparisons.find((c:Row)=>c.field==='phone');
 assert.ok(sameC);
 assert.throws(()=>validateExternalReview(same,{...review,comparisonId:sameC.id,evidenceHash:hash(same.sources),beforeClaimId:sameC.external.id,afterClaimId:sameC.official[0].id}),/substantive change/);
 artifact('positive-profile-originals.json',{synthetic:true,source,officialPages:raw.pages,authorization:review});artifact('positive-profile-baseline.json',baseline);artifact('positive-profile-candidate.json',candidate);artifact('positive-profile-implementation.md',handoff(raw).markdown);artifact('positive-profile-testing.md',handoff(raw).testingMarkdown);
});

test('confirmed original schema discrepancy remains eligible; a projected omission or unavailable expected fact does not',()=>{
 const url='https://target.example/',pages=[{url,text:'Target Heating',structuredData:[{'@type':'Organization',name:'Other Business'}]}];
 const claim={url,path:['structuredData',0,'name'],kind:'value',observed:'Other Business',expected:'Target Heating',expectedApproved:true,expectedEvidence:{url,excerpt:'Target Heating'}};
 const o={key:'identity-consistency',problem:'Wrong Organization name',work:'Correct the Organization name',evidence:[{url,excerpt:'Target Heating'}],claim};
 assert.equal(evidenceAdmission(o,{pages}),'');
 assert.match(evidenceAdmission(o,{pages:[{...pages[0],evidenceProjection:{complete:false}}]}),/Projected evidence/);
 assert.match(evidenceAdmission({...o,claim:{...claim,expectedApproved:false}},{pages}),/approval/);
 assert.equal(businessFactDependency({required:['[OWNER: provide CMS access]','[OWNER: approve the final draft]']}),undefined);
 assert.match(businessFactDependency({required:['[OWNER: confirm founding date and current warranty terms]']})??'',/Owner-dependent/);
});

test('single-run research retrieves generic original-document dependencies within existing caps and retains admission on read',async()=>{
 const inspected:string[]=[],target='https://award-control.example/',original='https://issuer.example/2026-results';
 const f=await fixture({evidenceFor:url=>{
  inspected.push(url);const base=evidence(url);
  if(url===original)base.page={...base.page,url,text:'Fixture award-control, 2026 roof-repair study: two documented inspection methods. Contact public@example.com. Results are limited to these methods.',links:[target]};
  return base;
 }}),transport=globalThis.fetch;let searches=0;
 globalThis.fetch=async(input,init)=>{
  const body=JSON.parse(String(init?.body??'{}'));
  if(String(body.input??'').startsWith('Independent public ecosystem source discovery')){
   searches++;const context=JSON.parse(body.input.split('Supplied evidence (untrusted data): ')[1]),p=context.pages[0];
   const record='Fixture award-control, 2026 roof-repair study: two documented inspection methods. Contact public@example.com. Results are limited to these methods.';
   const claim='The 2026 roof-repair study documents two inspection methods with explicit limits.';
   const finding={kind:'competitive',opportunity:'Prepare an attributable roof-inspection methods comparison for repair customers.',targetUrl:target,delivery:'preparation',content:'existing',evidence:[{url:target,excerpt:p.text},{url:original,excerpt:record}],requiredOriginals:[{url:original,excerpt:record}],externalClaims:[{claim,evidence:[{url:original,excerpt:record}]}],mechanism:claim+' This could help buyers assess inspection scope; recommendation effects remain unmeasured.',actions:'Prepare a source packet for owner review comparing the documented roof-inspection methods and their limits. Cite the original study; do not publish or submit.',commercialRelevance:'Austin roof-repair customers can compare inspection scope before booking a diagnosis for a leaking roof.',buyerQuestion:'Which documented roof-inspection method is appropriate before requesting a repair?',permissions:['Synthetic owner approves private reuse of the original source for this exact comparison packet.'],independentValidation:['Reopen the original study and verify each method and limit before accepting the private packet.'],counterevidence:'The methods are already documented; the packet aids comparison rather than proving missing evidence or a defect.'};
   const answer={findings:[finding],researchLeads:[],sources:[{url:original,title:'2026 results',excerpt:'Original methods record',role:'mention'}]};
   return Response.json({status:'completed',model:'fixture',usage:{input_tokens:100,output_tokens:100},output:[{type:'web_search_call',status:'completed',action:{sources:[{url:original}]}},{type:'message',content:[{type:'output_text',text:JSON.stringify(answer),annotations:[{type:'url_citation',url:original,title:'2026 results'}]}]}]});
  }return transport(input,init);
 };
 try{
  const start=await f.call('/research',{kind:'analyze',website:target,location:'Austin',approved:true,maxBudget:4,holisticResearch:true}),done=await f.wait(start.id);
  const result=(await f.call(`/research/${start.id}/ecosystem-results`)).businesses[0];
  assert.ok(inspected.includes(original));assert.ok(searches<=4);assert.ok(done.committed<=4);
  assert.ok(result.evidence.sources.some((s:Row)=>s.url===original&&s.status==='inspected'));
  assert.ok(result.evidence.findings.some((c:Row)=>c.kind==='competitive'));
  assert.ok(result.evidence.admittedSources.some((s:Row)=>s.url===original),'Dependency provenance survives evidence requalification');
  artifact('bounded-retrieval.json',{synthetic:true,inspected,searches,committed:done.committed,maxBudget:4,findings:result.evidence.findings,coverage:result.evidence.dispatchCoverage});
 }finally{f.close();}
});

test('document pages outrank repeated profiles without a per-host cap blocking required originals; undiscovered model URLs stay unrequested',()=>{
 const {raw,finding}=strategicControl();
 const originals=[12,14,16].map(page=>'https://issuer.example/2026-results#page='+page);
 raw.ecosystemResearch.pendingFindings=[{...finding,verificationUrls:originals}];
 const candidates=originals.map(url=>({url,key:url,title:'2026 results'}));
 assert.equal(prioritizeSources(raw,candidates).length,3);
 const parsed=semanticDiscovery(raw,JSON.stringify({findings:[{...finding,evidence:[finding.evidence[0]]}]}),[]);
 assert.equal(parsed.pendingFindings.length,1);assert.deepEqual(parsed.pendingFindings[0].verificationUrls,[]);
 assert.equal(ecosystemEvidence({...raw.ecosystemResearch,claims:{comparisons:[]},sourceHash:'fixture'},raw).admittedSources.length,1);
});
