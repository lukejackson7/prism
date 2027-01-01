import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const scenarios=['01-premier-technical-entity','02-strategic-evidence','03-external-profile'];
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Cache-Control','no-store');
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; form-action 'self'; frame-src 'none'");
 try{
  const parts=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname).split('/').filter(Boolean);
  const [scenario,variant,surface,...rest]=parts;
  if(!scenarios.includes(scenario)||!['baseline','candidate'].includes(variant)||parts.some(p=>p==='..'||p.includes('\\'))){res.writeHead(404);res.end('Not retained');return;}
  const base=path.join(root,scenario,variant);
  if(surface==='account'&&scenario==='03-external-profile'){
   const file=path.join(base,'account/profile.json');
   if(req.method==='POST'){
    if(variant!=='candidate'||rest.join('/')!=='profile.json'){res.writeHead(405);res.end();return;}
    if(fs.existsSync(path.join(root,scenario,'results/frozen-candidate.json'))){res.writeHead(423);res.end('Candidate frozen for independent validation');return;}
    if(req.headers['x-fixture-role']!=='fixture-owner'){res.writeHead(403);res.end('Local fixture role required');return;}
    let body='';for await(const chunk of req){body+=chunk;if(body.length>16000)throw Error('Oversized local request');}
    const input=JSON.parse(body),before=JSON.parse(fs.readFileSync(file,'utf8'));
    if(input.revision!==before.revision){res.writeHead(409);res.end('Revision conflict');return;}
    const after={...before};for(const key of ['name','phone','website','description'])if(key in input){if(typeof input[key]!=='string'||input[key].length>5000)throw Error('Invalid field');after[key]=input[key];}after.revision++;
    const logFile=path.join(base,'account/activity.json'),log=JSON.parse(fs.readFileSync(logFile,'utf8'));
    log.push({at:new Date().toISOString(),actor:'synthetic fixture-owner',before,after});fs.writeFileSync(file,JSON.stringify(after,null,2));fs.writeFileSync(logFile,JSON.stringify(log,null,2));
    res.setHeader('Content-Type','application/json');res.end(JSON.stringify(after));return;
   }
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
   const profile=JSON.parse(fs.readFileSync(file,'utf8'));
   if(rest.join('/')==='profile.json'){res.setHeader('Content-Type','application/json');res.end(req.method==='HEAD'?'':JSON.stringify(profile));return;}
   const edit=rest.join('/')==='edit';
   res.setHeader('Content-Type','text/html; charset=utf-8');
   const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Isolated account fixture</title><style>body{font:18px/1.6 system-ui;max-width:60rem;margin:auto;padding:1rem;overflow-wrap:anywhere}label{display:block}input,textarea{display:block;width:95%;max-width:35rem}aside{border:2px solid;padding:1rem}</style></head><body><aside>ISOLATED ACCOUNT FIXTURE — not the real publisher. Local owner role is synthetic. No real account, verification, moderation, distribution or analytics.</aside><main><h1>${esc(profile.name)}</h1><p>Phone: <a href="tel:${esc(profile.phone.replace(/[^+0-9]/g,''))}">${esc(profile.phone)}</a></p><p>Website: <span>${esc(profile.website)}</span></p><p>${esc(profile.description)}</p>${edit?`<form id="profile"><label>Name<input name="name" value="${esc(profile.name)}"></label><label>Phone<input name="phone" value="${esc(profile.phone)}"></label><label>Website<input name="website" value="${esc(profile.website)}"></label><label>Description<textarea name="description">${esc(profile.description)}</textarea></label><button>Save to local fixture</button></form><output id="result"></output><script>document.querySelector('form').onsubmit=async(e)=>{e.preventDefault();const values=Object.fromEntries(new FormData(e.target));values.revision=${profile.revision};const r=await fetch('profile.json',{method:'POST',headers:{'Content-Type':'application/json','X-Fixture-Role':'fixture-owner'},body:JSON.stringify(values)});document.querySelector('output').textContent=r.ok?'Saved locally; reload to inspect.':await r.text();};</script>`:`<a href="edit">Edit local fixture</a>`}</main></body></html>`;
   res.end(req.method==='HEAD'?'':html);return;
  }
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end('No real submissions authorized');return;}
  if(!['site','deliverables'].includes(surface)){res.writeHead(404);res.end();return;}
  const dir=path.resolve(base,surface);let target=path.resolve(dir,...rest);if(target!==dir&&!target.startsWith(dir+path.sep)){res.writeHead(403);res.end();return;}
  if(fs.existsSync(target)&&fs.statSync(target).isDirectory())target=path.join(target,'index.html');
  if(!fs.existsSync(target)){res.writeHead(404);res.end('Not retained');return;}
  const ext=path.extname(target),types={'.html':'text/html; charset=utf-8','.json':'application/json','.md':'text/plain; charset=utf-8','.txt':'text/plain; charset=utf-8','.css':'text/css','.js':'application/javascript','.png':'image/png'};
  res.setHeader('Content-Type',types[ext]??'application/octet-stream');let body=fs.readFileSync(target);
  if(ext==='.html')body=Buffer.from(body.toString().replaceAll('href="/','href="/'+scenario+'/'+variant+'/site/').replaceAll('src="/','src="/'+scenario+'/'+variant+'/site/'));
  res.end(req.method==='HEAD'?'':body);
 }catch(e){res.writeHead(400);res.end('Fixture request rejected: '+e.message);}
});
server.listen(3051,'127.0.0.1',()=>console.log('Isolated suite preview http://127.0.0.1:3051/{scenario}/{baseline|candidate}/site/; external fixture /account/'));
