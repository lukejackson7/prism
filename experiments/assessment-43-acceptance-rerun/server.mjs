import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const server=http.createServer((req,res)=>{
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end('Test server: submissions disabled');return;}
 const url=new URL(req.url,'http://127.0.0.1');
 const parts=decodeURIComponent(url.pathname).split('/').filter(Boolean);
 const variant=parts.shift();
 if(!['baseline','candidate'].includes(variant)||parts.some(p=>p==='..')){res.writeHead(404);res.end('Not retained');return;}
 const base=path.resolve(root,variant,'site');
 let file=path.resolve(base,...parts);
 if(!file.startsWith(base+path.sep)&&file!==base){res.writeHead(403);res.end();return;}
 if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
 if(!fs.existsSync(file)){res.writeHead(404);res.end('Not retained');return;}
 let body=fs.readFileSync(file,'utf8');
 body=body.replaceAll('href="/','href="/'+variant+'/');
 res.setHeader('Content-Type','text/html; charset=utf-8');res.end(req.method==='HEAD'?'':body);
});
server.listen(3044,'127.0.0.1',()=>console.log('Acceptance reconstruction: http://127.0.0.1:3044/baseline/ and /candidate/'));
