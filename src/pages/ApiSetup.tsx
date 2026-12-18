import {useEffect,useState} from 'react';
import {Alert,Button,Checkbox,FormControlLabel,MenuItem,Paper,Stack,TextField,Typography} from '@mui/material';
import {crmRequest} from './Prospects';
type Row=Record<string,any>;
export default function ApiSetup(){
  const [data,setData]=useState<Row>(),[provider,setProvider]=useState('openai'),[config,setConfig]=useState<Row>({}),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
  const load=async()=>{const d=await crmRequest('/intelligence/settings');setData(d);setConfig(d.providers.find((p:Row)=>p.provider===provider));};
  useEffect(()=>{void load().catch(e=>setError(String(e)));},[provider]);
  const change=(k:string,v:unknown)=>setConfig({...config,...(['model','input_rate','output_rate','search_rate'].includes(k)?{pricing_confirmed:false}:{}),[k]:v});
  const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');try{await fn();await load();}catch(e){setError(String(e));}finally{setBusy(false);}};
  return <Paper sx={{p:3,mb:3}}><Stack spacing={2}><Typography variant="h5">AI provider setup</Typography>
    {error&&<Alert severity="error">{error}</Alert>}{notice&&<Alert severity="success">{notice}</Alert>}
    <Alert severity="info">Gemini is paused. New research measures six questions each on OpenAI and Claude (12 observations). Existing Gemini results remain saved.</Alert>
    <Typography>OpenAI connection: {data?.providers.find((p:Row)=>p.provider==='openai')?.configured?'Backend API key available (no paid connection test performed)':'Backend API key missing'}. Free website screening and manual imports are available without a key.</Typography>
    <Typography>In the Prism project folder, create or edit the local backend <code>.env</code> file. Add <code>OPENAI_API_KEY</code>, <code>ANTHROPIC_API_KEY</code> and <code>GEMINI_API_KEY</code> with their values on separate lines, save, then stop and restart the application with <code>npm run dev</code> (or <code>npm start</code> for the built application). Keep this file private. The key is read only by the backend.</Typography>
    {data&&<><Typography>Selected OpenAI model: {data.providers.find((p:Row)=>p.provider==='openai')?.model||'Not configured'} · Pricing: {data.providers.find((p:Row)=>p.provider==='openai')?.pricing_confirmed?'Confirmed':'Configuration required'}</Typography>
      <Typography>Estimated expenditure today: ${data.usage.reduce((s:number,u:Row)=>s+(u.estimated??0),0).toFixed(4)} · Committed including uncertain reservations: ${data.usage.reduce((s:number,u:Row)=>s+u.committed,0).toFixed(4)}. Each research operation uses its own authorized budget.</Typography>
    </>}
    {data?.preset&&<Alert severity="info">Inexpensive preset: {data.preset.model}. Input ${data.preset.input_rate} / million tokens; output ${data.preset.output_rate} / million; web search ${data.preset.search_rate} / call, plus retrieved input tokens. <a href={data.preset.pricing_source} target="_blank" rel="noreferrer">Official pricing</a> · <a href={data.preset.model_source} target="_blank" rel="noreferrer">Model support</a> · verified {data.preset.verified_at}. Reservations are estimates, not guaranteed billing limits.</Alert>}
    <Button disabled={busy} onClick={()=>void run(async()=>{await crmRequest('/intelligence/settings/openai/preset','POST',{});})}>Use verified inexpensive OpenAI preset</Button>
    {data&&['claude'].map(p=><Typography key={p} variant="body2">{p}: {data.providers.find((v:Row)=>v.provider===p)?.configured?'Backend key available':'Backend key missing'} · {data.providers.find((v:Row)=>v.provider===p)?.model}</Typography>)}
    <details><summary>Visibility provider configuration</summary><Stack spacing={2} mt={2}><TextField select label="Provider" fullWidth value={provider} onChange={e=>setProvider(e.target.value)}>{['openai','claude'].map(p=><MenuItem key={p} value={p}>{p}</MenuItem>)}</TextField>
    <Typography>{provider}: {config.configured?'Backend key available':'Backend key required: '+(config.credential||'OPENAI_API_KEY')}</Typography>
    <Button disabled={busy} onClick={()=>void run(async()=>{const result=await crmRequest('/intelligence/settings/'+provider+'/test','POST',{});if(!result.connected||result.compatible===false)throw new Error(result.detail);setNotice(result.detail);})}>Test provider connectivity and model (no generation)</Button>
    <TextField label="Selected API model" value={config.model||''} onChange={e=>change('model',e.target.value)}/>
    <Typography variant="body2">Use a model supporting the selected provider’s native search API. OpenAI remains the primary discovery and analysis provider. Verify current model availability and token / search prices in the <a href={data?.visibilityPresets?.[provider]?.tool_source??'https://developers.openai.com/api/docs/guides/tools-web-search'} target="_blank" rel="noreferrer">official provider documentation</a>. Prices are entered explicitly; paid execution remains blocked until confirmed.</Typography>
    {Object.entries({tokens:'Maximum output tokens',input_rate:'Input price per million tokens (USD)',output_rate:'Output price per million tokens (USD)',search_rate:'Search price per call (USD)'}).map(([k,label])=><TextField key={k} type="number" label={label} value={config[k]??''} onChange={e=>change(k,e.target.value)}/>)}
    <FormControlLabel label="I checked and confirmed model and search pricing" control={<Checkbox checked={!!config.pricing_confirmed} onChange={e=>change('pricing_confirmed',e.target.checked)}/>}/>
    <FormControlLabel label="Enable paid API requests" control={<Checkbox checked={!!config.enabled} onChange={e=>change('enabled',e.target.checked)}/>}/>
    <Button variant="contained" disabled={busy||!data} onClick={()=>void run(async()=>{const body:Row={...config,enabled:!!config.enabled,pricing_confirmed:!!config.pricing_confirmed};for(const k of ['tokens','input_rate','output_rate','search_rate'])body[k]=Number(body[k]);await crmRequest('/intelligence/settings/'+provider,'PUT',body);})}>Save provider configuration</Button>
    </Stack></details>
  </Stack></Paper>;
}
