import {useState} from 'react';
import {Alert,Button,Paper,Stack,TextField,Typography} from '@mui/material';
import {useResource} from '../api';
import Prospects,{crmRequest} from './Prospects';
import BusinessSearch from './BusinessSearch';
export default function Overview(){
  const stats=useResource<Record<string,number>>('/overview',{});
  const [website,setWebsite]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  return <Stack spacing={3}><Typography color="text.secondary">Discover prospects, review website evidence, and choose the next business to assess.</Typography>
    <div className="operator-actions"><BusinessSearch home/><Paper sx={{p:3}}><Stack spacing={2} component="form" onSubmit={e=>{e.preventDefault();setBusy(true);setError('');void (async()=>{try{const p=await crmRequest('/assessment/start','POST',{website});await crmRequest('/audits','POST',{url:p.website,prospectId:p.id});location.href='/prospects?prospectId='+p.id;}catch(e){setError(String(e));setBusy(false);}})();}}>
      <Typography variant="h5">Audit a business</Typography><Typography color="text.secondary">Run free website screening, confirm the business details, then choose whether to measure AI visibility.</Typography>{error&&<Alert severity="error">{error}</Alert>}<TextField required label="Website URL" value={website} onChange={e=>setWebsite(e.target.value)}/><Button disabled={busy} variant="contained" type="submit">{busy?'Starting assessment…':'Run assessment'}</Button></Stack></Paper></div>
    {stats.error&&<Alert severity="error">{stats.error}</Alert>}<div className="metric-grid">{Object.entries(stats.data).filter(([k])=>['Businesses discovered','Businesses screened','Qualified opportunities','Follow-ups due'].includes(k)).map(([label,value])=><Paper className="metric" key={label}><Typography variant="caption">{label}</Typography><Typography variant="h5">{value.toLocaleString()}</Typography></Paper>)}</div><Prospects compact/>
  </Stack>;
}
