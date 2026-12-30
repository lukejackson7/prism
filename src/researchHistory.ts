type Row=Record<string,any>;
type Read=<T>(path:string)=>Promise<T>;

// A failed or missing selection must not remove the history used to select another session.
export async function loadResearchHistory(read:Read,selected:string,view:{
  current:()=>boolean;list:(rows:Row[])=>void;detail:(value:Row)=>void;
  listError:(message:string)=>void;detailError:(message:string)=>void;settled:()=>void;
}){
  await Promise.allSettled([
    read<Row[]>('/research').then(rows=>{if(view.current()){view.list(rows);view.listError('');}}).catch(e=>{if(view.current())view.listError(e.message);}),
    selected?read<Row>('/research/'+encodeURIComponent(selected)).then(value=>{if(view.current()){view.detail(value);view.detailError('');}}).catch(e=>{if(view.current())view.detailError(e.message);}).finally(()=>{if(view.current())view.settled();}):Promise.resolve()
  ]);
}

export function researchMatchesFilter(row:Row,filter:string,status:(row:Row)=>string){
  return filter==='All'||(filter==='Qualified businesses'?!!row.confirmed:status(row)===filter);
}

export function researchNeedsPolling(op:Row|undefined){
 return !!(op&&(op.completion?.state==='running'||op.ecosystemPending||op.phase==='screening'&&op.results?.some((r:Row)=>r.auditStatus==='running')));
}
