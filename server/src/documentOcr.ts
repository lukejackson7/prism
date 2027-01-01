import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

/** Local-only optional OCR; no provider, installation, network or shell interpolation. */
export async function documentOcr(image:Uint8Array){
 if(process.platform!=='win32')throw Error('Local document OCR unavailable on this platform');
 const folder=await mkdtemp(path.join(tmpdir(),'prism-document-')),file=path.join(folder,'page.png');
 try{
  await writeFile(file,image);
  const result=await promisify(execFile)('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',fileURLToPath(new URL('../../scripts/document-ocr.ps1',import.meta.url)),'-ImagePath',file],{timeout:10000,maxBuffer:100000,windowsHide:true,encoding:'utf8'});
  if(!result.stdout.trim())throw Error('No extractable local OCR text');
  return result.stdout.trim();
 }finally{await unlink(file).catch(()=>{});await rmdir(folder).catch(()=>{});}
}
