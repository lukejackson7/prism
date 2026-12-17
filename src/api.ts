import { useEffect, useState } from 'react';
export async function request<T>(path:string, body?:unknown, method=body===undefined?'GET':'POST',options:{signal?:AbortSignal}={}):Promise<T> {
  const response=await fetch('/api'+path,{method,headers:body===undefined?{}:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:options.signal});
  const value=await response.json().catch(()=>{throw new Error('The server could not load this data (HTTP '+response.status+'). Check that Prism is running and retry.');});
  if(!response.ok) throw new Error(value.error?.message||value.error||'Request failed');
  return value;
}
export function useResource<T>(path:string,initial:T,revision=0) {
  const [data,setData]=useState<T>(initial);
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    setError('');
    request<T>(path).then(value=>{if(active)setData(value)}).catch(e=>{if(active)setError(e.message)});
    return ()=>{active=false};
  },[path,revision]);
  return {data,error};
}
