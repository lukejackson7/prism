import {useEffect,useState} from 'react';
import {Alert,Button,Checkbox,FormControlLabel,Paper,Stack,TextField,Typography} from '@mui/material';
import {request} from '../api';
export function DiagnosticSettings(){
  const [config,setConfig]=useState({enabled:false,repository:'',authorizeScope:false,credentialConfigured:false}),[message,setMessage]=useState('');
  useEffect(()=>{void request<typeof config>('/diagnostics/settings').then(setConfig).catch(e=>setMessage(e.message));},[]);
  return <details><summary>Optional private diagnostics publication</summary><Paper sx={{p:2}}><Stack spacing={2}>
    <Typography>Local diagnostic exports work without GitHub. To publish, use a dedicated private repository and a fine-grained token restricted to that repository with Contents write permission. Store it server-side as PRISM_DIAGNOSTICS_GITHUB_TOKEN in .env and restart Prism. Credentials are never returned to the browser.</Typography>
    <Typography>Server-side credential: {config.credentialConfigured?'configured':'not configured'}</Typography>
    <TextField label="Private diagnostics repository (owner/repository)" value={config.repository} onChange={e=>setConfig({...config,repository:e.target.value,authorizeScope:false})}/>
    <FormControlLabel label="Enable optional GitHub diagnostics publication" control={<Checkbox checked={config.enabled} onChange={e=>setConfig({...config,enabled:e.target.checked,authorizeScope:false})}/>}/>
    <FormControlLabel label="Authorize sanitized runtime metrics only for this repository. Each publication still requires my explicit action." control={<Checkbox checked={config.authorizeScope} onChange={e=>setConfig({...config,authorizeScope:e.target.checked})}/>}/>
    <Button onClick={async()=>{try{setConfig(await request('/diagnostics/settings',{enabled:config.enabled,repository:config.repository,authorizeScope:config.authorizeScope},'PUT'));setMessage('Diagnostic publication settings saved.');}catch(e){setMessage((e as Error).message);}}}>Save diagnostic settings</Button>
    {message&&<Alert severity="info">{message}</Alert>}
  </Stack></Paper></details>;
}
