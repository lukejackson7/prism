import {useEffect,useState} from 'react';
import {Accordion,AccordionDetails,AccordionSummary,Alert,Button,MenuItem,Stack,TextField,Typography} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {request} from '../api';

type SavedPrompt={id:number;report_revision:number;template_version:string;created_at:string;markdown:string};
export default function ImplementationPrompt({reportId,revision,disabled=false}:{reportId:string;revision:number;disabled?:boolean}){
  const [history,setHistory]=useState<SavedPrompt[]>([]),[prompt,setPrompt]=useState<SavedPrompt>(),[expanded,setExpanded]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const base='/reports/'+reportId+'/implementation-prompts';
  useEffect(()=>{
    let active=true;
    setHistory([]);setPrompt(undefined);setError('');setNotice('');setExpanded(false);
    request<SavedPrompt[]>(base).then(async rows=>{
      if(!active)return;setHistory(rows);
      if(rows.length){const latest=await request<SavedPrompt>(base+'/'+rows[0].id);if(active)setPrompt(latest);}
    }).catch(e=>{if(active)setError(e.message)});
    return()=>{active=false};
  },[base]);
  const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');setNotice('');try{await fn()}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}};
  const generate=()=>run(async()=>{
    const saved=await request<SavedPrompt>(base,{revision});setPrompt(saved);setExpanded(true);
    setHistory(await request<SavedPrompt[]>(base));setNotice('Prompt saved. Identical assessment inputs reuse the existing version.');
  });
  return <Stack spacing={1}>
    <Button variant="contained" disabled={busy||disabled} onClick={()=>void generate()}>{busy?'Loading prompt…':'Generate Implementation Prompt'}</Button>
    <Typography variant="caption" color="text.secondary">Uses this saved assessment and its source audit. No paid AI requests. Save assessment edits before generating; create a new assessment to use newer research.</Typography>
    {error&&<Alert severity="error">{error}<Button disabled={busy} onClick={()=>void generate()}>Retry generation</Button></Alert>}
    {notice&&<Alert severity="success" role="status">{notice}</Alert>}
    {prompt&&<Accordion expanded={expanded} onChange={(_,value)=>setExpanded(value)}>
      <AccordionSummary expandIcon={<ExpandMoreIcon/>}><Typography>Implementation prompt · Template {prompt.template_version} · Assessment revision {prompt.report_revision}</Typography></AccordionSummary>
      <AccordionDetails><Stack spacing={2}>
        {prompt.report_revision!==revision&&<Alert severity="info">This prompt uses an earlier assessment revision. Regenerate to use the current saved assessment.</Alert>}
        <Stack direction="row" flexWrap="wrap" gap={1}>
          <Button disabled={busy} onClick={()=>void run(async()=>{await navigator.clipboard.writeText(prompt.markdown);setNotice('Prompt copied.');})}>Copy prompt</Button>
          <Button href={'/api'+base+'/'+prompt.id+'?format=markdown'} download>Download Markdown</Button>
          <Button disabled={busy||disabled} onClick={()=>void generate()}>Regenerate from current assessment</Button>
        </Stack>
        <TextField select label="Saved prompt history" value={history.some(p=>p.id===prompt.id)?prompt.id:''} disabled={busy} onChange={e=>void run(async()=>setPrompt(await request<SavedPrompt>(base+'/'+e.target.value)))}>
          {history.map(p=><MenuItem key={p.id} value={p.id}>#{p.id} · {p.created_at} UTC · Assessment revision {p.report_revision} · Template {p.template_version}</MenuItem>)}
        </TextField>
        <TextField label="Generated implementation prompt (Markdown)" multiline minRows={12} maxRows={30} value={prompt.markdown} slotProps={{input:{readOnly:true,sx:{fontFamily:'monospace',fontSize:13}}}} fullWidth/>
      </Stack></AccordionDetails>
    </Accordion>}
  </Stack>;
}
