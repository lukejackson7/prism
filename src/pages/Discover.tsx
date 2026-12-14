import {useEffect,useState} from 'react';
import {Alert,Button,Checkbox,MenuItem,Paper,Stack,Table,TableBody,TableCell,TableContainer,TableHead,TableRow,TextField,Typography} from '@mui/material';
import {crmRequest} from './Prospects.js';
import BusinessSearch from './BusinessSearch';
import GuidedWorkflow from './GuidedWorkflow';

type Item={id:number;website:string;source_url:string;source:string;market_id:number;payload:string;market_name:string|null;discovered_at:string;status:string;duplicate:number;audit_status:string|null};
export function Discover(){
  const [items,setItems]=useState<Item[]>([]),[markets,setMarkets]=useState<{id:number;name:string}[]>([]);
  const [market,setMarket]=useState(''),[urls,setUrls]=useState(''),[source,setSource]=useState(''),[status,setStatus]=useState('Pending');
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const [selected,setSelected]=useState<number[]>([]);
  const [runs,setRuns]=useState<Record<string,any>[]>([]);
  const refresh=async()=>{const [q,m,r]=await Promise.all([crmRequest('/discovery'),crmRequest('/markets'),crmRequest('/discovery/runs')]);setItems(q);setMarkets(m);setRuns(r);};
  const run=async(fn:()=>Promise<void>)=>{
    setBusy(true);setError('');setNotice('');
    try{await fn();await refresh();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
  };
  useEffect(()=>{void run(async()=>{});},[]);
  async function review(item:Item,action:string){
    await crmRequest('/discovery/'+item.id+'/review','POST',{action});
    setNotice(item.website+' reviewed.');
  }
  return <Stack spacing={2}><BusinessSearch onComplete={refresh}/><GuidedWorkflow/>
    <details><summary>Saved discovery requests and expenditure</summary>{runs.length===0?'No discovery requests yet.':runs.map(r=><Typography key={r.id}>#{r.id} · {r.requested_at} · {r.status} · Estimated ${Number(r.estimated??0).toFixed(4)} {r.estimated==null?'(unknown)':''} · Reserved ${Number(r.reserved).toFixed(4)} · {r.error} <a href={'/discover?marketId='+r.market_id}>Resume market workflow</a></Typography>)}</details>
    {error&&<Alert severity="error">{error}</Alert>}{notice&&<Alert severity="success">{notice}</Alert>}
    <details><summary>Free manual entry and CSV import</summary><Paper sx={{p:2}}><Stack spacing={2}>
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
      }}/></Button></Stack></Stack></Paper></details>
    <Stack direction="row" gap={1}><Button disabled={busy} onClick={()=>setSelected(items.filter(i=>i.status==='Pending'&&!i.duplicate).map(i=>i.id))}>Select all unique candidates</Button><Button disabled={busy||!selected.length} onClick={()=>void run(async()=>{for(const i of items.filter(i=>selected.includes(i.id)&&i.status==='Pending'))await review(i,i.duplicate?'merge':'accept');setSelected([]);setNotice('Selected businesses imported. Continue with free screening below.');})}>Import selected businesses</Button><Button disabled={busy||!selected.length} onClick={()=>void run(async()=>{for(const i of items.filter(i=>selected.includes(i.id)&&i.status==='Pending'))await review(i,'dismiss');setSelected([]);})}>Dismiss selected</Button></Stack>
    <Stack direction="row" gap={2} alignItems="center"><Typography variant="h6">Review queue</Typography><Button disabled={busy||!items.some(i=>i.status==='Pending'&&!i.duplicate)} onClick={()=>void run(async()=>{let n=0;for(const item of items.filter(i=>i.status==='Pending'&&!i.duplicate)){await crmRequest('/discovery/'+item.id+'/review','POST',{action:'accept'});n++;}setNotice(n+' unique websites accepted. Select them in Prospects to run free audits.');})}>Accept all unique websites</Button><Button href="/prospects">Open bulk screening</Button><TextField size="small" select label="Status" value={status} onChange={e=>setStatus(e.target.value)}>{['Pending','Accepted','Dismissed','All'].map(s=><MenuItem key={s} value={s}>{s}</MenuItem>)}</TextField><Button disabled={busy} onClick={()=>void run(async()=>{})}>Refresh</Button></Stack>
    <TableContainer component={Paper}><Table size="small"><TableHead><TableRow>{['Select','Business / website','Evidence','Discovered (UTC)','Market','Availability','Duplicate','Review'].map(l=><TableCell key={l}>{l}</TableCell>)}</TableRow></TableHead><TableBody>
      {items.filter(i=>status==='All'||i.status===status).map(i=>{const p=JSON.parse(i.payload);return <TableRow key={i.id}><TableCell><Checkbox disabled={busy||i.status!=='Pending'} checked={selected.includes(i.id)} onChange={e=>setSelected(e.target.checked?[...selected,i.id]:selected.filter(id=>id!==i.id))} inputProps={{'aria-label':'Select '+i.website}}/></TableCell><TableCell>{p.business_name}<Typography variant="body2">{i.website}</Typography><Typography variant="caption">{p.industry} · {p.geographic_service_area} · {p.observed_services?.join(', ')}</Typography></TableCell><TableCell><Typography variant="body2">{p.discovery_confidence||'Unverified candidate'}</Typography>{(p.source_urls||[i.source_url]).map((u:string)=><div key={u}><a href={u} target="_blank" rel="noreferrer">{u}</a></div>)}<Typography variant="caption" display="block">{i.source}</Typography></TableCell><TableCell>{i.discovered_at}</TableCell><TableCell>{i.market_name||'—'}</TableCell>
      <TableCell>{({complete:'Accessible at last audit',running:'Checking',failed:'Audit unsuccessful'} as Record<string,string>)[i.audit_status||'']||'Unchecked'}<Button size="small" disabled={busy||i.audit_status==='running'} onClick={()=>void run(async()=>{await crmRequest('/audits','POST',{url:i.website});setNotice('Queued. Refresh to see the audit result.');})}>Check</Button></TableCell><TableCell>{i.duplicate?'Matching domain':'—'}</TableCell><TableCell>{i.status==='Pending'?<Stack direction="row"><Button disabled={busy} onClick={()=>void run(()=>review(i,i.duplicate?'merge':'accept'))}>{i.duplicate?'Accept / merge':'Accept'}</Button><Button disabled={busy} onClick={()=>void run(()=>review(i,'dismiss'))}>Dismiss</Button></Stack>:i.status}</TableCell></TableRow>;})}
    </TableBody></Table>{!items.some(i=>status==='All'||status===i.status)&&<Typography sx={{p:3}}>No websites in this view.</Typography>}</TableContainer>
  </Stack>;
}
export default Discover;
