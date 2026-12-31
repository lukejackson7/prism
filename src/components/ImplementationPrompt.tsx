import {useEffect,useState} from 'react';
import {Accordion,AccordionDetails,AccordionSummary,Alert,Box,Button,Checkbox,FormControlLabel,MenuItem,Radio,Stack,TextField,Typography} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {request} from '../api';

import {implementationModules,servicePackages,packageConfiguration,normalizeConfiguration,limitLabels,recurringContextFields,packageAccess,supportsContentDevelopment,contentDevelopmentPolicy,type DeliverableLimits,type ImplementationConfiguration,type NormalizedConfiguration} from '../implementationConfiguration';

type SavedPrompt={historical?:boolean;executionStatus?:string;id:number;report_revision:number;template_version:string;created_at:string;markdown:string;testing_markdown:string|null;configuration:ImplementationConfiguration|null};
export default function ImplementationPrompt({reportId,revision,disabled=false}:{reportId:string;revision:number;disabled?:boolean}){
  const [history,setHistory]=useState<SavedPrompt[]>([]),[prompt,setPrompt]=useState<SavedPrompt>(),[expanded,setExpanded]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [configuration,setConfiguration]=useState<NormalizedConfiguration>(packageConfiguration());
  const [kind,setKind]=useState<'implementation'|'testing'>('implementation');
  const restore=(saved:SavedPrompt)=>{setPrompt(saved);setConfiguration(normalizeConfiguration(saved.configuration??undefined));};
  const base='/reports/'+reportId+'/implementation-prompts';
  useEffect(()=>{
    let active=true;
    setConfiguration(packageConfiguration());setKind('implementation');setHistory([]);setPrompt(undefined);setError('');setNotice('');setExpanded(false);
    request<SavedPrompt[]>(base).then(async rows=>{
      if(!active)return;setHistory(rows);
      if(rows.length){const latest=await request<SavedPrompt>(base+'/'+rows[0].id);if(active)restore(latest);}
    }).catch(e=>{if(active)setError(e.message)});
    return()=>{active=false};
  },[base]);
  const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');setNotice('');try{await fn()}catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}};
  const generate=(target=kind)=>run(async()=>{
    const {packageId,modules,contentDevelopment,limits,recurring}=configuration;
    const saved=await request<SavedPrompt>(base,{revision,configuration:{packageId,modules,contentDevelopment,limits,recurring}});restore(saved);setKind(target);setExpanded(true);
    setHistory(await request<SavedPrompt[]>(base));setNotice('Prompt saved. Identical assessment inputs reuse the existing version.');
  });
  return <Stack spacing={1}>
    <Typography variant="subtitle2">Service package</Typography>
    <Box role="radiogroup" aria-label="Service package" sx={{display:'grid',gridTemplateColumns:{xs:'1fr',sm:'repeat(2, 1fr)'},gap:1}}>
      {servicePackages.map(p=><Box key={p.id} sx={{border:2,borderColor:configuration.packageId===p.id?'primary.main':'divider',borderRadius:1,p:1.5}}>
        <FormControlLabel label={<Typography fontWeight={600}>{p.name}</Typography>} control={<Radio name="service-package" checked={configuration.packageId===p.id} disabled={busy} onChange={()=>setConfiguration(packageConfiguration(p.id))}/>}/>
        <Typography>${p.price.toLocaleString('en-US')}{p.priceSuffix} {p.billing==='monthly'?'/month':'one-time'}</Typography>
        <Typography variant="caption">{p.cadence}</Typography>
        <Box component="ul" sx={{pl:2,my:1}}>{p.capabilities.map(c=><li key={c}><Typography variant="caption">{c}</Typography></li>)}</Box>
        {(Object.keys(limitLabels) as (keyof DeliverableLimits)[]).map(key=><Typography key={key} display="block" variant="caption">{limitLabels[key]}: {p.id==='initial'&&(key==='contentAssets'||key==='quarterlyResearchAssets')?'Optional strategic work when enabled, within one day':p.limits[key]===null?'Applicable work within one day':`Up to ${p.limits[key]}`} {supportsContentDevelopment(p.id)&&(key==='contentAssets'||key==='quarterlyResearchAssets')?' when Content Development is enabled; no quota':''}</Typography>)}
        <Typography display="block" variant="caption">Minimum required access: {packageAccess.mandatory}</Typography>
        <Typography display="block" variant="caption">Optional integrations: {packageAccess.optional}</Typography>
      </Box>)}
    </Box>
    <Typography variant="caption">Prices and limits are configurable defaults. Package selection does not establish payment, client approval or website authorization. Additional scope needs separate approval.</Typography>
    <Typography variant="caption">Excluded from all packages: social media management, general blog management, photography, email marketing and advertising management.</Typography>
    {supportsContentDevelopment(configuration.packageId)&&<Box>
      <FormControlLabel label="Content Development" control={<Checkbox checked={configuration.contentDevelopment===true} disabled={busy} onChange={(_,checked)=>setConfiguration({...configuration,contentDevelopment:checked})}/>}/>
      <Typography display="block" variant="caption">{contentDevelopmentPolicy}</Typography>
      <Typography display="block" variant="caption">When disabled, the full technical methodology, existing content optimization, business-specific recommendations and independent testing remain in scope.</Typography>
    </Box>}
    {prompt&&(!prompt.configuration||!('packageId' in prompt.configuration))&&<Alert severity="info">Historical prompt and configuration are preserved. The editor defaults legacy configurations to Initial Optimization and retains module selections where available. Choose the purchased package for new generation.</Alert>}
    {configuration.packageId!=='initial'&&<Accordion disableGutters defaultExpanded>
      <AccordionSummary expandIcon={<ExpandMoreIcon/>}><Typography variant="body2">Recurring implementation context</Typography></AccordionSummary>
      <AccordionDetails><Stack spacing={1}>
        <Typography variant="caption">Use the current reporting period and delivery ledger. Missing history is reported as unavailable. Regenerating a prompt does not start another monthly activity or reset allowances.</Typography>
        {recurringContextFields.map(([key,label])=><TextField key={key} label={label} size="small" multiline minRows={key==='reportingPeriod'?1:2} value={configuration.recurring?.[key]??''} disabled={busy} slotProps={{htmlInput:{maxLength:6000}}} onChange={e=>setConfiguration({...configuration,recurring:{...configuration.recurring,[key]:e.target.value}})}/>)}
        <Typography variant="subtitle2">Remaining deliverable allowances</Typography>
        <Typography variant="caption">Leave blank if unknown; reconcile before execution. Research allowance covers the quarter.</Typography>
        {(Object.keys(limitLabels) as (keyof DeliverableLimits)[]).map(key=><TextField key={key} type="number" size="small" label={'Remaining '+limitLabels[key].toLowerCase()} value={configuration.recurring?.remainingAllowances?.[key]??''} disabled={busy} slotProps={{htmlInput:{min:0,max:configuration.limits[key]??undefined,step:1}}} onChange={e=>{
          const allowances={...configuration.recurring?.remainingAllowances};
          if(e.target.value==='')delete allowances[key];
          else {const value=Number(e.target.value);if(!Number.isInteger(value)||value<0||value>(configuration.limits[key]??Infinity))return;allowances[key]=value;}
          setConfiguration({...configuration,recurring:{...configuration.recurring,remainingAllowances:allowances}});
        }}/>)}
      </Stack></AccordionDetails>
    </Accordion>}
    <Accordion disableGutters>
      <AccordionSummary expandIcon={<ExpandMoreIcon/>}><Typography variant="body2">Advanced Configuration</Typography></AccordionSummary>
      <AccordionDetails><Stack spacing={1}>
        <Alert severity="info">Optional modules may be disabled. Modules outside this package permit planning only and require separate scope approval before execution. Deliverable limits can only be reduced. Safety, rollback, evidence validation and regression testing always apply.</Alert>
        {(Object.keys(limitLabels) as (keyof DeliverableLimits)[]).map(key=><TextField key={key} type="number" size="small" label={'Limit: '+limitLabels[key]} value={configuration.limits[key]??''} disabled={busy} helperText={configuration.packageSnapshot.limits[key]===null?'Blank = applicable work within one day':'Package maximum: '+configuration.packageSnapshot.limits[key]} slotProps={{htmlInput:{min:0,max:configuration.packageSnapshot.limits[key]??undefined,step:1}}} onChange={e=>{
          const ceiling=configuration.packageSnapshot.limits[key],value=e.target.value===''&&ceiling===null?null:Number(e.target.value);
          if(value!==null&&(!Number.isInteger(value)||value<0||(ceiling!==null&&value>ceiling)))return;
          setConfiguration(normalizeConfiguration({...configuration,limits:{...configuration.limits,[key]:value}}));
        }}/>)}
        {['Website','Research and growth','Agent tooling'].map(category=><Accordion key={category} disableGutters>
          <AccordionSummary expandIcon={<ExpandMoreIcon/>}><Typography variant="body2">{category} ({implementationModules.filter(m=>m.category===category&&configuration.modules.includes(m.id)).length}/{implementationModules.filter(m=>m.category===category).length})</Typography></AccordionSummary>
          <AccordionDetails><Stack>{implementationModules.filter(m=>m.category===category).map(m=><FormControlLabel key={m.id} label={m.label+((configuration.packageSnapshot.modules as readonly string[]).includes(m.id)?'':' - additional approval required')} control={<Checkbox size="small" checked={configuration.modules.includes(m.id)} disabled={busy} onChange={(_,checked)=>setConfiguration({...configuration,modules:implementationModules.filter(item=>item.id===m.id?checked:configuration.modules.includes(item.id)).map(item=>item.id)})}/>}/>)}</Stack></AccordionDetails>
        </Accordion>)}
      </Stack></AccordionDetails>
    </Accordion>
    <Button variant="contained" disabled={busy||disabled} onClick={()=>void generate('implementation')}>{busy?'Loading prompt…':'Generate Implementation Prompt'}</Button>
    <Button variant="outlined" disabled={busy||disabled} onClick={()=>void generate('testing')}>Generate Testing Prompt</Button>
    <Typography variant="caption" color="text.secondary">Uses this saved assessment and its source audit. No paid AI requests. Save assessment edits before generating; create a new assessment to use newer research.</Typography>
    {error&&<Alert severity="error">{error}<Button disabled={busy} onClick={()=>void generate()}>Retry generation</Button></Alert>}
    {notice&&<Alert severity="success" role="status">{notice}</Alert>}
    {prompt&&<Accordion expanded={expanded} onChange={(_,value)=>setExpanded(value)}>
      <AccordionSummary expandIcon={<ExpandMoreIcon/>}><Typography>{kind==='testing'?'Testing prompt':'Implementation prompt'} &middot; Template {prompt.template_version} &middot; Assessment revision {prompt.report_revision}</Typography></AccordionSummary>
      <AccordionDetails><Stack spacing={2}>
        {prompt.report_revision!==revision&&<Alert severity="info">This prompt uses an earlier assessment revision. Regenerate to use the current saved assessment.</Alert>}
        {JSON.stringify(configuration)!==JSON.stringify(normalizeConfiguration(prompt.configuration??undefined))&&<Alert severity="info">Configuration changed. Generate a prompt to save these selections; the displayed saved version is unchanged.</Alert>}
        <Stack direction="row" flexWrap="wrap" gap={1}>
          <Button disabled={busy||(kind==='testing'&&!prompt.testing_markdown)} onClick={()=>void run(async()=>{await navigator.clipboard.writeText(kind==='testing'?prompt.testing_markdown??'':prompt.markdown);setNotice('Prompt copied.');})}>Copy prompt</Button>
          <Button disabled={kind==='testing'&&!prompt.testing_markdown} href={'/api'+base+'/'+prompt.id+'?format=markdown&kind='+kind} download>Download Markdown</Button>
          <Button disabled={busy||(kind==='implementation'&&!prompt.testing_markdown)} onClick={()=>setKind(kind==='testing'?'implementation':'testing')}>{kind==='testing'?'View implementation prompt':'View testing prompt'}</Button>
          <Button disabled={busy||disabled} onClick={()=>void generate()}>Regenerate from current assessment</Button>
        </Stack>
        <TextField select label="Saved prompt history" value={history.some(p=>p.id===prompt.id)?prompt.id:''} disabled={busy} onChange={e=>void run(async()=>restore(await request<SavedPrompt>(base+'/'+e.target.value)))}>
          {history.map(p=><MenuItem key={p.id} value={p.id}>#{p.id} · {p.created_at} UTC · Assessment revision {p.report_revision} · Template {p.template_version}</MenuItem>)}
        </TextField>
        {prompt.historical&&<Alert severity="warning">Historical evidence interpretation. Generate a new version before implementation or testing. This original remains available for audit history.</Alert>}
        <TextField label={kind==='testing'?'Generated testing prompt (Markdown)':'Generated implementation prompt (Markdown)'} multiline minRows={12} maxRows={30} value={kind==='testing'?prompt.testing_markdown??'This historical version has no testing prompt. Generate a new version from the saved assessment.':prompt.markdown} slotProps={{input:{readOnly:true,sx:{fontFamily:'monospace',fontSize:13}}}} fullWidth/>
      </Stack></AccordionDetails>
    </Accordion>}
  </Stack>;
}
