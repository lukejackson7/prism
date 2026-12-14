type Operation={id:string;kind:string;industry?:string;location?:string;website?:string;business_name?:string;createdAt:string};
export function researchTimestamp(createdAt:string,timeZone?:string){
  const date=new Date(createdAt);
  return Number.isNaN(date.getTime())?'Creation date unavailable':new Intl.DateTimeFormat('en-US',{year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',...(timeZone?{timeZone}:{})}).format(date);
}
export function researchLabel(op:Operation){
  let name=op.business_name||op.website||'Business research';
  if(op.kind==='find')name=[op.location,op.industry].filter(Boolean).join(' ');
  else if(!op.business_name){try{name=new URL(name).hostname.replace(/^www\./,'')}catch{}}
  return `${name} — ${researchTimestamp(op.createdAt)}`;
}
export function newestResearch<T extends Record<string,any>>(ops:T[]):T[]{
  return [...ops].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)||b.id.localeCompare(a.id));
}
