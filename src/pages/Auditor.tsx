import {useEffect,useState} from 'react';
import {Alert,Button,Paper,Stack,TextField,Typography} from '@mui/material';
import {request,useResource} from '../api';
import type {AuditDetail,AuditSummary} from '../types';
export default function Auditor(){
  const [revision,tick]=useState(0),[url,setUrl]=useState(''),[id,select]=useState(()=>Number(new URLSearchParams(location.search).get('auditId'))||0),[error,fail]=useState('');
  const list=useResource<AuditSummary[]>('/audits',[],revision);
  const [audit,setAudit]=useState<AuditDetail>();
  useEffect(()=>{
    const timer=setInterval(()=>tick(n=>n+1),3000);
    return ()=>clearInterval(timer);
  },[]);
  useEffect(()=>{
    let active=true;
    if(id)request<AuditDetail>('/audits/'+id).then(r=>{if(active)setAudit(r)}).catch(e=>{if(active)fail(e.message)});
    return ()=>{active=false}
  },[id,revision]);
  async function run(e:React.FormEvent){
    e.preventDefault();
    try{const r=await request<{id:number}>('/audits',{url});select(r.id);tick(n=>n+1);fail('')}catch(e){fail(String(e))}
  }
  return <Stack spacing={2}>
    {(error||list.error)&&<Alert severity="error">{error||list.error}</Alert>}
    <Paper className="audit-box"><Stack component="form" direction="row" gap={2} onSubmit={run}><TextField label="Business website" placeholder="example.com" fullWidth required value={url} onChange={e=>setUrl(e.target.value)}/><Button type="submit" variant="contained">Audit</Button></Stack></Paper>
    {audit&&<Paper className="audit-box"><Typography variant="h5">{audit.url}</Typography><p>{audit.status} · Technical readiness {audit.score??'Unavailable'}</p>
    {audit.findings.error&&<Alert severity="warning">{audit.findings.error}</Alert>}
    {audit.findings.findings?.map((f,i)=><details key={i}><summary>{f.status} · {f.label}</summary><p>{f.detail}</p><p>{f.recommendation}</p>{f.urls?.map(u=><p key={u}>{u}</p>)}{f.evidence!=null&&<pre>{JSON.stringify(f.evidence,null,2)}</pre>}</details>)}
    {audit.findings.pages&&<details><summary>Page evidence ({audit.findings.pages.length})</summary><pre>{JSON.stringify(audit.findings.pages,null,2)}</pre></details>}
    <small>{audit.limitations.join(' ')}</small></Paper>}
    <Paper className="audit-box"><Typography variant="h6">Assessment history</Typography>{list.data.map(a=><div key={a.id}><Button onClick={()=>select(a.id)}>#{a.id} · {a.url}</Button> {a.status} · {a.score??'—'}</div>)}</Paper>
  </Stack>
}
