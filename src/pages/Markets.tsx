import {useState} from 'react';
import {Alert,Button,MenuItem,Paper,Stack,TextField,Typography} from '@mui/material';
import {request,useResource} from '../api';
import type {Market} from '../types';
import Intelligence from './Intelligence';
export default function Markets(){
  const [revision,refresh]=useState(0),[selected,select]=useState(()=>Number(new URLSearchParams(location.search).get('marketId'))||0),[adding,add]=useState(false),[error,setError]=useState('');
  const {data, error:loadError}=useResource<Market[]>('/markets',[],revision);
  const market=data.find(m=>m.id===selected)||data[0];
  async function save(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();
    const fields=Object.fromEntries(new FormData(e.currentTarget));
    try{
      const row=await request<{id:number}>('/markets',{...fields,categories:String(fields.categories).split(',').map(v=>v.trim()).filter(Boolean)});
      select(row.id);refresh(n=>n+1);add(false);setError('');
    }catch(e){setError(String(e))}
  }
  return <Stack spacing={2}>
    {(error||loadError)&&<Alert severity="error">{error||loadError}</Alert>}
    <Stack direction="row" gap={2}>{data.length>0&&<TextField select fullWidth label="Market" value={market.id} onChange={e=>select(Number(e.target.value))}>{data.map(m=><MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}</TextField>}<Button onClick={()=>add(!adding)}>{adding?'Cancel':'Create market'}</Button></Stack>
    {(adding||!data.length)&&<Paper component="form" onSubmit={save} className="audit-box"><Stack gap={2}>
    {Object.entries({name:'Market name',industry:'Industry',location:'Geographic region',categories:'Service categories (comma separated)',intent:'Customer intent'}).map(([k,label])=><TextField key={k} name={k} label={label} required/>)}
    <Button type="submit" variant="contained">Save market</Button></Stack></Paper>}
    {market&&<><Typography>{[market.industry,market.location,market.categories.join(', '),market.intent].filter(Boolean).join(' · ')}</Typography><Intelligence key={market.id} marketId={market.id}/></>}
  </Stack>
}
