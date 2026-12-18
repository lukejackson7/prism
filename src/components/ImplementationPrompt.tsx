import {useEffect,useState} from 'react';
import {Accordion,AccordionDetails,AccordionSummary,Alert,Button,Checkbox,FormControlLabel,MenuItem,Stack,TextField,Typography} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {request} from '../api';

import {implementationModules,presetConfiguration,type ImplementationConfiguration} from '../implementationConfiguration';

type SavedPrompt={id:number;report_revision:number;template_version:string;created_at:string;markdown:string;testing_markdown:string|null;configuration:ImplementationConfiguration|null};
export default function ImplementationPrompt({reportId,revision,disabled=false}:{reportId:string;revision:number;disabled?:boolean}){
  const [history,setHistory]=useState<SavedPrompt[]>([]),[prompt,setPrompt]=useState<SavedPrompt>(),[expanded,setExpanded]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [configuration,setConfiguration]=useState<ImplementationConfiguration>(presetConfiguration('standard'));
  const [kind,setKind]=useState<'implementation'|'testing'>('implementation');
  const restore=(saved:SavedPrompt)=>{setPrompt(saved);setConfiguration(saved.configuration??presetConfiguration('standard'));};
  const base='/reports/'+reportId+'/implementation-prompts';
  useEffect(()=>{
    let active=true;
    setConfiguration(presetConfiguration('standard'));setKind('implementation');setHistory([]);setPrompt(undefined);setError('');setNotice('');setExpanded(false);
    request<SavedPrompt[]>(base).then(async rows=>{
      if(!active)return;setHistory(rows);
      if(rows.length){const latest=await request<SavedPrompt>(base+'/'+rows[0].id);if(active)restore(latest);}
    }).catch(e=>{if(active)setError(e.message)});
    return()=>{active=false};
  },[base]);
  const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');setNotice('');try{await fn()}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}};
  const generate=(target=kind)=>run(async()=>{
    const saved=await request<SavedPrompt>(base,{revision,configuration});restore(saved);setKind(target);setExpanded(true);
    setHistory(await request<SavedPrompt[]>(base));setNotice('Prompt saved. Identical assessment inputs reuse the existing version.');
  });
  return <Stack spacing={1}>
    <TextField select size="small" label="Implementation preset" value={configuration.preset} disabled={busy} onChange={e=>setConfiguration(e.target.value==='custom'?{...configuration,preset:'custom'}:presetConfiguration(e.target.value as 'standard'|'comprehensive'))}>
      <MenuItem value="standard">Standard</MenuItem><MenuItem value="comprehensive">Comprehensive</MenuItem><MenuItem value="custom">Custom</MenuItem>
    </TextField>
    <Typography variant="caption">Standard covers an initial implementation day; Comprehensive also includes experimental planning. Safety, rollback, evidence validation and regression testing always apply.</Typography>
    {['Website','Research and growth','Agent tooling'].map(category=><Accordion key={category} disableGutters>
      <AccordionSummary expandIcon={<ExpandMoreIcon/>}><Typography variant="body2">{category} ({implementationModules.filter(m=>m.category===category&&configuration.modules.includes(m.id)).length}/{implementationModules.filter(m=>m.category===category).length})</Typography></AccordionSummary>
      <AccordionDetails><Stack>{implementationModules.filter(m=>m.category===category).map(m=><FormControlLabel key={m.id} label={m.label} control={<Checkbox size="small" checked={configuration.modules.includes(m.id)} disabled={busy} onChange={(_,checked)=>setConfiguration({preset:'custom',modules:implementationModules.filter(item=>item.id===m.id?checked:configuration.modules.includes(item.id)).map(item=>item.id)})}/>}/>)}</Stack></AccordionDetails>
    </Accordion>)}
    <Button variant="contained" disabled={busy||disabled} onClick={()=>void generate('implementation')}>{busy?'Loading prompt…':'Generate Implementation Prompt'}</Button>
    <Button variant="outlined" disabled={busy||disabled} onClick={()=>void generate('testing')}>Generate Testing Prompt</Button>
    <Typography variant="caption" color="text.secondary">Uses this saved assessment and its source audit. No paid AI requests. Save assessment edits before generating; create a new assessment to use newer research.</Typography>
    {error&&<Alert severity="error">{error}<Button disabled={busy} onClick={()=>void generate()}>Retry generation</Button></Alert>}
    {notice&&<Alert severity="success" role="status">{notice}</Alert>}
    {prompt&&<Accordion expanded={expanded} onChange={(_,value)=>setExpanded(value)}>
      <AccordionSummary expandIcon={<ExpandMoreIcon/>}><Typography>{kind==='testing'?'Testing prompt':'Implementation prompt'} &middot; Template {prompt.template_version} &middot; Assessment revision {prompt.report_revision}</Typography></AccordionSummary>
      <AccordionDetails><Stack spacing={2}>
        {prompt.report_revision!==revision&&<Alert severity="info">This prompt uses an earlier assessment revision. Regenerate to use the current saved assessment.</Alert>}
        {JSON.stringify(configuration)!==JSON.stringify(prompt.configuration??presetConfiguration('standard'))&&<Alert severity="info">Configuration changed. Generate a prompt to save these selections; the displayed saved version is unchanged.</Alert>}
        <Stack direction="row" flexWrap="wrap" gap={1}>
          <Button disabled={busy||(kind==='testing'&&!prompt.testing_markdown)} onClick={()=>void run(async()=>{await navigator.clipboard.writeText(kind==='testing'?prompt.testing_markdown??'':prompt.markdown);setNotice('Prompt copied.');})}>Copy prompt</Button>
          <Button disabled={kind==='testing'&&!prompt.testing_markdown} href={'/api'+base+'/'+prompt.id+'?format=markdown&kind='+kind} download>Download Markdown</Button>
          <Button disabled={busy||(kind==='implementation'&&!prompt.testing_markdown)} onClick={()=>setKind(kind==='testing'?'implementation':'testing')}>{kind==='testing'?'View implementation prompt':'View testing prompt'}</Button>
          <Button disabled={busy||disabled} onClick={()=>void generate()}>Regenerate from current assessment</Button>
        </Stack>
        <TextField select label="Saved prompt history" value={history.some(p=>p.id===prompt.id)?prompt.id:''} disabled={busy} onChange={e=>void run(async()=>restore(await request<SavedPrompt>(base+'/'+e.target.value)))}>
          {history.map(p=><MenuItem key={p.id} value={p.id}>#{p.id} · {p.created_at} UTC · Assessment revision {p.report_revision} · Template {p.template_version}</MenuItem>)}
        </TextField>
        <TextField label={kind==='testing'?'Generated testing prompt (Markdown)':'Generated implementation prompt (Markdown)'} multiline minRows={12} maxRows={30} value={kind==='testing'?prompt.testing_markdown??'This historical version has no testing prompt. Generate a new version from the saved assessment.':prompt.markdown} slotProps={{input:{readOnly:true,sx:{fontFamily:'monospace',fontSize:13}}}} fullWidth/>
      </Stack></AccordionDetails>
    </Accordion>}
  </Stack>;
}
