import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {createServer} from 'vite';
import {createApp} from './app.js';
import {db} from './db.js';

test('frontend /api proxy reaches the backend on a configured port without returning the API credential',async()=>{
  const previousPort=process.env.PORT;
  process.env.OPENAI_API_KEY='fixture-secret-never-return-to-browser';
  const backend=createApp().listen(0,'127.0.0.1');await once(backend,'listening');
  process.env.PORT=String((backend.address() as AddressInfo).port);
  let frontend:Awaited<ReturnType<typeof createServer>>|undefined;
  try{
    frontend=await createServer({mode:'test',server:{port:0,strictPort:false},logLevel:'silent'});
    await frontend.listen();
    const port=(frontend.httpServer!.address() as AddressInfo).port;
    const response=await fetch('http://127.0.0.1:'+port+'/api/intelligence/settings');
    assert.equal(response.status,200);
    const text=await response.text();assert.equal(text.includes(process.env.OPENAI_API_KEY),false);
    const settings=JSON.parse(text);assert.equal(settings.providers.find((p:any)=>p.provider==='openai').configured,true);
    assert.equal(settings.checks.find((c:any)=>c.name==='API key availability').status,'PASS');
  }finally{
    await frontend?.close();backend.close();backend.closeAllConnections();db.close();
    if(previousPort===undefined)delete process.env.PORT;else process.env.PORT=previousPort;
    delete process.env.OPENAI_API_KEY;
  }
});
