import robotsParser from 'robots-parser';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import path from 'node:path';
import {documentOcr} from './documentOcr.js';
import {normalizeWebsite,pinnedDocumentRequest,scopedUrl,agentName,type Transport} from './crawlNetwork.js';

/** Inspection of explicitly discovered PDF pages; local OCR is optional and attributed. No inferred facts. */
export async function extractDocumentPages(bytes:Uint8Array,url:string,pageNumbers:number[]){
 const {getDocument}=await import('pdfjs-dist/legacy/build/pdf.mjs');
 const standardFontDataUrl=path.join(path.dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json')),'standard_fonts').replace(/\\/g,'/')+'/';
 const task=getDocument({data:new Uint8Array(bytes),standardFontDataUrl,isEvalSupported:false,disableFontFace:true,useSystemFonts:false,useWorkerFetch:false});
 const timer=setTimeout(()=>void task.destroy(),15000);
 try{
  const doc=await task.promise;
  const selected=[...new Set(pageNumbers)].filter(n=>Number.isInteger(n)&&n>0&&n<=doc.numPages).slice(0,3);
  if(!selected.length)throw Error('Requested PDF page unavailable');
  const pages=[];
  for(const n of selected){
   const page=await doc.getPage(n),text=await page.getTextContent();
   let value=text.items.map(i=>'str' in i?i.str+('hasEOL' in i&&i.hasEOL?'\n':' '):'').join('').trim(),extraction='PDF text';
   if(!value){
    const {createCanvas}=await import('@napi-rs/canvas');
    const viewport=page.getViewport({scale:Math.min(1.6,Math.sqrt(2_000_000/(page.view[2]*page.view[3])))});
    const canvas=createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height));
    await page.render({canvasContext:canvas.getContext('2d') as any,canvas:canvas as any,viewport}).promise;
    const image=canvas.toBuffer('image/png');
    if(image.length>2*1024*1024)throw Error('PDF page image exceeds OCR bound');
    value=await documentOcr(image);extraction='Local OCR; independently verify exact claims against the original page image';
   }
   if(value.length>24000)throw Error('PDF page text exceeds inspection bound');
   if(!value)continue;
   const annotations=await page.getAnnotations();
   const links=[...new Set<string>([...annotations.map(a=>a.url).filter((u):u is string=>typeof u==='string'),...Array.from(value.matchAll(/\b(?:https?:\/\/|www\.)[^\s<>]+/g),m=>m[0].startsWith('www.')?'https://'+m[0]:m[0])])];
   pages.push({url:url+'#page='+n,documentUrl:url,documentPage:n,documentPages:doc.numPages,documentHash:createHash('sha256').update(bytes).digest('hex'),extraction,status:200,text:value,links,structuredData:[]});
  }
  if(!pages.length)throw Error('PDF has no extractable text on requested pages; image/OCR verification required');
  return pages;
 }finally{clearTimeout(timer);await task.destroy();}
}
export async function inspectSourceDocument(raw:string,transport:Transport=pinnedDocumentRequest){
 const root=normalizeWebsite(raw),requested=Number(new URL(raw).hash.match(/^#page=(\d+)$/)?.[1]??1);
 let url=root;
 for(let redirects=0;redirects<=4;redirects++){
  const policy=await transport(new URL('/robots.txt',url).href,12000);
  if(![200,404,410].includes(policy.status)||policy.status===200&&/^\s*</.test(policy.body))throw Error('Document robots policy unavailable');
  const rules=robotsParser(new URL('/robots.txt',url).href,policy.status===200?policy.body:'');
  if(rules.isAllowed(url,agentName)===false)throw Error('Document disallowed by robots.txt');
  const wait=(rules.getCrawlDelay(agentName)??0)*1000;
  if(wait>10000)throw Error('Document crawl delay exceeds inspection bound');
  if(wait)await new Promise(resolve=>setTimeout(resolve,wait));
  const response=await transport(url,12000);
  if([301,302,303,307,308].includes(response.status)&&response.headers.location){url=scopedUrl(response.headers.location,url,root);continue;}
  if(response.status!==200||!/^application\/(?:pdf|octet-stream)\b/i.test(String(response.headers['content-type']))||!response.bytes?.subarray(0,5).equals(Buffer.from('%PDF-')))throw Error('Expected original PDF document; HTTP '+response.status+' '+String(response.headers['content-type']));
  const pages=await extractDocumentPages(response.bytes,url,[requested]);
  return {url:root,pages,score:0,findings:[],limitations:['Source-only PDF inspection; score is a storage placeholder, not a technical assessment. Only requested pages inspected; OCR is labeled and requires independent visual verification. No endorsement, payment, completion or outcome inferred.']};
 }
 throw Error('Document redirect bound exceeded');
}
