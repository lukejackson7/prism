import {FindingSections} from '../components/FindingSections';
import {useState,useEffect} from 'react';
import {Alert,Box,Button,Checkbox,Dialog,DialogActions,DialogContent,DialogTitle,FormControlLabel,MenuItem,Paper,Stack,Table,TableBody,TableCell,TableContainer,TableHead,TableRow,TableSortLabel,TextField,Typography} from '@mui/material';
import {Sales} from './Commercial.js';
import GuidedWorkflow from './GuidedWorkflow';

type Row=Record<string,any>;
export async function crmRequest(path:string,method='GET',payload?:unknown){
  const multipart=payload instanceof FormData;
  const res=await fetch('/api'+path,{method,headers:payload&&!multipart?{'Content-Type':'application/json'}:undefined,
    body:multipart?payload:payload===undefined?undefined:JSON.stringify(payload)});
  const data=await res.json();
  if(!res.ok) throw new Error(data.error||'Request failed');
  return data;
}
const statuses=['Discovered','Screening','Qualified','Report ready','Contacted','Responded','Meeting scheduled','Proposal sent','Won','Lost','Disqualified','Do not contact'];
const confidence=['Unassessed','Low','Medium','High'];
const factorNames:Record<string,string>={deficiencies:'Confirmed actionable deficiencies',competitor_gap:'Measured competitor visibility gap',commercial_value:'Commercial value of acquisition',buying_relevance:'AI search relevance to buyers',qualification:'Business qualification'};
const weights=[30,25,20,15,10];
const columns:Record<string,string>={business_name:'Business',website:'Website',market_name:'Market',technical_score:'Website readiness',ai_visibility_score:'AI visibility',opportunity_score:'Sales opportunity',assessment_confidence:'Confidence',outreach_status:'Outreach status',actionable_deficiencies:'Actionable findings',opportunity_coverage:'Evidence coverage %',next_action:'Next action'};
const labels:Record<string,string>={business_name:'Business name',website:'Website',industry:'Industry',service_categories:'Confirmed service categories (one per line)',aliases:'Verified aliases (one per line)',location:'Geographic service area',contact_email:'Public email',contact_phone:'Public phone',contact_name:'Contact name',contact_role:'Contact role',contact_source_url:'Contact source URL',estimated_contract_value:'Estimated contract value ($)',last_contacted_date:'Last contacted',next_follow_up_date:'Next follow-up',notes:'Notes'};
const listKeys=['aliases','service_categories'];
const scores=['technical_score','ai_visibility_score','opportunity_score'];
const blank={outreach_status:'Discovered',assessment_confidence:'Unassessed',market_id:''};
function priority(a:Row,b:Row){
  const rank=(p:Row)=>['Qualified','Report ready','Contacted','Responded','Meeting scheduled','Proposal sent'].includes(p.outreach_status)?2:['Won','Lost','Disqualified','Do not contact'].includes(p.outreach_status)?0:1;
  return rank(b)-rank(a)||(b.opportunity_score??-1)-(a.opportunity_score??-1)||confidence.indexOf(b.assessment_confidence)-confidence.indexOf(a.assessment_confidence)||b.id-a.id;
}
export function Prospects({compact=false}:{compact?:boolean}={}){
  const [advanced,setAdvanced]=useState(false);
  const visibleColumns=Object.entries(columns).filter(([k])=>advanced||['business_name','technical_score','ai_visibility_score','opportunity_score','assessment_confidence','outreach_status','next_action'].includes(k));
  const [audits,setAudits]=useState<Row[]>([]);
  const [rows,setRows]=useState<Row[]>([]),[markets,setMarkets]=useState<Row[]>([]);
  const [selected,setSelected]=useState<number[]>([]),[filter,setFilter]=useState<Row>({}),[sort,setSort]=useState({key:'',asc:true});
  const [form,setForm]=useState<Row|null>(null),[factors,setFactors]=useState<Row>({});
  const [preview,setPreview]=useState<Row[]|null>(null),[merge,setMerge]=useState(false),[bulkMarket,setBulkMarket]=useState('');
  const [message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const load=async()=>{const [p,m,a]=await Promise.all([crmRequest('/prospects'),crmRequest('/markets'),crmRequest('/audits')]);setRows(p);setMarkets(m);setAudits(a);};
  const act=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');setMessage('');try{await fn();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
  useEffect(()=>{void act(async()=>{
    await load();
    const id=Number(new URLSearchParams(location.search).get('prospectId'));
    if(id) await open(id);
  });},[]);
  useEffect(()=>{if(!audits.some(a=>a.status==='running'))return;const timer=setInterval(()=>{void load().catch(e=>setError(String(e)));},4000);return()=>clearInterval(timer);},[audits]);
  const open=async(id:number)=>{
    const detail=await crmRequest('/prospects/'+id);
    for(const key of listKeys) detail[key]=JSON.parse(detail[key]||'[]').join('\n');
    setFactors(detail.assessment.factors);setForm(detail);
  };
  const save=async()=>{
    if(!form)return;
    const payload={...form};
    for(const key of listKeys) payload[key]=(form[key]||'').split('\n');
    if(form.id)payload.opportunity_factors=Object.fromEntries(Object.entries(factors).filter(([,v])=>v.value!==''&&v.value!=null||v.evidence?.trim()).map(([k,v])=>[k,{value:v.value===''||v.value==null?null:Number(v.value),evidence:v.evidence||''}]));
    await crmRequest('/prospects'+(form.id?'/'+form.id:''),form.id?'PATCH':'POST',payload);
    await load();if(form.id)await open(form.id);else setForm(null);setMessage('Prospect saved. Continue with the next assessment step below.');
  };
  const shown=rows.filter(p=>Object.entries(filter).every(([k,v])=>{
    if(!v)return true;
    if([...scores,'actionable_deficiencies','opportunity_coverage'].includes(k)) return p[k]!=null&&p[k]>=Number(v);
    if(k==='search') return [p.business_name,p.website,p.contact_name,p.notes].some(x=>String(x??'').toLowerCase().includes(v.toLowerCase()));
    if(k==='industry'||k==='location')return String(p[k]??'').toLowerCase().includes(v.toLowerCase());
    return String(p[k]??'')===v;
  })).sort((a,b)=>{
    if(!sort.key)return priority(a,b);
    const x=a[sort.key],y=b[sort.key];
    if(x==null||y==null)return Number(x==null)-Number(y==null);
    return (typeof x==='number'?x-y:String(x).localeCompare(String(y)))*(sort.asc?1:-1);
  });
  const displayed=compact?shown.slice(0,5):shown;
  const selectedRows=displayed.filter(p=>selected.includes(p.id));
  const updateFilter=(k:string,v:string)=>{setFilter({...filter,[k]:v});setSelected([]);};
  const audit=async(items:Row[])=>{
    let n=0;
    for(const p of items){try{await crmRequest('/audits','POST',{url:p.website,prospectId:p.id});n++;}
      catch(e){throw new Error(n+' queued before '+p.website+' failed: '+String(e));}}
    await load();setMessage(n+' assessment(s) queued. Progress updates below.');
  };
  const feedback=error?<Alert severity="error">{error}</Alert>:message?<Alert severity="success">{message}</Alert>:null;
  return <Stack spacing={2}>
    <Stack direction="row" flexWrap="wrap" alignItems="center" gap={1}>
      <Typography variant={compact?'h5':'h4'} sx={{mr:'auto'}}>{compact?'Prioritized prospect queue':'Prospects'}</Typography>
      <Button onClick={()=>void act(load)} disabled={busy}>Refresh</Button>
      <Button onClick={()=>setAdvanced(!advanced)}>{advanced?'Hide advanced controls':'Advanced filters, columns and export'}</Button>
      {advanced&&<Button href="/api/prospects/export">Export CSV</Button>}
      <Button variant="outlined" component="label" disabled={busy}>Import CSV<input hidden type="file" accept=".csv,text/csv" onChange={e=>{
        const file=e.target.files?.[0];e.target.value='';if(!file)return;
        void act(async()=>{const data=new FormData();data.append('file',file);setPreview((await crmRequest('/prospects/import/preview','POST',data)).rows);setMerge(false);});
      }}/></Button>
      <Button variant="contained" disabled={busy} onClick={()=>{setError('');setFactors({});setForm({...blank});}}>Add prospect</Button>
    </Stack>
    {!form&&!preview&&feedback}
    {advanced&&<Stack direction="row" gap={1} flexWrap="wrap">
      {Object.entries({search:'Name or website',industry:'Industry',location:'Location'}).map(([k,l])=><TextField size="small" sx={{width:155}} key={k} label={l} value={filter[k]||''} onChange={e=>updateFilter(k,e.target.value)}/>)}
      {Object.entries({market_id:markets.map(m=>[String(m.id),m.name]),outreach_status:statuses.map(s=>[s,s]),assessment_confidence:confidence.map(s=>[s,s])}).map(([k,opts])=><TextField select size="small" key={k} label={k==='market_id'?'Market':columns[k]} sx={{minWidth:145}} value={filter[k]||''} onChange={e=>updateFilter(k,e.target.value)}><MenuItem value="">All</MenuItem>{opts.map(([v,l])=><MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField>)}
      {[...scores,'actionable_deficiencies','opportunity_coverage'].map(k=><TextField size="small" key={k} type="number" label={'Min. '+columns[k]} sx={{width:140}} inputProps={{min:0,max:100}} value={filter[k]??''} onChange={e=>updateFilter(k,e.target.value)}/>)}
    </Stack>}
    {!!selectedRows.length&&<Stack direction="row" alignItems="center" gap={1}><Typography>{selectedRows.length} selected</Typography>
      <TextField select label="Assign market" size="small" sx={{minWidth:150}} value={bulkMarket} onChange={e=>setBulkMarket(e.target.value)}><MenuItem value="">Unassigned</MenuItem>{markets.map(m=><MenuItem key={m.id} value={m.id}>{m.name}</MenuItem>)}</TextField>
      <Button disabled={busy} onClick={()=>void act(async()=>{await crmRequest('/prospects/bulk-market','POST',{ids:selectedRows.map(p=>p.id),market_id:bulkMarket});await load();setSelected([]);})}>Apply assignment</Button>
      <Button disabled={busy} onClick={()=>void act(()=>audit(selectedRows))}>Audit selected</Button></Stack>}
    <Typography>Assessments: {audits.filter(a=>a.status==='running').length} queued or running / {audits.filter(a=>a.status==='complete').length} successful / {audits.filter(a=>a.status==='failed').length} failed</Typography>
    <TableContainer component={Paper}><Table size="small"><TableHead><TableRow><TableCell><Checkbox inputProps={{'aria-label':'Select visible prospects'}} checked={!!displayed.length&&selectedRows.length===displayed.length} onChange={e=>setSelected(e.target.checked?displayed.map(p=>p.id):[])}/></TableCell>{visibleColumns.map(([k,l])=><TableCell key={k}><TableSortLabel active={sort.key===k} direction={sort.asc?'asc':'desc'} onClick={()=>setSort({key:k,asc:k!==sort.key||!sort.asc})}>{l}</TableSortLabel></TableCell>)}</TableRow></TableHead>
      <TableBody>{displayed.map(p=><TableRow key={p.id}><TableCell><Checkbox inputProps={{'aria-label':'Select '+p.business_name}} checked={selected.includes(p.id)} onChange={e=>setSelected(e.target.checked?[...selected,p.id]:selected.filter(i=>i!==p.id))}/></TableCell>
      {visibleColumns.map(([k])=><TableCell key={k}>{k==='business_name'?<><Button onClick={()=>void act(()=>open(p.id))}>{p.business_name}</Button><Typography variant="caption" display="block">{p.website}</Typography></>:k==='next_action'?<><Typography variant="body2">{p.next_action}</Typography><details><summary>Actions</summary><Stack><Button disabled={busy} onClick={()=>void act(()=>audit([p]))}>Audit website</Button><Button onClick={()=>void act(()=>open(p.id))}>Review findings</Button><Button href={'/prospects?prospectId='+p.id+'&step=visibility'}>Measure visibility</Button><Button href={'/reports?prospectId='+p.id}>Generate report</Button><Button href={'/prospects?prospectId='+p.id+'&step=outreach'}>Prepare outreach</Button></Stack></details></>:p[k]??(k==='technical_score'?(audits.find(a=>a.prospect_id===p.id)?.status==='failed'?'Assessment unsuccessful':audits.find(a=>a.prospect_id===p.id)?.status==='running'?'Assessment in progress':'Not yet assessed'):k==='ai_visibility_score'?'Insufficient evidence':k==='opportunity_score'?'Provisional ('+(p.opportunity_coverage??0)+'% evidence)':'Unavailable')}</TableCell>)}</TableRow>)}</TableBody></Table>
      {!shown.length&&<Typography sx={{p:3}}>No matching prospects.</Typography>}</TableContainer>
    <Dialog open={!!preview} maxWidth="md" fullWidth onClose={()=>!busy&&setPreview(null)}><DialogTitle>Review CSV import</DialogTitle><DialogContent>
      {feedback}<Typography>{preview?.length} rows · {preview?.filter(p=>p.duplicate).length} duplicates</Typography>
      <FormControlLabel control={<Checkbox checked={merge} onChange={e=>setMerge(e.target.checked)}/>} label="Merge duplicates by filling empty fields and combining verified lists"/>
      <Table size="small"><TableHead><TableRow>{['Business','Website','Contact','Market','Action'].map(l=><TableCell key={l}>{l}</TableCell>)}</TableRow></TableHead><TableBody>{preview?.map((p,i)=><TableRow key={i}><TableCell>{p.business_name}</TableCell><TableCell>{p.website}</TableCell><TableCell>{p.contact_name}</TableCell><TableCell>{markets.find(m=>m.id===p.market_id)?.name||'—'}</TableCell><TableCell>{p.duplicate?merge?'Merge':'Skip':'Add'}</TableCell></TableRow>)}</TableBody></Table></DialogContent>
      <DialogActions><Button onClick={()=>setPreview(null)} disabled={busy}>Cancel</Button><Button disabled={busy} onClick={()=>void act(async()=>{const result=await crmRequest('/prospects/import','POST',{rows:preview,merge});setPreview(null);await load();setMessage(result.imported+' added, '+result.merged+' merged, '+result.skipped+' skipped.');})}>Confirm import</Button></DialogActions></Dialog>
    <Dialog open={!!form} fullWidth maxWidth="md" onClose={()=>!busy&&setForm(null)}><DialogTitle>{form?.id?form.business_name:'Add prospect'}</DialogTitle><DialogContent dividers>
      {form&&<Stack spacing={2}>{feedback}
      <Typography variant="h6">Business information</Typography><Typography>Confirm actual service offerings and geographic service area from website evidence. Discovery claims remain unverified until reviewed. Save the confirmed fields before preparing visibility measurements.</Typography>
      <Box sx={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))',gap:2}}>
      {Object.entries(labels).map(([k,l])=><TextField size="small" key={k} label={l} required={k==='website'} helperText={k==='business_name'&&!form.id?'Optional. Defaults to the website domain.':undefined} type={k.endsWith('_date')?'date':k==='estimated_contract_value'?'number':'text'} multiline={listKeys.includes(k)||k==='notes'} InputLabelProps={k.endsWith('_date')?{shrink:true}:undefined} value={form[k]??''} onChange={e=>setForm({...form,[k]:e.target.value})}/>)}
      {Object.entries({market_id:markets.map(m=>[m.id,m.name]),outreach_status:statuses.map(s=>[s,s]),assessment_confidence:confidence.map(s=>[s,s])}).map(([k,opts])=><TextField size="small" select key={k} label={k==='market_id'?'Market':columns[k]} value={form[k]??''} onChange={e=>setForm({...form,[k]:e.target.value})}>{k==='market_id'&&<MenuItem value="">Unassigned</MenuItem>}{opts.map(([v,l])=><MenuItem key={v} value={v}>{l}</MenuItem>)}</TextField>)}</Box>
      {form.id&&<>
      <Typography variant="h6">Assessment results</Typography><Button disabled={busy} onClick={()=>void act(()=>open(form.id))}>Refresh findings</Button>
      <Typography>{form.visibility?.score==null?'Insufficient evidence ? confirm services and location, then approve visibility measurements.':'Measured visibility: '+form.visibility.score+'/100.'} Eligible observations: {form.visibility?.count??0} eligible observations in campaign {form.visibility?.campaignId??'legacy'}. <a href="/markets">Review shared search responses and classifications</a></Typography>
      {form.audits.slice(0,3).map((a:Row)=>{const raw=JSON.parse(a.findings||'{}');return <details key={a.id}><summary>Audit #{a.id} / {a.status} / {raw.pages?.length??0} observed pages</summary>
        {raw.error&&<Alert severity="error">{raw.error}</Alert>}
        {raw.identity&&<><Typography>Extracted identity: {raw.identity.companyName} / {raw.identity.contactEmails?.join(', ')} / {raw.identity.phones?.join(', ')}</Typography><Button disabled={busy} onClick={()=>{if(window.confirm('Apply extracted identity and public contacts from this website? Existing saved values may be replaced.'))void act(async()=>{await crmRequest('/prospects/'+form.id+'/identity','POST',{confirmOverwrite:true});await open(form.id);await load();});}}>Review and apply latest extracted identity</Button></>}
        {raw.pages?.map((p:Row)=><div key={p.url}><a href={p.url} target="_blank" rel="noreferrer">{p.url}</a>{p.signals&&<Typography variant="body2">Service passages: {p.signals.services?.join('; ')} / Location passages: {p.signals.locations?.join('; ')}</Typography>}</div>)}
        <FindingSections findings={raw.findings||[]}/>
      </details>})}
      <Typography variant="h6">Assessment history</Typography>
      {form.audits.map((a:Row)=><Box key={a.id}><a href={'/api/audits/'+a.id} target="_blank" rel="noreferrer">{a.started_at} · {a.status} · {a.url}</a> · {a.score??'Unavailable'}</Box>)}
      <Stack direction="row"><Button disabled={busy} onClick={()=>void act(()=>audit([form]))}>Audit saved website</Button><Button href={'/reports?prospectId='+form.id}>Review reports</Button></Stack>
      <GuidedWorkflow prospectId={form.id}/>
      <details><summary>Sales qualification</summary><Typography>Prism proprietary methodology. Evidence suggestions require analyst review. Commercial value, buying relevance and viability require manual confirmation; incomplete scores remain provisional.</Typography>
      <Typography>{form.assessment.provisional?'Provisional · possible score '+form.assessment.possibleRange.join('–'):form.opportunity_score+'/100'} · {form.assessment.coverage}% of factor weight assessed</Typography><Typography>{form.assessment.explanation} Missing: {form.assessment.missingFactors?.map((k:string)=>factorNames[k]||k).join(', ')||'None'}.</Typography>
      {Object.entries(factorNames).map(([k,l],i)=><Stack direction="row" gap={1} key={k}><TextField size="small" label={l+' ('+weights[i]+'%)'} type="number" inputProps={{min:0,max:100}} sx={{width:300}} value={factors[k]?.value??''} onChange={e=>setFactors({...factors,[k]:{...factors[k],value:e.target.value}})}/><TextField fullWidth size="small" label="Evidence or operator confirmation" value={factors[k]?.evidence||''} onChange={e=>setFactors({...factors,[k]:{...factors[k],evidence:e.target.value}})}/></Stack>)}
</details>
      <Typography variant="h6">Outreach</Typography><Sales prospectId={form.id}/></>}
      </Stack>}</DialogContent><DialogActions>
        {form?.id&&<Button color="warning" disabled={busy} onClick={()=>{if(window.confirm('Archive this prospect and retain its history?'))void act(async()=>{await crmRequest('/prospects/'+form.id+'/archive','POST');setForm(null);await load();});}}>Archive</Button>}
        <Button disabled={busy} onClick={()=>setForm(null)}>Close</Button><Button variant="contained" disabled={busy||!form?.website?.trim()} onClick={()=>void act(save)}>Save prospect</Button>
      </DialogActions></Dialog>
  </Stack>;
}
export default Prospects;
