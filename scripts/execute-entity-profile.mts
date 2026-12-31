// Synthetic local account adapter only. No live publication or owner attestation.
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
process.env.NODE_ENV='test';process.env.DATABASE_PATH=':memory:';
for(const key of Object.keys(process.env))if(/API_KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(key))delete process.env[key];
globalThis.fetch=async()=>{throw Error('No network permitted in isolated execution');};
const {compareEcosystemClaims,validateExternalReview,externalOpportunities}=await import('../server/src/ecosystemClaims.js');
const {actionableIntelligence}=await import('../server/src/actionableIntelligence.js');
const {generateImplementationPrompt}=await import('../server/src/implementationPrompt.js');
const dir='output/entity-positioning/profile-execution';mkdirSync(dir,{recursive:true});
const write=(name:string,value:unknown)=>writeFileSync(dir+'/'+name,JSON.stringify(value,null,2));
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const website='https://fixture-business.example/',target='https://fixture-platform.example/record';
const official={id:'fixture-business',name:'Fixture Heating',phone:'512-555-1212',service:'Heat pump repair',area:'Austin'};
const baseline={...official,phone:'512-555-9999'};
const text=(p:typeof official)=>`${p.name}\nPhone: ${p.phone}\nServices offered: ${p.service}\nService area: ${p.area}`;
const raw={url:website,industry:'HVAC',pages:[{url:website,text:text(official)}],analysis:{eligible:true,identity:{value:official.name},services:[{value:official.service}],areas:[{value:official.area}],assessments:[]},verification:{commercialEligible:true}};
const sources=[{url:target,identity:'matched',status:'inspected',passages:[{url:target,excerpt:text(baseline)}]}];
const claims=compareEcosystemClaims(raw,sources),c=claims.comparisons.find(c=>c.field==='phone')!;
const e:any={sources,claims,officialPages:raw.pages,sourceHash:digest(raw),expiresAt:new Date(Date.now()+86400000).toISOString(),reviews:[]};
const review={comparisonId:c.id,evidenceHash:digest(sources),sourceHash:e.sourceHash,beforeClaimId:c.external.id,afterClaimId:c.official[0].id,
 proposer:'Synthetic planner',reviewer:'Synthetic fixture reviewer',sameEntityAndRole:true,currentFactsVerified:true,ownerApproved:true,separateScopeApproved:true,
 customerBenefit:'Route heat pump repair buyers to the approved inquiry line.',permissionReference:'Synthetic local adapter permission only; grants no live account rights',validationPlan:'Separate read-only process compares actual local record against official fixture and baseline.',accessMode:'authorized account edit',estimatedHours:1};
assert.equal(externalOpportunities({...raw,ecosystemResearch:e}).length,0,'No implementation without specific reviewed permission');
e.reviews=[validateExternalReview(e,review)];
const plan=actionableIntelligence({...raw,ecosystemResearch:e},{},[]);
assert.equal(plan.initialProject.oneDayScope.recommended.length,1);assert.ok(plan.initialProject.oneDayScope.estimatedHours<=8);
const task=plan.confirmedImplementationOpportunities[0];assert.ok(task.externalIntervention);
const prompt=generateImplementationPrompt({assessment:{business:official.name,website,industry:'HVAC',samples:[],findings:[],services:[official.service],optimizationPlan:{...plan,businessOpportunities:[task],opportunities:[task]}} as any,analysis:raw.analysis,pages:raw.pages,reportId:1,revision:1,auditId:1});
assert.equal(prompt.mode,'implementation');assert.ok(prompt.markdown.includes(target));
writeFileSync(dir+'/implementation.md',prompt.markdown);writeFileSync(dir+'/independent-testing.md',prompt.testingMarkdown);
write('official.json',official);write('baseline.json',baseline);write('profile.json',baseline);
write('approval.json',{environment:'synthetic-isolated-profile',targetId:baseline.id,field:'phone',before:baseline.phone,after:official.phone});
const other={id:'other-fixture',name:'Unrelated business',phone:'512-555-0100'};write('other-baseline.json',other);write('other-profile.json',other);
const check=()=>JSON.parse(execFileSync(process.execPath,['--import','tsx','scripts/check-entity-profile.mts',dir],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
let baselineRejected=false;try{check();}catch{baselineRejected=true;}assert.ok(baselineRejected);
// Execute only the verified field in the selected external task through a local adapter.
const current=JSON.parse(readFileSync(dir+'/profile.json','utf8'));
assert.equal(task.externalReview.before.value,current.phone);
write('profile.json',{...current,phone:task.externalReview.after.value});
const independent=check();
write('profile.json',{...current,phone:task.externalReview.after.value,rating:5});
let unsupportedMutationRejected=false;try{check();}catch{unsupportedMutationRejected=true;}assert.ok(unsupportedMutationRejected);
write('profile.json',{...current,phone:task.externalReview.after.value});
assert.equal(check().status,'PASSED');
write('validation.json',{independent,baselineRejected,unsupportedMutationRejected,estimatedHours:plan.initialProject.oneDayScope.estimatedHours,
 environment:'Synthetic local account adapter, not a live platform',externalRequests:0,additionalProviderCost:0,visibilityOutcomes:'Unmeasured',rollback:'Restore baseline.json as profile.json'});
console.log(JSON.stringify({independent,baselineRejected,unsupportedMutationRejected,externalRequests:0},null,2));
