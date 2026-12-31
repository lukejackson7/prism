type Row=Record<string,any>;
type Read=<T>(path:string)=>Promise<T>;

// A failed or missing selection must not remove the history used to select another session.
export async function loadResearchHistory(read:Read,selected:string,view:{
  current:()=>boolean;list:(rows:Row[])=>void;detail:(value:Row)=>unknown|Promise<unknown>;history?:boolean;
  listError:(message:string)=>void;detailError:(message:string)=>void;settled:()=>void;
}){
  await Promise.allSettled([
    view.history===false?Promise.resolve():read<Row[]>('/research').then(rows=>{if(view.current()){view.list(rows);view.listError('');}}).catch(e=>{if(view.current())view.listError(e.message);}),
    selected?read<Row>('/research/'+encodeURIComponent(selected)).then(value=>{if(view.current()){view.detailError('');return view.detail(value);}}).catch(e=>{if(view.current())view.detailError(e.message);}).finally(()=>{if(view.current())view.settled();}):Promise.resolve()
  ]);
}

// Keep at most two opened assessments while navigating this saved operation.
// A changed server revision or expired evidence always discards old details.
export function mergeResearchDetails(previous:Row|undefined,next:Row,now=Date.now()):Row{
 const reusable=previous?.id===next.id&&!!next.revision&&previous?.revision===next.revision;
 const fresh=(r:Row)=>r.detailLoaded===true&&!(Date.parse(r.optimizationPlan?.holisticStrategy?.ecosystemResearch?.expiresAt??'')<=now);
 const incoming=(next.results??[]).filter(fresh).map((r:Row)=>r.id);
 const order=[...new Set([...incoming,...(reusable?previous?.loadedBusinessIds??[]:[])])].slice(0,2);
 return {...next,loadedBusinessIds:order,results:(next.results??[]).map((r:Row)=>{
  if(r.detailLoaded===true||!reusable||!order.includes(r.id))return r;
  const cached=previous?.results?.find((p:Row)=>p.id===r.id&&fresh(p));
  return cached?{...r,...cached}:r;
 })};
}

export function researchMatchesFilter(row:Row,filter:string,status:(row:Row)=>string){
  return filter==='All'||(filter==='Qualified businesses'?!!row.confirmed:status(row)===filter);
}

export function researchNeedsPolling(op:Row|undefined){
 return !!(op&&(op.completion?.state==='running'||op.ecosystemPending||op.phase==='screening'&&op.results?.some((r:Row)=>r.auditStatus==='running')));
}
