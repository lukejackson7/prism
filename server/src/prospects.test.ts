import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type {AddressInfo} from 'node:net';

process.env.DATABASE_PATH=':memory:';
const {db}=await import('./db.js');
const {csvRows,opportunityAssessment,initProspects,prospectsRouter}=await import('./prospects.js');

test('CSV parses BOM, quoted commas, embedded quotes and multiline notes',()=>{
  const [row]=csvRows('\uFEFFWebsite,Contact Name,Notes\r\nexample.com,"Jones, Jo","Line ""one""\r\nLine two"');
  assert.deepEqual(row,{website:'example.com',contact_name:'Jones, Jo',notes:'Line "one"\r\nLine two'});
  assert.throws(()=>csvRows('website,Website\nx,y'));
});
test('opportunity reports evidence coverage and the weighted complete score',()=>{
  const value=(v:number)=>({value:v,evidence:'Operator assessment'});
  assert.deepEqual(opportunityAssessment({deficiencies:value(100)}).possibleRange,[30,100]);
  assert.equal(opportunityAssessment({deficiencies:value(100)}).score,null);
  assert.equal(opportunityAssessment({deficiencies:value(100),competitor_gap:value(50),commercial_value:value(20),buying_relevance:value(60),qualification:value(40)}).score,60);
  assert.throws(()=>opportunityAssessment({commercial_value:{value:100,evidence:''}}));
});
test('CRM migration, queue review, import merge, assignment, editing and archive',async t=>{
  const legacy=db.prepare("INSERT INTO prospects(business_name,website) VALUES('Original','http://www.example.com/about')").run().lastInsertRowid;
  initProspects();initProspects();
  const app=express();app.use(express.json(),prospectsRouter);
  app.use(((e,req,res,next)=>res.status(e.status||400).json({error:e.message})) as express.ErrorRequestHandler);
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise<void>(resolve=>server.close(()=>resolve())));
  const base='http://127.0.0.1:'+(server.address() as AddressInfo).port;
  const call=(path:string,data?:unknown,method=data?'POST':'GET')=>fetch(base+path,{method,headers:{'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
  const m=Number(db.prepare("INSERT INTO markets(name,industry,location) VALUES('Roofers','Roofing','Austin')").run().lastInsertRowid);
  assert.equal((await call('/prospects',{website:'example.com'})).status,409);
  const csv=new FormData();csv.append('file',new Blob(['website,contact_name,market,notes\nexample.com,"Doe, Jan",Roofers,"Public\ncontact"']),'import.csv');
  const preview=await (await fetch(base+'/prospects/import/preview',{method:'POST',body:csv})).json();
  assert.equal(preview.rows[0].duplicate_id,legacy);
  assert.deepEqual(await (await call('/prospects/import',{rows:preview.rows,merge:true})).json(),{imported:0,merged:1,skipped:0});
  const original=await (await call('/prospects/'+legacy)).json();
  assert.equal(original.business_name,'Original');assert.equal(original.market_id,m);assert.equal(original.contact_name,'Doe, Jan');
  assert.equal((await call('/discovery',{rows:[{website:'example.org'},{website:'www.example.org'}]})).status,201);
  const queue=await (await call('/discovery')).json();assert.equal(queue[0].duplicate,1);
  const {id}=await (await call('/discovery/'+queue[1].id+'/review',{action:'accept'})).json();
  assert.equal((await call('/discovery/'+queue[0].id+'/review',{action:'accept'})).status,409);
  assert.equal((await (await call('/discovery/'+queue[0].id+'/review',{action:'merge'})).json()).id,id);
  assert.equal((await call('/prospects/bulk-market',{ids:[id,99999],market_id:m})).status,404);
  assert.equal((await (await call('/prospects/'+id)).json()).market_id,null);
  await call('/prospects/bulk-market',{ids:[id],market_id:m});
  const edited=await (await call('/prospects/'+id,{outreach_status:'Qualified',aliases:['Example Group'],notes:'Interested'},'PATCH')).json();
  assert.equal(edited.market_id,m);assert.equal(edited.outreach_status,'Qualified');assert.equal(edited.aliases,'["Example Group"]');
  assert.match(await (await call('/prospects/export')).text(),/"Doe, Jan"/);
  await call('/prospects/'+id+'/archive',{});
  assert.equal((await (await call('/prospects')).json()).length,1);
  assert.equal((await (await call('/prospects/'+id)).json()).notes,'Interested');
});
