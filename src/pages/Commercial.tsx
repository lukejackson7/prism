import { useEffect, useState, type ReactNode } from 'react';
import ImplementationPrompt from '../components/ImplementationPrompt';
import { Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';

type Row = Record<string,any>;
type Run = (fn:()=>Promise<void>)=>Promise<void>;
async function api(path:string, method='GET', data?:unknown) {
  const r=await fetch('/api'+path,{method,headers:data?{'Content-Type':'application/json'}:undefined,body:data?JSON.stringify(data):undefined});
  const result=await r.json();
  if(!r.ok) throw new Error(result.error?.message || result.error || r.statusText);
  return result;
}
async function saveReportPdf(id:string|number,draft:boolean,revision?:number){
  const query=new URLSearchParams({draft:String(draft)});if(revision!==undefined)query.set('revision',String(revision));
  const response=await fetch('/api/reports/'+id+'/pdf?'+query);
  if(!response.ok){const result=await response.json().catch(()=>null);throw Error(result?.error?.message||result?.error||'Could not save this PDF. Please try again.');}
  const url=URL.createObjectURL(await response.blob()),link=document.createElement('a');
  link.href=url;link.download=response.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1]||'Prism-assessment-'+id+'.pdf';
  document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function useAction() {
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  const run:Run=async fn=>{
    setBusy(true);setError('');
    try{await fn();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
  };
  return {run,busy,error:error && <Alert severity="error">{error}</Alert>};
}
function useRows(path:string,version=0) {
  const [resource,setResource]=useState<{path:string;rows:Row[];error:string;loading:boolean}>({path:'',rows:[],error:'',loading:true});
  useEffect(()=>{
    let active=true;
    setResource(p=>({...p,loading:true}));
    if(path) api(path).then(rows=>active && setResource({path,rows,error:'',loading:false})).catch(e=>active && setResource({path,rows:[],error:e.message,loading:false}));
    return ()=>{active=false;};
  },[path,version]);
  return resource.path===path ? resource : {rows:[],error:'',loading:!!path};
}
function Panel({title,children}:{title:string;children:ReactNode}) {
  return <Paper sx={{p:2.5}}><Stack spacing={2}><Typography variant="h6">{title}</Typography>{children}</Stack></Paper>;
}
const query=new URLSearchParams(window.location.search);
const today=()=>new Date().toLocaleDateString('en-CA');
function Field({label,value,onChange,type='text',multi=false,disabled=false}:{label:string;value:unknown;onChange:(s:string)=>void;type?:string;multi?:boolean;disabled?:boolean}){
  return <TextField disabled={disabled} label={label} size="small" fullWidth type={type} multiline={multi} minRows={multi?3:undefined}
    InputLabelProps={{shrink:true}} value={value??''} onChange={e=>onChange(e.target.value)}/>;
}
function Choice({label,value,onChange,options,empty='Choose…'}:{label:string;value:unknown;onChange:(s:string)=>void;options:[string|number,string][];empty?:string}) {
  return <TextField select size="small" label={label} value={options.some(([id])=>String(id)===String(value))?value:''}
    InputLabelProps={{shrink:true}} SelectProps={{displayEmpty:true}} onChange={e=>onChange(e.target.value)}>
    <MenuItem value="">{empty}</MenuItem>{options.map(([id,name])=><MenuItem value={id} key={id}>{name}</MenuItem>)}</TextField>;
}
const problem=(s:string)=>s && <Alert severity="error">{s}</Alert>;
const dollars=(s:string)=>s===''?null:Number(s);

export function Reports() {
  const params=new URLSearchParams(window.location.search);
  const [pid,setPid]=useState(params.get('prospectId')||params.get('prospect')||'');
  const [aid,setAid]=useState(params.get('auditId')||params.get('audit')||'');
  const [rid,setRid]=useState(params.get('reportId')||'');
  const [notice,setNotice]=useState('');
  const select=(value:string)=>{setRid(value);const url=new URL(location.href);value?url.searchParams.set('reportId',value):url.searchParams.delete('reportId');if(pid)url.searchParams.set('prospectId',pid);history.replaceState(null,'',url);};
  const [version,refresh]=useState(0);
  const [campaignId,setCampaign]=useState(''),[format,setFormat]=useState('executive'),[consultant,setConsultant]=useState(''),[periodStart,setStart]=useState(''),[periodEnd,setEnd]=useState('');
  const [campaigns,setCampaigns]=useState<Row[]>([]);
  const [reportSettings,setReportSettings]=useState<Row>({brand:'PRISM',consultant:'',contact:'',website:'',initialPrice:750,monthlyPrice:350});
  const prospects=useRows('/prospects'),audits=useRows('/audits'),reports=useRows('/reports'+(pid?'?prospectId='+pid:''),version);
  const marketId=prospects.rows.find(p=>String(p.id)===pid)?.market_id;
  useEffect(()=>{let active=true;setCampaigns([]);setCampaign('');if(marketId)api('/intelligence/markets/'+marketId).then(d=>{if(active){setCampaigns(d.campaigns);setCampaign(String(d.campaigns[0]?.id??0));}}).catch(()=>{});return()=>{active=false;};},[marketId]);
  useEffect(()=>{api('/report-settings').then(d=>{setConsultant(d.consultant);setReportSettings(d);}).catch(()=>{});},[]);
  useEffect(()=>{
    if(!pid && aid){const a=audits.rows.find(a=>String(a.id)===aid);if(a?.prospect_id)setPid(String(a.prospect_id));}
  },[aid,audits.rows,pid]);
  const {run,busy,error}=useAction();
  return <Stack spacing={2}>{notice&&<Alert severity="success">{notice}</Alert>}{error}{problem(prospects.error||audits.error||reports.error)}
    <details open={!rid}><summary>Prepare another assessment</summary><Panel title="Prepare an assessment">
      <Choice label="Report format" value={format} options={[['executive','Executive AI Visibility Assessment (2-3 pages)'],['proposal','Initial Optimization Proposal'],['monthly','Monthly Performance Report'],['comprehensive','Comprehensive diagnostics']]} onChange={setFormat}/>
      <Choice label="Measurement campaign" value={campaignId} empty="Latest campaign or legacy observations" options={[[0,'Legacy observations'],...campaigns.map(c=>[c.id,c.name] as [number,string])]} onChange={setCampaign}/>
      <details><summary>Branding and service fees</summary><Stack spacing={2}>{(['brand','contact','website','initialPrice','monthlyPrice'] as const).map(k=><Field key={k} label={({brand:'Report brand',contact:'Contact details',website:'Consultant website',initialPrice:'One-time project fee (USD)',monthlyPrice:'Monthly service fee (USD)'})[k]} type={k.includes('Price')?'number':'text'} value={reportSettings[k]} onChange={v=>setReportSettings(p=>({...p,[k]:k.includes('Price')?Number(v):v}))}/>)}<Button onClick={()=>run(async()=>{await api('/report-settings','PUT',{...reportSettings,consultant});})}>Save report defaults</Button></Stack></details>
      <Field label="Consultant contact (saved for future reports)" value={consultant} onChange={setConsultant}/>
      <Stack direction="row" gap={1}><Field type="date" label="Client reporting period start (optional)" value={periodStart} onChange={setStart}/><Field type="date" label="Period end" value={periodEnd} onChange={setEnd}/></Stack>
      <Choice label="Business" value={pid} options={prospects.rows.map(p=>[p.id,p.business_name])} onChange={s=>{setPid(s);setAid('');select('');const url=new URL(location.href);s?url.searchParams.set('prospectId',s):url.searchParams.delete('prospectId');for(const key of ['auditId','audit','prospect'])url.searchParams.delete(key);history.replaceState(null,'',url);}}/>
      <Choice label="Source audit" value={aid} empty="Latest completed assessment" options={audits.rows.filter(a=>String(a.prospect_id)===pid && a.status==='complete').map(a=>[a.id,'#'+a.id+' · '+a.finished_at+' · '+a.url])} onChange={setAid}/>
      <Box><Button variant="contained" disabled={!pid || busy} onClick={()=>run(async()=>{const r=await api('/reports','POST',{prospectId:Number(pid),auditId:aid?Number(aid):undefined,campaignId:campaignId===''?undefined:Number(campaignId),format,consultant,settings:{...reportSettings,consultant},periodStart:periodStart||undefined,periodEnd:periodEnd||undefined});select(String(r.id));setNotice('Draft #'+r.id+' saved to report history.');refresh(n=>n+1);})}>Create report draft</Button></Box>
    </Panel></details>
    {rid && <ReportEditor key={rid} id={rid} onSave={()=>refresh(n=>n+1)}/>}
    <Panel title="Report history">{reports.loading?'Loading saved reports...':reports.rows.length ? <Table size="small"><TableHead><TableRow>{['Assessment','Business','Created','Status','Actions'].map(h=><TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
      <TableBody>{reports.rows.map(r=><TableRow key={r.id}><TableCell>{r.title}</TableCell><TableCell>{r.business_name}</TableCell><TableCell>{r.created_at}</TableCell><TableCell>{r.status}</TableCell>
        <TableCell><Button onClick={()=>select(String(r.id))}>Review</Button><Button disabled={busy} onClick={()=>run(()=>saveReportPdf(r.id,r.status!=='Approved',r.revision))}>{busy?'Please wait…':'Download saved PDF'}</Button></TableCell></TableRow>)}</TableBody></Table>:'No saved assessments.'}{reports.error&&<Button onClick={()=>refresh(n=>n+1)}>Retry report history</Button>}</Panel>
  </Stack>;
}
function ReportEditor({id,onSave}:{id:string;onSave:()=>void}) {
  const [record,setRecord]=useState<Row>(),[summary,setSummary]=useState(''),[plan,setPlan]=useState('');
  const [reviewedUncertain,setReviewed]=useState(false),[notice,setNotice]=useState('');
  const {run,busy,error}=useAction();
  const load=async()=>{const r=await api('/reports/'+id);setRecord(r);setSummary(r.snapshot.summary);setPlan(r.snapshot.plan);setReviewed(false);};
  useEffect(()=>{void run(load);},[id]);
  const save=(approve:boolean)=>run(async()=>{await api('/reports/'+id,'PUT',{summary,plan,revision:record?.revision,approve,reviewedUncertain});setNotice(approve?'Report approved and saved.':'Draft saved to Prism.');onSave();await load();setNotice(approve?'Report approved and saved.':'Draft saved to Prism.');});
  const savePdf=()=>run(async()=>{
    let revision=record!.revision;
    if(record!.status==='Draft'&&(summary!==record!.snapshot.summary||plan!==record!.snapshot.plan)){
      await api('/reports/'+id,'PUT',{summary,plan,revision});revision++;setNotice('Draft saved to Prism. Preparing PDF download...');onSave();await load();
    }
    await saveReportPdf(id,record!.status==='Draft',revision);setNotice('Report saved in Prism. PDF download started; check your browser downloads.');
  });
  return <Panel title={'Review assessment #'+id}>{error}{notice&&<Alert severity="success">{notice}</Alert>}{!record&&!error&&<Typography>Loading saved report...</Typography>}{error&&<Button onClick={()=>run(load)}>Retry report</Button>}{record && <><Typography variant="body2">Saved in Prism | {record.status} | Revision {record.revision} | Created {record.created_at}</Typography>{(summary!==record.snapshot.summary||plan!==record.snapshot.plan)&&<Alert severity="info">You have unsaved changes. Save the draft to keep them after reopening.</Alert>}
    {record.verificationReviewRequired&&<Alert severity="warning">Business verification has changed. You can view this saved report here. Create a new draft from current evidence before approving or sharing it.</Alert>}
    {record.audit_id && <a href={'/auditor?auditId='+record.audit_id}>Open source audit #{record.audit_id}</a>}
    {<iframe title="Client-facing report preview" sandbox="" src={'/api/reports/'+id+'/preview?v='+record.revision} style={{border:'1px solid #cbd5e1',width:'100%',height:820,background:'#e8edf2',borderRadius:8}}/>}
    {record.status==='Draft' ? <><Field disabled={busy} multi label="Consultant perspective (edits appear in report)" value={summary} onChange={setSummary}/><Field disabled={busy} multi label="Delivery note (edits appear in report)" value={plan} onChange={setPlan}/>
      {record.snapshot.uncertainReviewRequired&&<FormControlLabel label="I reviewed uncertain findings and sample limitations against the source evidence for this version" control={<Checkbox checked={reviewedUncertain} onChange={e=>setReviewed(e.target.checked)}/>}/>}<Typography variant="body2">Save a draft PDF at any time. Review and approve the report before client delivery; draft PDFs are labeled as unapproved.</Typography>
      <Stack direction="row" spacing={1}><Button disabled={busy} onClick={()=>save(false)}>Save draft</Button>
      <Button variant="contained" disabled={busy || record.verificationReviewRequired || record.snapshot.uncertainReviewRequired&&!reviewedUncertain || summary!==record.snapshot.summary || plan!==record.snapshot.plan} onClick={()=>save(true)}>Approve reviewed version</Button></Stack></>
      :null}<Button disabled={busy||record.verificationReviewRequired} onClick={savePdf} variant="outlined">{busy?'Preparing PDF…':'Download PDF'}</Button><ImplementationPrompt key={id} reportId={id} revision={record.revision} disabled={busy||summary!==record.snapshot.summary||plan!==record.snapshot.plan}/></>}</Panel>;
}

export function Sales({prospectId}:{prospectId:number}) {return <SalesForm key={prospectId} id={prospectId}/>;}
function SalesForm({id}:{id:number}) {
  const [s,set]=useState<Row>(),[event,setEvent]=useState(''),[copied,setCopied]=useState(false);
  const {run,busy,error}=useAction(),reports=useRows('/reports?prospectId='+id);
  const url='/prospects/'+id+'/sales';
  useEffect(()=>{void run(async()=>set(await api(url)));},[url]);
  const change=(k:string,v:unknown)=>{set(p=>({...p,[k]:v}));setCopied(false);};
  const save=(opt_out=false)=>run(async()=>{set(await api(url,'PUT',{...s,event,opt_out}));setEvent('');});
  return <Panel title="Sales workspace">{error}{problem(reports.error)}{s && <>
    <a href={'/reports?prospectId='+id}>Prepare or review assessment</a>
    {reports.rows.filter(r=>r.status==='Approved').map(r=><a key={r.id} href={'/api/reports/'+r.id+'/pdf'}>Download assessment #{r.id} · {r.created_at}</a>)}
    {s.blocked || !s.eligible ? <Alert severity="info">{s.blocked?'Do not contact. Outreach is suppressed.':'Qualify this prospect to prepare outreach.'}</Alert>:
    <>{s.points.slice(0,5).map((p:Row,i:number)=><Typography key={i}>{p.label} · {p.detail} <a href={p.urls[0]} target="_blank" rel="noreferrer">Evidence</a></Typography>)}
      <Field multi label="Personalized email draft" value={s.draft} onChange={v=>change('draft',v)}/>
      <Button disabled={busy || !s.draft} onClick={()=>run(async()=>{await navigator.clipboard.writeText(s.draft);setCopied(true);})}>{copied?'Copied':'Copy email'}</Button>
      <Button disabled={busy||!s.draft} onClick={()=>{const url=URL.createObjectURL(new Blob([s.draft],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Prism-outreach-'+id+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Download email</Button>
      <Stack direction="row" spacing={1}><Field label="Proposed implementation fee ($)" type="number" value={s.implementation_fee} onChange={v=>change('implementation_fee',dollars(v))}/>
        <Field label="Proposed monthly fee ($)" type="number" value={s.monthly_fee} onChange={v=>change('monthly_fee',dollars(v))}/></Stack>
      <Field label="Next follow-up" type="date" value={s.follow_up} onChange={v=>change('follow_up',v||null)}/>
      {s.follow_up && s.follow_up<=today() && <Alert severity="warning">Follow-up due {s.follow_up}</Alert>}
      <Field label="Log outreach activity" value={event} onChange={setEvent}/>
      <Button disabled={busy} variant="contained" onClick={()=>save()}>Save outreach details</Button></>}
    {!s.blocked && <Button color="warning" disabled={busy} onClick={()=>{if(window.confirm('Record an opt-out and suppress future outreach?'))void save(true);}}>Record opt-out</Button>}
    {s.stage==='Won' && <a href={'/clients?prospectId='+id}>Open client engagement</a>}
    {s.history.map((h:Row)=><Typography key={h.id} variant="body2">{h.recorded_at} · {h.detail}</Typography>)}</>}</Panel>;
}

export function Clients(){
  const [version,refresh]=useState(0),[selected,select]=useState(query.get('prospectId')||new URLSearchParams(window.location.search).get('prospectId')||'');
  const clients=useRows('/clients',version),prospects=useRows('/prospects');
  const c=clients.rows.find(c=>String(c.prospect_id)===selected);
  const won=prospects.rows.filter(p=>p.outreach_status==='Won' && !clients.rows.some(c=>c.prospect_id===p.id));
  return <Stack spacing={2}>{problem(clients.error||prospects.error)}
    <Panel title="Engagements"><Choice label="Client or won prospect" value={selected} options={[...clients.rows.map(c=>[c.prospect_id,c.business_name+' · '+c.status] as [number,string]),...won.map(p=>[p.id,p.business_name+' · Awaiting conversion'] as [number,string])]} onChange={select}/>
    {clients.rows.length>0 && <Table size="small"><TableHead><TableRow>{['Business','Status','Monthly fee','Next report'].map(h=><TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
      <TableBody>{clients.rows.map(c=><TableRow key={c.id}><TableCell><Button onClick={()=>select(String(c.prospect_id))}>{c.business_name}</Button></TableCell><TableCell>{c.status}</TableCell><TableCell>{c.monthly_fee??'—'}</TableCell><TableCell>{c.next_reporting_date||'—'}</TableCell></TableRow>)}</TableBody></Table>}</Panel>
    {selected && (c || won.some(p=>String(p.id)===selected)) && <ClientForm key={selected+'-'+(c?.id||0)} pid={selected} client={c} saved={()=>refresh(n=>n+1)}/>}
  </Stack>;
}
function ClientForm({pid,client,saved}:{pid:string;client?:Row;saved:()=>void}){
  const [b,set]=useState<Row>(client||{services:'',implementation_fee:null,monthly_fee:null,start_date:today(),status:'Active',baseline_report_id:null,next_reporting_date:null,notes:''});
  const {run,busy,error}=useAction(),reports=useRows('/reports?prospectId='+pid);
  const change=(k:string,v:unknown)=>set(p=>({...p,[k]:v}));
  return <><Panel title={client?'Engagement details':'Convert won prospect'}>{error}{problem(reports.error)}
    {client && <Typography>{client.business_name} · {client.website} · {client.location}</Typography>}
    <Field label="Agreed services" value={b.services} onChange={v=>change('services',v)}/>
    <Stack direction="row" spacing={1}>{(['implementation_fee','monthly_fee'] as const).map((k,i)=><Field key={k} type="number" label={i?'Monthly fee ($)':'Implementation fee ($)'} value={b[k]} onChange={v=>change(k,dollars(v))}/>)}</Stack>
    <Stack direction="row" spacing={1}>{(['start_date','next_reporting_date','next_monitoring_date'] as const).map((k,i)=><Field key={k} type="date" label={['Start date','Next report','Next monitoring'][i]} value={b[k]} onChange={v=>change(k,v||null)}/>)}</Stack>
    <Choice label="Engagement status" value={b.status} options={['Active','Paused','Ended'].map(s=>[s,s])} onChange={v=>change('status',v)}/>
    <Choice label="Baseline assessment" value={b.baseline_report_id} options={reports.rows.filter(r=>r.status==='Approved').map(r=>[r.id,'#'+r.id+' · '+r.created_at])} onChange={v=>change('baseline_report_id',v?Number(v):null)}/>
    <Choice label="Current assessment" value={b.current_report_id} options={reports.rows.filter(r=>r.status==='Approved').map(r=>[r.id,'#'+r.id+' / '+r.created_at])} onChange={v=>change('current_report_id',v?Number(v):null)}/>
    <Choice label="Payment status" value={b.payment_status||'Not recorded'} options={['Not recorded','Pending','Paid','Overdue'].map(s=>[s,s])} onChange={v=>change('payment_status',v)}/>
    <Field label="External payment link" value={b.external_payment_url} onChange={v=>change('external_payment_url',v)}/>
    <Field multi label="Private engagement notes" value={b.notes} onChange={v=>change('notes',v)}/>
    <Button disabled={busy || !b.services} variant="contained" onClick={()=>run(async()=>{await api(client?'/clients/'+client.id:'/clients',client?'PUT':'POST',{...b,prospectId:Number(pid)});saved();})}>{client?'Save engagement':'Convert to client'}</Button>
    <a href={'/reports?prospectId='+pid}>Prepare client report</a></Panel>
    {client && <ClientActivity key={client.id+'-'+client.baseline_report_id} client={client} reports={reports.rows}/>}</>;
}
function ClientActivity({client,reports}:{client:Row;reports:Row[]}){
  const [kind,setKind]=useState('Task'),[detail,setDetail]=useState(''),[date,setDate]=useState(today),[amount,setAmount]=useState(''),[link,setLink]=useState('');
  const [version,refresh]=useState(0),[comparison,setComparison]=useState<Row>(),[rid,setRid]=useState('');
  const path='/clients/'+client.id,activity=useRows(path+'/activity',version),{run,busy,error}=useAction();
  return <Panel title="Client work and payments">{error}{problem(activity.error)}
    <Choice label="Activity type" value={kind} options={['Task','Deliverable','Payment'].map(s=>[s,s])} onChange={setKind}/>
    <Field label={kind==='Deliverable'?'Completed work (included in assessments)':'Description'} value={detail} onChange={setDetail}/>
    <Field label="Activity date" type="date" value={date} onChange={setDate}/>
    {kind==='Payment' && <><Field label="Amount received ($)" type="number" value={amount} onChange={setAmount}/><Field label="External payment link" value={link} onChange={setLink}/></>}
    <Button disabled={busy || !detail || !date || !kind} onClick={()=>run(async()=>{await api(path+'/activity','POST',{kind,detail,date,amount:dollars(amount),payment_url:link});setDetail('');setLink('');setAmount('');refresh(n=>n+1);})}>Record activity</Button>
    {activity.rows.map(a=><Box key={a.id}>{a.date} · {a.kind} · {a.detail} {a.amount!=null && ' · $'+a.amount} {a.payment_url && <a href={a.payment_url} rel="noreferrer" target="_blank">Payment link</a>}
      {a.completed_at && ' · Completed '+a.completed_at}{a.kind==='Task' && !a.completed_at && <Button disabled={busy} onClick={()=>run(async()=>{await api(path+'/activity/'+a.id+'/complete','POST');refresh(n=>n+1);})}>Mark complete</Button>}</Box>)}
    {client.baseline_report_id && <><Choice label={'Compare to baseline #'+client.baseline_report_id} value={rid}
      options={reports.filter(r=>r.id>client.baseline_report_id && r.status==='Approved').map(r=>[r.id,'#'+r.id+' · '+r.created_at])}
      onChange={s=>{setRid(s);setComparison(undefined);}}/>
      <Button disabled={busy || !rid} onClick={()=>run(async()=>setComparison(await api(path+'/comparison?reportId='+rid)))}>Compare assessments</Button></>}
    {comparison && <><Typography>Technical readiness · {comparison.baselineTechnical??'Unavailable'} ({comparison.baselinePages} pages) → {comparison.currentTechnical??'Unavailable'} ({comparison.currentPages} pages)</Typography>
      {comparison.comparisons.length===0?'No fresh observations with matching queries and provider configurations.':comparison.comparisons.map((c:Row,i:number)=><Typography key={i}>{c.provider} / {c.model} · {c.prompt} · {['mentions','recommendations','citations'].map(k=>k+' '+c.before[k]+'/'+(k==='recommendations'?c.before.recommendationDenominator:c.before.total)+' → '+c.after[k]+'/'+(k==='recommendations'?c.after.recommendationDenominator:c.after.total)).join(' · ')}. {c.interpretation}</Typography>)}</>}
  </Panel>;
}
