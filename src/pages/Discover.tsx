import {useEffect,useState} from 'react';
import {Alert,Button,MenuItem,Paper,Stack,Table,TableBody,TableCell,TableContainer,TableHead,TableRow,TextField,Typography} from '@mui/material';
import {crmRequest} from './Prospects.js';

type Item={id:number;website:string;source_url:string;source:string;market_name:string|null;discovered_at:string;status:string;duplicate:number;audit_status:string|null};
export function Discover(){
  const [items,setItems]=useState<Item[]>([]),[markets,setMarkets]=useState<{id:number;name:string}[]>([]);
  const [market,setMarket]=useState(''),[urls,setUrls]=useState(''),[source,setSource]=useState(''),[status,setStatus]=useState('Pending');
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const refresh=async()=>{const [q,m]=await Promise.all([crmRequest('/discovery'),crmRequest('/markets')]);setItems(q);setMarkets(m);};
  const run=async(fn:()=>Promise<void>)=>{
    setBusy(true);setError('');setNotice('');
    try{await fn();await refresh();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
  };
  useEffect(()=>{void run(async()=>{});},[]);
  async function review(item:Item,action:string){
    await crmRequest('/discovery/'+item.id+'/review','POST',{action});
    setNotice(item.website+' reviewed.');
  }
  return <Stack spacing={2}><Typography variant="h4">Discover</Typography>
    {error&&<Alert severity="error">{error}</Alert>}{notice&&<Alert severity="success">{notice}</Alert>}
    <Paper sx={{p:2}}><Stack spacing={2}>
      <Typography variant="h6">Add websites for review</Typography>
      <Stack direction="row" gap={2} alignItems="center"><TextField select size="small" label="Market assignment" sx={{minWidth:240}} value={market} onChange={e=>setMarket(e.target.value)}><MenuItem value="">Unassigned</MenuItem>{markets.map(m=><MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}</TextField><Button href="/markets">Manage markets</Button></Stack>
      <TextField multiline minRows={3} label="Business websites, one per line" value={urls} onChange={e=>setUrls(e.target.value)}/>
      <TextField size="small" label="Source URL for pasted websites (optional)" value={source} onChange={e=>setSource(e.target.value)}/>
      <Stack direction="row" gap={1}><Button disabled={busy||!urls.trim()} variant="contained" onClick={()=>void run(async()=>{
        const rows=urls.split(/\r?\n/).map(v=>v.trim()).filter(Boolean).map(website=>({website,source_url:source||website}));
        const r=await crmRequest('/discovery','POST',{market_id:market,rows});setUrls('');setNotice(r.queued+' queued for review.');
      })}>Queue websites</Button><Button component="label" variant="outlined" disabled={busy}>Queue CSV<input hidden type="file" accept=".csv,text/csv" onChange={e=>{
        const file=e.target.files?.[0];e.target.value='';if(!file)return;
        void run(async()=>{const data=new FormData();data.append('file',file);data.append('market_id',market);const r=await crmRequest('/discovery','POST',data);setNotice(r.queued+' queued for review.');});
      }}/></Button></Stack></Stack></Paper>
    <Stack direction="row" gap={2} alignItems="center"><Typography variant="h6">Review queue</Typography><Button disabled={busy||!items.some(i=>i.status==='Pending'&&!i.duplicate)} onClick={()=>void run(async()=>{let n=0;for(const item of items.filter(i=>i.status==='Pending'&&!i.duplicate)){await crmRequest('/discovery/'+item.id+'/review','POST',{action:'accept'});n++;}setNotice(n+' unique websites accepted. Select them in Prospects to run free audits.');})}>Accept all unique websites</Button><Button href="/prospects">Open bulk screening</Button><TextField size="small" select label="Status" value={status} onChange={e=>setStatus(e.target.value)}>{['Pending','Accepted','Dismissed','All'].map(s=><MenuItem key={s} value={s}>{s}</MenuItem>)}</TextField><Button disabled={busy} onClick={()=>void run(async()=>{})}>Refresh</Button></Stack>
    <TableContainer component={Paper}><Table size="small"><TableHead><TableRow>{['Website','Source','Discovered (UTC)','Market','Availability','Duplicate','Review'].map(l=><TableCell key={l}>{l}</TableCell>)}</TableRow></TableHead><TableBody>
      {items.filter(i=>status==='All'||i.status===status).map(i=><TableRow key={i.id}><TableCell>{i.website}</TableCell><TableCell><a href={i.source_url} target="_blank" rel="noreferrer">{i.source_url}</a><Typography variant="caption" display="block">{i.source}</Typography></TableCell><TableCell>{i.discovered_at}</TableCell><TableCell>{i.market_name||'—'}</TableCell>
      <TableCell>{({complete:'Accessible at last audit',running:'Checking',failed:'Audit unsuccessful'} as Record<string,string>)[i.audit_status||'']||'Unchecked'}<Button size="small" disabled={busy||i.audit_status==='running'} onClick={()=>void run(async()=>{await crmRequest('/audits','POST',{url:i.website});setNotice('Queued. Refresh to see the audit result.');})}>Check</Button></TableCell><TableCell>{i.duplicate?'Matching domain':'—'}</TableCell><TableCell>{i.status==='Pending'?<Stack direction="row"><Button disabled={busy} onClick={()=>void run(()=>review(i,i.duplicate?'merge':'accept'))}>{i.duplicate?'Accept / merge':'Accept'}</Button><Button disabled={busy} onClick={()=>void run(()=>review(i,'dismiss'))}>Dismiss</Button></Stack>:i.status}</TableCell></TableRow>)}
    </TableBody></Table>{!items.some(i=>status==='All'||status===i.status)&&<Typography sx={{p:3}}>No websites in this view.</Typography>}</TableContainer>
  </Stack>;
}
export default Discover;
