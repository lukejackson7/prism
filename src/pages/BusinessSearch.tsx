import {useState} from 'react';
import {Alert,Button,LinearProgress,MenuItem,Paper,Stack,TextField,Typography} from '@mui/material';
import {crmRequest} from './Prospects';
type Row=Record<string,any>;
const dollars=(n:number)=>'$'+Number(n).toFixed(4);
export default function BusinessSearch({home=false,onComplete}:{home?:boolean;onComplete?:()=>Promise<void>}){
  const params=new URLSearchParams(location.search);
  const [fields,setFields]=useState({industry:params.get('industry')||'',location:params.get('location')||'',service:params.get('service')||'',count:Number(params.get('count'))||10});
  const [quote,setQuote]=useState<Row>(),[result,setResult]=useState<Row>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
  const change=(k:string,v:string|number)=>{setFields({...fields,[k]:v});setQuote(undefined);setResult(undefined);};
  return <Paper sx={{p:3}}><Stack spacing={2} component="form" onSubmit={e=>{e.preventDefault();if(home){location.href='/discover?'+new URLSearchParams(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,String(v)]))).toString();return;}void run(async()=>{setQuote(await crmRequest('/discovery/estimate','POST',fields));});}}>
    <Typography variant="h5">Discover businesses</Typography><Typography color="text.secondary">Find candidates from public business listings and official websites. Review evidence before accepting them.</Typography>
    {error&&<Alert severity="error">{error} <a href="/settings">Open API setup</a></Alert>}
    {(['industry','location','service'] as const).map(k=><TextField key={k} disabled={busy} required={k!=='service'} label={{industry:'Industry',location:'City or geographic region',service:'Service category (optional)'}[k]} value={fields[k]} onChange={e=>change(k,e.target.value)}/>)}
    <TextField disabled={busy} select label="Target business count" value={fields.count} onChange={e=>change('count',Number(e.target.value))}>{[10,25,50].map(n=><MenuItem key={n} value={n}>{n}</MenuItem>)}</TextField>
    <Button variant="contained" type="submit" disabled={busy}>{home?'Discover businesses':'Review discovery cost'}</Button>
    {quote&&<Alert severity="info">Estimated maximum reservation: {dollars(quote.estimate)}. Up to {quote.maxSearchCalls} search call and {quote.maxOutputTokens} output tokens. Fewer than {fields.count} businesses may be found. {quote.cached?'An equivalent request is saved; it will not be retried.':''}{!quote.allowed?' '+(quote.blockedReason||'Request unavailable; review saved provider diagnostics.'):''}<Button disabled={busy||!quote.allowed} onClick={()=>void run(async()=>{const r=await crmRequest('/discovery/run','POST',{...fields,approved:true,token:quote.token});setResult(r);setQuote(undefined);await onComplete?.();})}>{quote.cached?'Load saved discovery':'Approve paid discovery'}</Button></Alert>}
    {busy&&<><LinearProgress/><Typography role="status">Searching and validating websites. Your request is saved before execution.</Typography></>}
    {result&&<Alert severity={result.status==='discovered'?'success':'warning'}>Discovery #{result.id}: {result.status}. {result.error} Estimated expenditure: {result.estimated==null?'not yet known':dollars(result.estimated)}. Reserved: {dollars(result.reserved)}. {result.reported!=null?'Provider reported: '+dollars(result.reported):'Uncertain charges remain reserved.'} Review available candidates below.</Alert>}
  </Stack></Paper>;
}
