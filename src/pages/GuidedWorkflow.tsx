import {useEffect,useState} from 'react';
import {Alert,Button,MenuItem,Paper,Stack,TextField,Typography} from '@mui/material';
import {crmRequest} from './Prospects';
import Intelligence from './Intelligence';
type Row=Record<string,any>;
export default function GuidedWorkflow({prospectId}:{prospectId?:number}){
  const [markets,setMarkets]=useState<Row[]>([]),[market,setMarket]=useState(()=>prospectId?0:Number(new URLSearchParams(location.search).get('marketId'))||Number(localStorage.getItem('prism.workflow.market'))||0);
  const [prospects,setProspects]=useState<Row[]>([]),[audits,setAudits]=useState<Row[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const load=async()=>{const [m,p,a]=await Promise.all([crmRequest('/markets'),crmRequest('/prospects'),crmRequest('/audits')]);setMarkets(m);setProspects(p);setAudits(a);if(prospectId){const selected=p.find((p:Row)=>p.id===prospectId);if(selected?.market_id)setMarket(selected.market_id);}};
  useEffect(()=>{void load().catch(e=>setError(String(e)));const t=setInterval(()=>void load().catch(e=>setError(String(e))),5000);return()=>clearInterval(t);},[prospectId]);
  const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');try{await fn();await load();}catch(e){setError(String(e));}finally{setBusy(false);}};
  const group=prospects.filter(p=>prospectId?p.id===prospectId:p.market_id===market),ids=group.map(p=>p.id);
  const relevant=audits.filter(a=>ids.includes(a.prospect_id));
  return <Paper sx={{p:3}}><Stack spacing={2}><Typography variant="h6">Guided assessment</Typography>
    <Typography>1. Discover businesses → 2. Review and accept → 3. Free website screening → 4. Measure AI visibility → 5. Review qualified opportunities → 6. Generate sales reports</Typography>
    <Typography variant="body2">Accepted businesses, assessments, search questions and measurement results are saved. You can leave and resume here.</Typography>
    {error&&<Alert severity="error">{error}</Alert>}{notice&&<Alert severity="info">{notice}</Alert>}
    {!prospectId&&<TextField select label="Continue a market" value={markets.some(m=>m.id===market)?market:''} onChange={e=>{setMarket(Number(e.target.value));localStorage.setItem('prism.workflow.market',e.target.value);}}><MenuItem value="">Choose a market</MenuItem>{markets.map(m=><MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}</TextField>}
    <Typography>Accepted: {group.length} · Website screenings completed: {group.filter(p=>relevant.some(a=>a.prospect_id===p.id&&a.status==='complete')).length} · Running: {relevant.filter(a=>a.status==='running').length} · Unsuccessful: {relevant.filter(a=>a.status==='failed').length}</Typography>
    <Button disabled={busy||!group.length} variant="outlined" onClick={()=>void run(async()=>{for(const p of group.filter(p=>!p.last_audit_id&&!relevant.some(a=>a.prospect_id===p.id&&a.status==='running')))await crmRequest('/audits','POST',{url:p.website,prospectId:p.id});setNotice('Free screening queued. Review extracted identity, service passages and locations in each business before measuring visibility.');})}>Run free website screening</Button>
    {group.map(p=><Typography key={p.id}><a href={'/prospects?prospectId='+p.id}>{p.business_name}: review findings and confirm services / location</a></Typography>)}
    {prospectId&&<Button disabled={busy} onClick={()=>void run(async()=>{const m=await crmRequest('/prospects/'+prospectId+'/prepare','POST',{});setMarket(m.marketId);setNotice('Market and assessment period ready. Review search questions below before requesting an estimate.');})}>Prepare market and customer search questions</Button>}
    <Typography variant="body2">Confirm actual services and location in Business information and save before preparing the assessment. Missing evidence never means low visibility. Paid measurements always require an estimate and approval below.</Typography>
    {market>0&&<details><summary>Measure AI visibility · review search questions and cost</summary><Intelligence marketId={market}/></details>}
    <Stack direction="row" gap={1}><Button href="/prospects">Review qualified opportunities</Button><Button href={'/reports'+(prospectId?'?prospectId='+prospectId:'')}>Generate sales report / executive PDF</Button></Stack>
  </Stack></Paper>;
}
