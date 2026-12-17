import {keyNames,providerFailureDetails,type Provider} from './intelligenceProviders.js';
export async function providerConnectivity(provider:Provider,model:string){
  const key=process.env[keyNames[provider]];
  if(!key)return {provider,model,connected:false,modelAccessible:false,detail:'Missing '+keyNames[provider]+'. Configure the backend environment and restart.'};
  const headers:Record<string,string>={};let url:string;
  if(provider==='claude'){url='https://api.anthropic.com/v1/models/'+encodeURIComponent(model);headers['x-api-key']=key;headers['anthropic-version']='2026-10-21';}
  else if(provider==='gemini'){url='https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model);headers['x-goog-api-key']=key;}
  else if(provider==='openai'){url='https://api.openai.com/v1/models/'+encodeURIComponent(model);headers.Authorization='Bearer '+key;}
  else return {provider,model,connected:false,modelAccessible:false,detail:'Connectivity checks support OpenAI, Claude and Gemini.'};
  try{
    const response=await fetch(url,{headers,signal:AbortSignal.timeout(15000),redirect:'error'});
    const body=await response.json().catch(()=>({}));
    if(!response.ok){const details=providerFailureDetails(response,body);return {provider,model,connected:false,modelAccessible:false,httpStatus:response.status,detail:details.message??'Provider metadata request failed. Check credentials, model access, billing and quota.'};}
    const searchSupported=provider==='claude'?body.capabilities?.server_tools?.web_search?.supported:undefined;
    const generationSupported=provider==='gemini'?body.supportedGenerationMethods?.includes('generateContent'):undefined;
    return {provider,model,connected:true,modelAccessible:true,searchSupported,generationSupported,compatible:searchSupported!==false&&generationSupported!==false,detail:'Model metadata accessible. Native search compatibility is documented for the preset; execution, billing and quota are verified only by an authorized search measurement. No paid generation performed.'};
  }catch{return {provider,model,connected:false,modelAccessible:false,detail:'Provider metadata check timed out or could not connect. Check network access and retry.'};}
}
