// Child-process fixture used only by restart.test.ts. No real website or provider traffic.
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import {createApp} from './app.js';
import {db} from './db.js';
const realFetch=globalThis.fetch;
globalThis.fetch=async(url)=>{
  if(url!=='https://api.openai.com/v1/responses')throw Error('Unexpected fixture request');
  if(process.argv[2]==='seed'){process.stdout.write('DISPATCHED');process.exit(0);}
  throw Error('Restart attempted to repeat an uncertain paid request');
};
const app=createApp(async(url)=>({url,score:80,pages:[{url,text:'Copper Ridge offers roof repair serving Austin, Texas.',title:'Copper Ridge',links:[]}],findings:[],identity:{},limitations:[]}) as any);
if(process.argv[2]==='seed'){
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');
  const base='http://127.0.0.1:'+(server.address() as AddressInfo).port+'/api';
  const post=async(path:string,body:unknown)=>{const r=await realFetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error(await r.text());return r.json();};
  const op=await post('/research',{kind:'analyze',website:'https://restart.example/',maxBudget:1});
  await post('/research/'+op.id+'/authorize',{approved:true,maxBudget:1});
  setTimeout(()=>process.exit(2),10000);
}else{
  setTimeout(()=>{
    const op=JSON.parse((db.prepare("SELECT value FROM settings WHERE key LIKE 'research.operation.%'").get() as any).value);
    process.stdout.write(JSON.stringify({phase:op.phase,error:op.error,runs:db.prepare('SELECT count(*) FROM market_runs').pluck().get(),status:db.prepare('SELECT status FROM provider_responses').pluck().get(),reserved:db.prepare('SELECT sum(reserved) FROM provider_usage').pluck().get()}));
    db.close();process.exit(0);
  },750);
}
