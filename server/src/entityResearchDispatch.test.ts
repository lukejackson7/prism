import test from 'node:test';
import assert from 'node:assert/strict';
import {db,migrateCore} from './db.js';
import {initIntelligence,write,rows} from './intelligenceStore.js';
import {initResearchBudgets,researchCommitted} from './researchBudget.js';
import {initRuntimeDiagnostics,withResearchDiagnostics} from './runtimeDiagnostics.js';
import {ecosystemSearchQuote,dispatchEcosystemSearch} from './ecosystemDispatch.js';
import {ProviderError} from './intelligenceProviders.js';

test('same-family follow-up and transient retry execute only the selected exact question with retained costs',async()=>{
 migrateCore();initIntelligence(false);initRuntimeDiagnostics();initResearchBudgets();
 process.env.OPENAI_API_KEY='fixture-never-live';
 const op='exact-question-dispatch',url='https://fixture.example/';
 const text='Fixture holds North Institute certification and South Guild membership.';
 const leads=['North Institute certification','South Guild membership'].map(subject=>({dimension:'credentials',subject,
  rationale:'Check this specific named relationship with its original issuer before presenting it to buyers.',
  buyerQuestion:'Which original record confirms this provider relationship?',query:`Fixture ${subject} original record`,evidence:[{url,excerpt:text}]}));
 const raw={url,pages:[{url,text}],analysis:{identity:{value:'Fixture'},researchLeads:leads}};
 write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.operation.'+op,JSON.stringify({id:op,maxBudget:2,phase:'complete',groups:[],items:[]}));
 try{await withResearchDiagnostics(op,async()=>{
  const full=ecosystemSearchQuote(raw,1);assert.equal(full.requests.length,4);
  const q=ecosystemSearchQuote(raw,1,'openai',[],[leads[1].query]);assert.equal(q.requests.length,1);
  let calls=0;
  const search=async(_provider:any,_model:any,prompt:string)=>{
   calls++;assert.ok(prompt.includes('Question: '+leads[1].query+'.'));
   if(calls===1)throw new ProviderError('rate_limit','Explicit transient fixture rejection',{apiSucceeded:false,providerError:{httpStatus:429,code:'rate_limit',type:null,message:null,requestId:'fixture-retry',retryAfterSeconds:0,rateLimits:{}}});
   return {model:'fixture',answer:'No eligible source found',complete:true,searches:1,citations:[],sources:[],input:100,output:100,reported:null};
  };
  const result=await dispatchEcosystemSearch(raw,1,{approved:true,token:q.token},'openai',search,[],[leads[1].query]);
  assert.equal(calls,2);assert.equal(result.coverage.length,2);
  assert.ok(result.coverage.every(c=>c.query===leads[1].query));
  assert.equal(result.coverage.filter(c=>c.status==='ecosystem_complete').length,1);
  assert.equal(rows('SELECT run_id FROM research_request_budgets WHERE operation_id=?',op).length,2);
  assert.ok(researchCommitted(op)>0&&researchCommitted(op)<=2);
  const other=ecosystemSearchQuote(raw,1,'openai',[],[leads[0].query]);
  assert.equal(other.requests.length,1);assert.equal(other.requests[0].cached,false,'One issuer result cannot complete a different question');
 });}finally{delete process.env.OPENAI_API_KEY;db.close();}
});
