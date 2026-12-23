import test from 'node:test';
import assert from 'node:assert/strict';
import {commercialQualification,recommendationRejection} from './recommendationQuality.js';
import {evidenceAdmission} from './evidenceAdmission.js';
import {validatedAssessment} from './assessmentAccuracy.js';
const url='https://example.com/';
const task={key:'services',problem:'Repair service and request instructions are combined',work:'Group the existing repair scope and request instructions under distinct labels',evidence:[{url,excerpt:'Repair service. Call for a visit.'}],urls:[url],confidence:'high',status:'Improvement opportunity'};

test('fresh and historical qualification require a high-confidence task inside the executable scope',()=>{
 for(const items of [[task],[{...task,confidence:'medium'}],[{...task,difficulty:'High'}],[{...task,difficulty:'High'},{...task,confidence:'medium',problem:'Another request detail'}],[{...task,key:'description',problem:'Contact metadata needs tidying'}]]){
  const fresh=commercialQualification(items,true);
  const assessment:any={business:'Example',industry:'HVAC',services:['Repair'],verification:{commercialEligible:true},findings:[],optimizationPlan:{opportunities:items,businessOpportunities:items,initialProject:{},prospectAssessment:{decision:'Ready to pitch'}}};
  const historical=validatedAssessment(assessment);
  assert.equal(historical.optimizationPlan!.prospectAssessment!.decision==='Ready to pitch',fresh.suitable);
 }
 assert.equal(commercialQualification([task],false).suitable,false);
});

test('structured claims use original values and expected-fact passages independently of proposed wording',()=>{
 assert.equal(evidenceAdmission({key:'structured-data',status:'Pass'}),'','Existing strengths are not proposed defects');
 const pages=[{url,text:'We serve 23 cities. Repair service. Call for a visit.',structuredData:[{areaServed:['Austin','Buda']}]}];
 const claim={kind:'count',url,path:['structuredData',0,'areaServed'],observed:20,expected:23,expectedApproved:true,expectedEvidence:{url,excerpt:'We serve 23 cities.'}};
 for(const problem of ['Only twenty cities','Coverage fidelity could be enhanced','An attractive opportunity']){
  assert.match(evidenceAdmission({...task,key:'structured-data',problem,claim},{pages}),/does not match original/);
  assert.equal(evidenceAdmission({...task,key:'structured-data',problem,claim:{...claim,observed:2}},{pages}),'');
  assert.ok(evidenceAdmission({...task,key:'structured-data',problem},{pages}));
 }
 assert.match(evidenceAdmission({...task,key:'structured-data',evidence:[],claim:{...claim,observed:2}},{pages:pages.map(p=>({...p,evidenceProjection:{complete:true}}))}),/Projected evidence/);
 assert.ok(evidenceAdmission({...task,claim:{...claim,path:['__proto__']}},{pages}));
 assert.ok(evidenceAdmission({...task,evidence:[{url,excerpt:'Invented service claim'}]},{pages}));
 assert.ok(recommendationRejection({...task,claim:{kind:'absence'}},{pages}));
});
