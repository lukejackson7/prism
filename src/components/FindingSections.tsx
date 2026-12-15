import {Box,Button,Stack,Typography} from '@mui/material';
import {consolidateFindings,findingGroups,statusRank,uniqueValues} from '../findings';
type Row=Record<string,any>;
export function FindingSections({findings,optimization=false}:{findings:Row[];optimization?:boolean}){
 const all=consolidateFindings(findings);
 return <Stack spacing={1} className="finding-sections" sx={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>
  <Typography fontWeight={600}>Assessment summary</Typography>
  <Stack direction="row" gap={2} flexWrap="wrap">{findingGroups.map((g,i)=><Typography key={g.status} variant="body2" sx={{color:g.color}}>{all.filter(f=>statusRank(f.status)===i).length} {i===2?'uncertain findings':g.label.toLowerCase()}</Typography>)}</Stack>
  {findingGroups.map((g,i)=>{const items=all.filter(f=>statusRank(f.status)===i);const shared=uniqueValues(items.map(f=>f.details[0].recommendation||f.work||'').filter(r=>r&&items.filter(f=>(f.details[0].recommendation||f.work)===r).length>1));const sharedDetails=uniqueValues(items.map(f=>f.detail).filter(d=>d&&items.filter(f=>f.detail===d).length>1));return <Box component="details" key={g.status} sx={{borderTop:'1px solid',borderColor:'divider',py:1}}>
   <summary style={{cursor:'pointer',color:g.color,fontWeight:600}}>{g.label} ({items.length})</summary>
   {sharedDetails.map((d:string)=><Typography variant="body2" color="text.secondary" key={d}>Shared evidence note: {d}</Typography>)}
   {shared.map((r:string)=><Typography variant="body2" color="text.secondary" key={r}>Shared action: {r}</Typography>)}
   {items.map(f=><Box key={f.key} sx={{ml:2,py:1,borderBottom:'1px solid',borderColor:'divider',overflowWrap:'anywhere'}}>
    <details><summary style={{cursor:'pointer'}}><strong>{f.label||f.problem}</strong> <span style={{color:g.color}}>· {f.status}</span> · {f.pageCount} affected {f.pageCount===1?'page':'pages'}{(f.priority||f.severity)&&` · ${f.priority||f.severity} priority`}</summary>

    <details><summary>Evidence and page statuses · {f.urls.length} assessed pages</summary>
     {uniqueValues(f.details.flatMap((d:Row)=>(d.urls||[d.page]).filter(Boolean).map((url:string)=>({url,status:d.status}))),v=>JSON.stringify(v)).map((p:any,i:number)=><Typography variant="body2" key={i}><a href={p.url} target="_blank" rel="noreferrer">{p.url}</a> · {p.status}</Typography>)}
     {uniqueValues(f.evidence.map((e:Row)=>e.excerpt).concat(f.excerpts||[])).map((excerpt:any,i:number)=><Typography variant="body2" sx={{my:1}} key={i}>{excerpt}</Typography>)}
     <details><summary>Source observations and distinct problems</summary>{f.details.map((d:Row,i:number)=><Box key={i} sx={{my:1}}><Typography variant="body2">{d.status} · {d.detail||d.problem}</Typography>{d.why&&<Typography variant="body2">{d.why}</Typography>}{(d.evidence||[]).map((e:Row,j:number)=><Typography variant="body2" key={j}><a href={e.url} target="_blank" rel="noreferrer">{e.url}</a> — {e.excerpt}{e.observedAt&&` · ${e.observedAt}`}{e.confidence&&` · ${e.confidence} confidence`}</Typography>)}</Box>)}</details>
    </details>
    {!!f.recommendations.length&&<details><summary>Detailed recommendations ({f.recommendations.length})</summary>{f.recommendations.map((r:string)=><Typography variant="body2" key={r}>{r}</Typography>)}</details>}
    {optimization&&<details><summary>Implementation and materials</summary><Typography variant="body2">Difficulty: {f.difficulty||f.details[0]?.analysis?.difficulty||'Review required'} · Confidence: {f.confidence||f.details[0]?.analysis?.confidence||'Review required'}</Typography>{uniqueValues(f.details.flatMap((d:Row)=>d.required||[])).map((v:any)=><Typography variant="body2" key={v}>Required from client: {v}</Typography>)}{uniqueValues(f.details.flatMap((d:Row)=>d.materials||[])).map((m:any,i:number)=><Box key={i}><Typography fontWeight={600}>{m.kind}</Typography><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:'none',height:'auto',overflow:'visible'}}>{m.content}</pre><Button onClick={()=>void navigator.clipboard.writeText(m.content)}>Copy material</Button></Box>)}</details>}
    <Typography variant="body2" sx={{ml:2,whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{sharedDetails.includes(f.detail)?'See shared evidence note above.':String(f.detail||f.problem||'')}</Typography>
    <Typography variant="body2" sx={{ml:2,whiteSpace:'pre-wrap',overflowWrap:'anywhere'}} color="text.secondary">Recommended action: {i===3?'No action required.':shared.includes(f.details[0].recommendation||f.work)?'See shared action above.':f.recommendation||f.work||'Review the available evidence.'}</Typography>
    </details>
   </Box>)}
  </Box>})}
 </Stack>;
}
