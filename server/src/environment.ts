import {config} from 'dotenv';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

export const projectRoot=fileURLToPath(new URL('../../',import.meta.url));
export const envPath=path.join(projectRoot,'.env');
// Resolve from the project, not the caller's working directory. Never load real keys in tests.
export function loadEnvironment(file=envPath,target:NodeJS.ProcessEnv=process.env){return config({path:file,processEnv:target as Record<string,string>});}
export const environmentResult=process.env.NODE_ENV!=='test'?loadEnvironment():undefined;
export const databasePath=process.env.DATABASE_PATH
  ? (process.env.DATABASE_PATH===':memory:'?':memory:':path.resolve(projectRoot,process.env.DATABASE_PATH))
  : path.join(projectRoot,'data','aeo.db');
export function keyProblem(value:string|undefined){
  if(!value?.trim())return 'Set OPENAI_API_KEY in the project .env and restart Prism.';
  if(value!==value.trim()||/[\s"']/.test(value))return 'Remove whitespace or embedded quotes from OPENAI_API_KEY and restart Prism.';
  if(/^(?:your[-_ ]|replace|placeholder|sk[-_](?:your|example|test)|changeme)/i.test(value))return 'Replace the placeholder OPENAI_API_KEY in .env and restart Prism.';
  return null;
}
