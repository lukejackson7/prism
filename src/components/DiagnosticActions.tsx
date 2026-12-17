import {useEffect,useState} from 'react';
import {Alert,Button,Checkbox,FormControlLabel,Stack,Typography} from '@mui/material';
import {request} from '../api';
export function DiagnosticActions({researchId}:{researchId:string}){
  const [settings,setSettings]=useState<any>(),[approved,setApproved]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[url,setUrl]=useState('');
  useEffect(()=>{setApproved(false);setUrl('');void request('/diagnostics/settings').then(setSettings).catch(()=>setSettings(undefined));},[researchId]);
  return <Stack spacing={1}>
    <Typography variant="body2">Full research downloads locally and includes public business contacts, saved AI responses and supporting evidence. Review before sharing. It is never automatically published to GitHub. No additional API cost.</Typography>
    <Stack direction="row" spacing={1}><Button href={'/api/research/'+researchId+'/export?format=compact'} download>Export compact research</Button><Button href={'/api/research/'+researchId+'/export?compression=gzip'} download>Complete evidence archive (.json.gz)</Button><Button href={'/api/research/'+researchId+'/export'} download>Full JSON</Button></Stack>
    <Stack direction="row" spacing={1}><Button href={'/api/research/'+researchId+'/diagnostics'} download>Export diagnostics</Button><Button href={'/api/research/'+researchId+'/diagnostics?format=text'} download>Diagnostic summary</Button></Stack>
    {settings?.enabled&&<details><summary>Optional private GitHub publication</summary><Typography variant="body2">Only sanitized operational metrics are published. Responses, website evidence and business or client details are excluded.</Typography>
      <FormControlLabel label={'Authorize publication of this research diagnostic bundle to '+settings.repository} control={<Checkbox checked={approved} onChange={e=>setApproved(e.target.checked)}/>}/>
      <Button disabled={busy||!approved||!settings.credentialConfigured} onClick={async()=>{setBusy(true);setError('');try{const r=await request<{url:string}>('/research/'+researchId+'/diagnostics/publish',{approved:true,scopeToken:settings.scopeToken});setUrl(r.url);setApproved(false);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}}>Publish sanitized diagnostics</Button>
      {!settings.credentialConfigured&&<Typography>Configure the server-side scoped credential in Settings before publishing.</Typography>}
    </details>}
    {error&&<Alert severity="warning">{error}</Alert>}{url&&<a href={url} target="_blank" rel="noreferrer">Published GitHub diagnostic file</a>}
  </Stack>;
}
