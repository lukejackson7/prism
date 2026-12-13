import { useEffect, useState } from 'react';
export async function request<T>(path:string, body?:unknown, method=body===undefined?'GET':'POST'):Promise<T> {
  const response=await fetch('/api'+path,{method,headers:body===undefined?{}:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const value=await response.json();
  if(!response.ok) throw new Error(value.error||'Request failed');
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
