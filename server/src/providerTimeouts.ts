import {currentResearchId,currentDiagnosticRun,recordDiagnostic} from './runtimeDiagnostics.js';
import {ProviderError} from './intelligenceProviders.js';

const stages={
  discovery:{env:'PRISM_DISCOVERY_TIMEOUT_MS',ms:300000,label:'Business discovery'},
  visibility:{env:'PRISM_VISIBILITY_TIMEOUT_MS',ms:120000,label:'AI visibility measurement'},
  analysis:{env:'PRISM_ANALYSIS_TIMEOUT_MS',ms:180000,label:'Website evidence analysis'}
} as const;
export type ProviderStage=keyof typeof stages;
export function providerTimeoutMs(stage:ProviderStage){
  const config=stages[stage],raw=process.env[config.env];
  if(raw===undefined||raw.trim()==='')return config.ms;
  const value=Number(raw);
  if(!Number.isInteger(value)||value<1000||value>1800000)throw new Error(config.env+' must be an integer between 1000 and 1800000 milliseconds.');
  return value;
}
export function isProviderTimeout(error:unknown):boolean{
  if(!error||typeof error!=='object')return false;
  const e=error as {name?:string;code?:string;message?:string;cause?:unknown};
  return e.name==='TimeoutError'||['ETIMEDOUT','UND_ERR_CONNECT_TIMEOUT','UND_ERR_HEADERS_TIMEOUT','UND_ERR_BODY_TIMEOUT'].includes(e.code??'')||
    /(?:operation was aborted due to timeout|request timed out)/i.test(e.message??'')||!!e.cause&&isProviderTimeout(e.cause);
}
export function providerTimeoutError(stage:string,ms?:number){
  return new ProviderError('provider_timeout',stage+': the provider request timed out'+(ms?' after '+ms/1000+' seconds':'')+'. Completion and billing are uncertain; its reservation is retained. Use Continue research to explicitly authorize a replacement request.',{apiSucceeded:false,stage,completionUncertain:true});
}
const waiting=new Map<number,()=>void>();
export function expireProviderWait(runId:number){waiting.get(runId)?.();}
// The deadline covers response headers AND consumption of the response body.
export async function withProviderTimeout<T>(stage:ProviderStage,request:(signal:AbortSignal)=>Promise<T>,metadata:{provider?:string;model?:string}={}):Promise<T>{
  const ms=providerTimeoutMs(stage),signal=AbortSignal.timeout(ms);
  const researchId=currentResearchId(),runId=currentDiagnosticRun(),started=performance.now();
  const info={stage:'provider_execution',...metadata,runId,timeoutMs:ms};
  recordDiagnostic(researchId,'provider_started',info);
  let timer:ReturnType<typeof setTimeout>|undefined;
  const deadline=new Promise<never>((_,reject)=>{const expire=()=>reject(providerTimeoutError(stages[stage].label,ms));if(runId)waiting.set(runId,expire);timer=setTimeout(expire,ms);});
  try{const result=await Promise.race([Promise.resolve().then(()=>request(signal)),deadline]),r=result as Record<string,any>;
    recordDiagnostic(researchId,'provider_finished',{...info,durationMs:performance.now()-started,httpStatus:r?.httpStatus,requestId:r?.requestId,inputTokens:r?.input,outputTokens:r?.output,reported:r?.reported,apiSucceeded:true});return result;
  }catch(e){const error=!(e instanceof ProviderError)&&(signal.aborted||isProviderTimeout(e))?providerTimeoutError(stages[stage].label,signal.aborted?ms:undefined):e;
    const failure=error instanceof ProviderError?error:undefined;
    recordDiagnostic(researchId,'provider_finished',{...info,durationMs:performance.now()-started,category:failure?.category??'request_failure',httpStatus:failure?.response?.providerError?.httpStatus,requestId:failure?.response?.providerError?.requestId,code:failure?.response?.providerError?.code,completionUncertain:failure?.response?.completionUncertain??false,apiSucceeded:false});throw error;
  }finally{if(timer)clearTimeout(timer);if(runId)waiting.delete(runId);}
}
