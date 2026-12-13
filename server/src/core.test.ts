import {test} from 'node:test';
import assert from 'node:assert/strict';
import type {AddressInfo} from 'node:net';
import {createApp} from './app.js';
import {db,migrateCore} from './db.js';

test('upgrade preserves v1 rows and invalidates unsupported scores',()=>{
  const id=db.prepare("INSERT INTO prospects(business_name,website,opportunity_score,technical_score) VALUES('Migration fixture','https://example.org',80,100)").run().lastInsertRowid;
  const audit=db.prepare("INSERT INTO audits(prospect_id,url,status,score,findings) VALUES(?,'https://example.org','complete',100,?)").run(id,JSON.stringify({pages:[]}));
  db.prepare('UPDATE prospects SET last_audit_id=? WHERE id=?').run(audit.lastInsertRowid,id);
  migrateCore();migrateCore();
  const row=db.prepare('SELECT business_name,opportunity_score,technical_score FROM prospects WHERE id=?').get(id);
  assert.deepEqual(row,{business_name:'Migration fixture',opportunity_score:null,technical_score:null});
  assert.equal(db.pragma('foreign_keys',{simple:true}),1);
});
test('API validates origins and settings and records failed attempts without a score',async()=>{
  let config:unknown;
  const app=createApp(async(_url,options)=>{config=options;throw new Error('Fixture site returned no HTML')});
  const server=app.listen(0,'127.0.0.1');
  await new Promise<void>(resolve=>server.once('listening',resolve));
  const base='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api';
  const send=(path:string,body:unknown,method='POST',origin?:string)=>fetch(base+path,{method,headers:{'Content-Type':'application/json',...(origin?{Origin:origin}:{})},body:JSON.stringify(body)});
  try {
    assert.equal((await send('/markets',{},'POST','https://other.example')).status,403);
    assert.equal((await send('/settings',{max_pages:99},'PUT')).status,400);
    assert.equal((await send('/settings',{max_pages:2,delay_ms:350,timeout_ms:4000},'PUT')).status,200);
    const m=await send('/markets',{name:'Austin roofing',industry:'Roofing',location:'Austin',categories:['Roof replacement'],intent:'Hire a contractor'});
    assert.equal(m.status,201);
    const job=await send('/audits',{url:'example.org'});
    assert.equal(job.status,202);
    const result=await (await fetch(base+'/audits/'+(await job.json()).id)).json();
    assert.equal(result.status,'failed');assert.equal(result.score,null);
    assert.match(result.findings.error,/no HTML/);
    assert.deepEqual(config,{maxPages:2,delay:350,timeout:4000});
    const overview=await fetch(base+'/overview');assert.equal(overview.status,200,await overview.text());
  }finally{await new Promise<void>(resolve=>server.close(()=>resolve()))}
});
