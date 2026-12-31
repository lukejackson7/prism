import test from 'node:test';
import assert from 'node:assert/strict';
import {validatedResearchLeads,semanticDiscovery,semanticResearchContext,validatedResearchInterventions} from './semanticResearch.js';
import {ecosystemPlan} from './ecosystemResearch.js';
import {entityResearchAgenda} from './entityIntelligence.js';
import {actionableIntelligence} from './actionableIntelligence.js';
import {sourcePreparationOpportunities} from './holisticStrategy.js';

const url='https://roof.example/';
const text='Example Roofing is a GAF Master Elite® contractor. Project Financing Available. Dedicated Project Manager. Email Admin@roof.example.';
const lead={dimension:'credentials',subject:'GAF Master Elite® contractor',rationale:'The named manufacturer designation can be checked against its original issuer rather than an unrelated directory.',buyerQuestion:'Can buyers check this contractor designation with GAF?',query:'"Example Roofing" "GAF" "Master Elite" contractor directory',evidence:[{url,excerpt:text}]};
const raw={url,pages:[{url,text}],analysis:{identity:{value:'Example Roofing'},differentiators:[{url,excerpt:text,value:'GAF Master Elite® contractor',confidence:'high'}],researchLeads:[lead]}};

test('semantic designation leads do not depend on credential keywords; exact provenance is mandatory',()=>{
 assert.equal(ecosystemPlan(raw).questions[0].kind,'credential verification');
 assert.match(ecosystemPlan(raw).questions[0].query,/GAF.*Master Elite/);
 assert.equal(validatedResearchLeads({...raw,pages:[]},[lead]).length,0);
 assert.equal(validatedResearchLeads(raw,[{...lead,subject:'invented designation'}]).length,0);
 assert.equal(validatedResearchLeads(raw,[{...lead,evidence:[{url:'https://other.example/',excerpt:text}]}]).length,0);
 const paraphrase={...lead,subject:'GAF Master Elite® contractor',rationale:'Verify the manufacturer relationship and the applicability of the original business record before proposing any intervention.'};
 assert.equal(validatedResearchLeads(raw,[paraphrase]).length,1);
});
test('ordinary financing, emails and project managers do not become original research through incidental words',()=>{
 const legacy={...raw,analysis:{...raw.analysis,researchLeads:undefined}};
 assert.deepEqual(entityResearchAgenda(legacy,{}).researchLeads,[]);
 assert.equal(ecosystemPlan(legacy).questions.some(q=>q.kind==='original evidence and publication'),false);
 assert.equal(semanticDiscovery(raw,'{"researchLeads":[],"sources":[]}',[]).researchLeads.length,0);
});
test('model source metadata is discovery only and may enrich only provider-returned URLs',()=>{
 const result=semanticDiscovery(raw,JSON.stringify({researchLeads:[lead],sources:[{url:'https://gaf.example/record',title:'Example Roofing',excerpt:'Discovery only'},{url:'https://invented.example/',title:'Invented',excerpt:'Not returned by provider'}]}),['https://gaf.example/record']);
 assert.equal(result.sources.length,1);assert.equal(result.researchLeads.length,1);
 assert.doesNotMatch(JSON.stringify(result),/identity.*matched|verified.*true/);
 assert.ok(semanticResearchContext(raw).length<30000);
});
test('independent inspected sources enter external reviews without any measurement citations',()=>{
 const source={url:'https://publisher.example/record',status:'inspected',identity:'matched',passages:[{url:'https://publisher.example/record',excerpt:'Example Roofing official website roof.example'}]};
 const result=actionableIntelligence({...raw,ecosystemResearch:{sources:[source]}},{},[]);
 assert.equal(result.externalSourceReviews.length,1);
 assert.equal(result.externalSourceReviews[0].inspectionStatus,'inspected');
 assert.equal(result.externalSourceReviews[0].representationStatus,'Present; individual claims require review');
});
test('off-site packet requires inspected current record, exact official copy and an inspected update process; no consent invented',()=>{
 const target='https://publisher.example/roofing/example',before={url:target,excerpt:'Example Roofing provides roofing services. Claim this business to update its information.'};
 const after={url,excerpt:'Example Roofing provides metal roof repairs and replacements in Austin.'};
 const process={url:target,excerpt:'Claim this business to update its information.'};
 const finding={targetUrl:target,before,after,process,proposedText:after.excerpt,buyerBenefit:'Help customers identify whether metal roof repair is offered before choosing a contractor.'};
 const context={...raw,pages:[{url,text:after.excerpt}],ecosystemResearch:{sources:[{url:target,status:'inspected',identity:'matched',passages:[before]}],findings:[finding]}};
 assert.equal(validatedResearchInterventions(context,[finding]).length,1);
 const [o]=sourcePreparationOpportunities(context);
 assert.equal(o.offsitePreparation,true);assert.match(o.work,/Do not submit/);assert.equal(o.externalReview,undefined);
 assert.equal(validatedResearchInterventions(context,[{...finding,proposedText:'Invented services'}]).length,0);
 assert.equal(validatedResearchInterventions(context,[{...finding,process:{...process,excerpt:'Email us a guaranteed placement request.'}}]).length,0);
 assert.equal(validatedResearchInterventions({...context,ecosystemResearch:{...context.ecosystemResearch,sources:[{...context.ecosystemResearch.sources[0],identity:'unresolved'}]}},[finding]).length,0);
 const current={...context,ecosystemResearch:{...context.ecosystemResearch,officialPages:context.pages,expiresAt:new Date(Date.now()+86400000).toISOString()}};
 const plan=actionableIntelligence(current,{},[]);
 assert.ok(plan.confirmedImplementationOpportunities.some((o:any)=>o.offsitePreparation),'Supported drafting work reaches executable opportunity planning');
 assert.ok(plan.initialProject.oneDayScope.recommended.some((r:any)=>r.id.startsWith('source-preparation:')),'The exact packet can enter the bounded selected scope');
});
