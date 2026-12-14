type Row = Record<string, any>;
export const findingGroups = [
  {status:'Confirmed issue', label:'Confirmed issues', color:'#b42318', icon:'!', expanded:true},
  {status:'Improvement opportunity', label:'Supported improvements', color:'#175cd3', icon:'↑', expanded:true},
  {status:'Needs review', label:'Needs review', color:'#946200', icon:'?', expanded:false},
  {status:'Pass', label:'Passed checks', color:'#237444', icon:'✓', expanded:false},
  {status:'Not tested', label:'Not tested / not applicable', color:'#596574', icon:'–', expanded:false}
];
export const normalizedStatus = (s:string) => ({Confirmed:'Confirmed issue','Existing strength':'Pass','Insufficient evidence':'Needs review'}[s] || s);
export const statusRank = (s:string) => {const i=findingGroups.findIndex(g=>g.status===normalizedStatus(s));return i<0?4:i};
const weight = (f:Row) => ({critical:5,high:4,medium:3,low:2,info:1}[String(f.analysis?.priority||f.priority||f.severity).toLowerCase()]||0);
export const compareFindings = (a:Row,b:Row) => statusRank(a.status)-statusRank(b.status)||weight(b)-weight(a)||String(a.label||a.problem).localeCompare(String(b.label||b.problem));
const textKey=(v:unknown)=>String(v??'').replace(/\s+/g,' ').trim();
export const uniqueValues = <T,>(values:T[], key:(v:T)=>string= v=>JSON.stringify(v)):T[] => [...new Map(values.map(v=>[key(v),v])).values()];
const strings=(values:unknown[])=>uniqueValues(values.filter((v):v is string=>typeof v==='string'&&!!v.trim()),textKey);

// Keep source observations as nested details; never use a passing page to hide an issue.
export function consolidateFindings(input:Row[]):Row[]{
  const groups=new Map<string,Row[]>();
  for(const f of input){
    const key=textKey(f.key||f.label||f.problem).toLowerCase();
    const parts=f.details?.length?f.details:[f];
    groups.set(key,[...(groups.get(key)||[]),...parts]);
  }
  return [...groups].map(([key,items])=>{
    const details=uniqueValues<Row>(items.map(f=>({...f,status:normalizedStatus(f.status)}))).sort(compareFindings);
    const lead=details[0];
    const evidence=uniqueValues(details.flatMap(f=>f.evidence||[]));
    const urls=strings(details.flatMap(f=>[...(f.urls||[]),f.page,f.url,...(f.evidence||[]).map((e:Row)=>e.url)]));
    const recommendations=strings(details.flatMap(f=>f.recommendations||[f.recommendation||f.work]));
    const affectedUrls=strings(details.filter(f=>f.status===lead.status).flatMap(f=>[...(f.urls||[]),f.page,f.url,...(f.evidence||[]).map((e:Row)=>e.url)]));
    return {...lead,key,details,evidence,urls,affectedUrls,pageCount:affectedUrls.length,
      recommendations,recommendation:recommendations.join('\n'),
      excerpts:strings(details.flatMap(f=>[...(f.excerpts||[]),...(f.evidence||[]).map((e:Row)=>e.excerpt)]))};
  }).sort(compareFindings);
}
