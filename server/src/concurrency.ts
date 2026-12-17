// Bounded workers stop admitting work after a fatal failure and drain in-flight
// work before returning, so callers cannot mark active reservations as failed.
export async function concurrentEach<T>(items:T[],limit:number,work:(item:T)=>Promise<void>){
  let cursor=0,failed=false,failure:unknown;
  await Promise.all(Array.from({length:Math.min(Math.max(1,limit),items.length)},async()=>{
    while(cursor<items.length&&!failed){const item=items[cursor++];try{await work(item);}catch(error){failed=true;failure=error;}}
  }));
  if(failed)throw failure;
}
export function limiter(limit:number){
  let active=0;const waiting:(()=>void)[]=[];
  return async <T>(work:()=>Promise<T>):Promise<T>=>{
    if(active>=limit)await new Promise<void>(resolve=>waiting.push(resolve));else active++;
    try{return await work();}finally{const next=waiting.shift();if(next)next();else active--;}
  };
}

const resumeTimes=new Map<string,number>();
export function backoffProvider(milliseconds:number,provider='openai'){resumeTimes.set(provider,Math.max(resumeTimes.get(provider)??0,Date.now()+milliseconds));}
export async function providerReady(provider='openai'){
  while(Date.now()<(resumeTimes.get(provider)??0))await new Promise<void>(resolve=>setTimeout(resolve,Math.min(1000,(resumeTimes.get(provider)??0)-Date.now())));
}
