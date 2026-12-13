import {useEffect,useState,type ReactNode} from 'react';
import {Alert,Button,Checkbox,FormControlLabel,MenuItem,Paper,Stack,TextField,Typography} from '@mui/material';

type Row=Record<string,any>;
type Prompt={query:string;service:string;location:string;intent:string};
const blank:Prompt={query:'',service:'',location:'',intent:''};
const consumers=['ChatGPT','Gemini','Perplexity','Google AI Mode','Copilot','Claude','Grok'];
async function api(path:string,body?:unknown,method=body===undefined?'GET':'POST') {
  const response=await fetch('/api/intelligence'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await response.json();
  if(!response.ok) throw new Error(data.error?.message || data.error || 'Request failed');
  return data;
}
function section(title:string,content:ReactNode,open=false) {
  return <Paper variant="outlined" sx={{p:2}}><details open={open||undefined}><summary style={{cursor:'pointer',fontWeight:600}}>{title}</summary><Stack gap={1.5} mt={2}>{content}</Stack></details></Paper>;
}
function field(label:string,value:string|number,change:(s:string)=>void,multiline=false) {
  return <TextField key={label} size="small" label={label} value={value} onChange={e=>change(e.target.value)} multiline={multiline} minRows={multiline?2:undefined}/>;
}
function select(label:string,value:string|number,items:[string|number,string][],change:(s:string)=>void) {
  return <TextField select size="small" label={label} value={value} onChange={e=>change(e.target.value)}>{items.map(([v,title])=><MenuItem key={v} value={v}>{title}</MenuItem>)}</TextField>;
}
function dollars(v:number|null) { return v==null?'Unavailable':'$'+Number(v).toFixed(4); }
function Snapshot({rows}:{rows:Row[]}) {
  return <div style={{overflowX:'auto'}}><table cellPadding={6}><thead><tr>{['Sample','Mentioned','Recommended','Cited','Prism index'].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r,i)=><tr key={i}><td>{r.label}</td>{['mentions','recommendations','citations'].map(k=><td key={k}>{r[k]} / {r.count}</td>)}<td>{r.score??'Unavailable'} {r.preliminary?'· preliminary':''}</td></tr>)}</tbody></table></div>;
}
function Workspace({marketId}:{marketId:number}) {
  const root='/markets/'+marketId;
  const [data,setData]=useState<Row>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [draft,setDraft]=useState<Prompt>(blank),[editing,edit]=useState(0),[version,setVersion]=useState(0);
  const [provider,providerSet]=useState('openai'),[estimate,setEstimate]=useState<Row>(),[msg,setMsg]=useState('');
  const [consumer,setConsumer]=useState('ChatGPT'),[model,setModel]=useState(''),[manual,setManual]=useState(''),[urls,setUrls]=useState(''),[confirmed,confirm]=useState(false),[at,setAt]=useState('');
  const [prospect,setProspect]=useState(0),[metrics,setMetrics]=useState<Row>();
  const [correction,setCorrection]=useState<Row>();
  const [limits,setLimits]=useState<Row>({}),[configs,setConfigs]=useState<Row[]>([]);
  async function load() {
    const next=await api(root);
    setData(next);setLimits(next.settings.limits);setConfigs(next.settings.providers);
    setVersion(v=>v && next.prompts.some((p:Row)=>p.id===v)?v:next.prompts[0]?.id??0);
  }
  useEffect(()=>{load().catch(e=>setError(e.message));},[marketId]);
  useEffect(()=>{
    let active=true; setMetrics(undefined);setCorrection(undefined);
    if(prospect) api('/prospects/'+prospect).then(v=>{if(active)setMetrics(v);}).catch(e=>{if(active)setError(e.message);});
    return ()=>{active=false;};
  },[prospect,data]);
  async function act(fn:()=>Promise<void>) {
    setError('');setMsg('');setBusy(true);
    try {await fn();} catch(e) {setError(e instanceof Error?e.message:'Action failed');} finally {setBusy(false);}
  }
  if(!data) return error?<Alert severity="error">{error} <Button onClick={()=>void act(load)}>Retry</Button></Alert>:<Typography>Loading market intelligence…</Typography>;
  const conf=configs.find(c=>c.provider===provider)!;
  function changeConfig(k:string,v:unknown) {setConfigs(configs.map(c=>c.provider===provider?{...c,[k]:v}:c));setEstimate(undefined);}
  const selected=data.prompts.find((v:Row)=>v.id===version);
  const template=(v:Prompt,id=0)=>{setDraft({query:v.query,service:v.service,location:v.location,intent:v.intent});edit(id);};
  const action=(label:string,fn:()=>Promise<void>,disabled=false)=><Button disabled={busy||disabled} variant="outlined" onClick={()=>void act(fn)}>{label}</Button>;
  return <Stack gap={2} mt={2} aria-label="Market intelligence">
    <Typography variant="h6">Shared market intelligence</Typography>
    {error&&<Alert severity="error">{error}</Alert>}{msg&&<Alert severity="info">{msg}</Alert>}
    {section('Commercial prompts',<>
      <Typography variant="body2">Select a template or write a non-branded query. Service and location must match the prospect’s confirmed fields.</Typography>
      <Stack direction="row" gap={1} flexWrap="wrap">{data.templates.map((t:Prompt)=><Button key={t.service} onClick={()=>template(t)}>Use {t.service} template</Button>)}
      {data.legacyPrompts.map((query:string,i:number)=><Button key={i} onClick={()=>template({...data.templates[0],query})}>Review {query}</Button>)}</Stack>
      {Object.entries({query:'Commercial query',service:'Service category',location:'Location',intent:'Customer intent'}).map(([k,label])=>field(label,draft[k as keyof Prompt],s=>setDraft({...draft,[k]:s}),k==='query'))}
      <Stack direction="row" gap={1}>{action(editing?'Save revised prompt':'Save prompt',async()=>{
        const saved=await api(root+'/prompts',{...draft,versionId:editing||undefined});edit(0);setDraft(blank);setEstimate(undefined);await load();setVersion(saved.id);
      },Object.values(draft).some(v=>!v.trim()))}{editing>0&&<Button onClick={()=>{edit(0);setDraft(blank);}}>Cancel revision</Button>}</Stack>
    </>,!data.prompts.length)}
    {data.prompts.length>0&&<>
      {select('Reviewed prompt',version,data.prompts.map((v:Row)=>[v.id,v.query]),s=>{setVersion(Number(s));setEstimate(undefined);})}
      {selected&&<Stack direction="row" alignItems="center" gap={1}><Typography variant="body2">{[selected.service,selected.location,selected.intent].join(' · ')}</Typography><Button onClick={()=>template(selected as Prompt,version)}>Edit version</Button></Stack>}
    </>}
    {select('API provider',provider,configs.map(c=>[c.provider,c.provider]),s=>{providerSet(s);setEstimate(undefined);})}
    {section('Provider and spending settings',<>
      <Typography variant="body2">Daily budgets reset at midnight UTC. Reservations include search calls, retrieved text and output tokens. Provider invoices determine final charges.</Typography>
      {field('Global daily cap (USD)',limits.daily,s=>setLimits({...limits,daily:s}))}
      {field('Per-run cap (USD)',limits.per_run,s=>setLimits({...limits,per_run:s}))}
      {action('Save spending caps',async()=>{await api('/settings',{daily:Number(limits.daily),per_run:Number(limits.per_run)},'PUT');setEstimate(undefined);await load();})}
      <Typography variant="subtitle2">{provider} · {conf.configured?'Backend key available':'Set '+conf.credential+' on the backend'}</Typography>
      {field('Exact API model',conf.model,s=>changeConfig('model',s))}
      {Object.entries({budget:'Provider daily cap (USD)',tokens:'Maximum output tokens',input_rate:'Input USD per million tokens',output_rate:'Output USD per million tokens',search_rate:'Estimated USD per search'}).map(([k,label])=>field(label,conf[k],s=>changeConfig(k,s)))}
      <FormControlLabel label="Enable paid search for this provider" control={<Checkbox checked={conf.enabled} onChange={e=>changeConfig('enabled',e.target.checked)}/>}/>
      {action('Save provider settings',async()=>{const body={...conf};for(const k of ['budget','tokens','input_rate','output_rate','search_rate'])body[k]=Number(body[k]);await api('/settings/'+provider,body,'PUT');setEstimate(undefined);await load();})}
      <Typography variant="subtitle2">Today’s provider usage</Typography>
      {data.settings.usage.length===0?'No API requests today.':data.settings.usage.map((u:Row)=><Typography key={u.provider} variant="body2">{u.provider} · {u.requests} requests · committed {dollars(u.committed)} · estimated {dollars(u.estimated)} · provider reported {dollars(u.reported)}</Typography>)}
    </>)}
    {section('Run a shared API measurement',<>
      <Typography variant="body2">One request per prompt, provider and configuration per UTC day. All matching businesses share the response. API measurements describe the selected API configuration.</Typography>
      {action('Estimate this run',async()=>setEstimate(await api(root+'/estimate',{provider,versionId:version})),!version||!data.settings.providers.find((p:Row)=>p.provider===provider)?.enabled)}
      {estimate&&<>{estimate.cached?'Existing run #'+estimate.cached:'Estimated reservation '+dollars(estimate.estimate)}{!estimate.allowed?' · exceeds remaining budget':''}
      {action(estimate.cached?'Inspect saved run':'Approve paid request',async()=>{const r=await api(root+'/runs',{provider,versionId:version,approved:true,token:estimate.token});setEstimate(undefined);await load();setMsg('Run #'+r.id+' · '+(r.status??'cached'));},!estimate.allowed)}</>}
    </>)}
    {section('Record consumer-interface observation',<>
      {select('Consumer product',consumer,consumers.map(v=>[v,v]),setConsumer)}
      {field('Displayed model (optional)',model,setModel)}
      <TextField type="datetime-local" size="small" label="Observation time (local)" InputLabelProps={{shrink:true}} value={at} onChange={e=>setAt(e.target.value)}/>
      {field('Verbatim answer',manual,setManual,true)}{field('Cited URLs, one per line',urls,setUrls,true)}
      <FormControlLabel label="I observed a completed web search for the selected prompt" control={<Checkbox checked={confirmed} onChange={e=>confirm(e.target.checked)}/>}/>
      {action('Save observation',async()=>{await api(root+'/manual',{provider:consumer,versionId:version,model:model||undefined,observedAt:new Date(at).toISOString(),answer:manual,confirmed,citations:urls.split(/\r?\n/).map(v=>v.trim()).filter(Boolean)});setManual('');setUrls('');confirm(false);await load();},!version||!at||!manual.trim())}
    </>)}
    {section('Response evidence ('+data.responses.length+')',data.responses.map((r:Row)=><details key={r.id}><summary>#{r.id} · {r.channel} / {r.provider} · {r.status} · {r.requested_at}</summary>
      <p>{r.query} · {r.model}</p><p style={{whiteSpace:'pre-wrap'}}>{r.error||r.answer||r.status}</p>
      {r.citations.map((u:string)=><div key={u}><a href={u} target="_blank" rel="noreferrer">{u}</a></div>)}</details>))}
    {section('Prospect visibility',<>
      {select('Market prospect',prospect,[[0,'Select a business'],...data.prospects.map((p:Row)=>[p.id,p.business_name] as [number,string])],s=>setProspect(Number(s)))}
      {metrics&&<><Typography variant="body2">Prism assessment index · recommendation 50%, mention 30%, citation 20%. Samples below ten responses are preliminary.</Typography>
      <Snapshot rows={[{...metrics,label:'All eligible responses'},...metrics.byProvider,...metrics.byQuery,...metrics.competitors.map((c:Row)=>({...c,label:'Peer · '+c.name}))]}/>
      {metrics.thirdPartySources.map((s:Row)=><Typography key={s.host} variant="body2">{s.host} cited in {s.count} / {metrics.count} responses</Typography>)}
      {metrics.observations.map((o:Row)=><div key={o.id}>#{o.id} · {o.excerpt||'No verified mention'} <Button size="small" onClick={()=>setCorrection({...o})}>Review classification</Button></div>)}
      {correction&&<><p style={{whiteSpace:'pre-wrap'}}>{data.responses.find((r:Row)=>r.id===correction.id)?.answer}</p>
        {field('Exact supporting excerpt',correction.excerpt,s=>setCorrection({...correction,excerpt:s}),true)}
        {['mentioned','recommended'].map(k=><FormControlLabel key={k} label={k} control={<Checkbox checked={!!correction[k]} onChange={e=>setCorrection({...correction,[k]:e.target.checked})}/>}/>)}
        {action('Save classification',async()=>{setMetrics(await api('/responses/'+correction.id+'/classification',{prospectId:prospect,mentioned:!!correction.mentioned,recommended:!!correction.recommended,excerpt:correction.excerpt},'PUT'));setCorrection(undefined);})}</>}
      </>}
    </>)}
  </Stack>;
}
export default function Intelligence({marketId}:{marketId:number}) {
  return <Workspace key={marketId} marketId={marketId}/>;
}
