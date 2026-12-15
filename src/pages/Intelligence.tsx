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
    <tbody>{rows.map((r,i)=><tr key={i}><td>{r.label}</td>{['mentions','recommendations','citations'].map(k=><td key={k}>{r[k]} / {k==='recommendations'?r.recommendationDenominator??r.count:r.count}</td>)}<td>{r.score??'Unavailable'} {r.preliminary?'· preliminary':''}</td></tr>)}</tbody></table></div>;
}
function Workspace({marketId}:{marketId:number}) {
  const root='/markets/'+marketId;
  const [data,setData]=useState<Row>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [draft,setDraft]=useState<Prompt>(blank),[editing,edit]=useState(0),[version,setVersion]=useState(0);
  const [provider,providerSet]=useState('openai'),[estimate,setEstimate]=useState<Row>(),[msg,setMsg]=useState('');
  const [consumer,setConsumer]=useState('ChatGPT'),[model,setModel]=useState(''),[manual,setManual]=useState(''),[urls,setUrls]=useState(''),[confirmed,confirm]=useState(false),[at,setAt]=useState('');
  const [prospect,setProspect]=useState(0),[metrics,setMetrics]=useState<Row>();
  const [correction,setCorrection]=useState<Row>();
  const [campaignId,setCampaign]=useState(-1),[campaignName,setCampaignName]=useState(''),[batch,setBatch]=useState<Row>(),[runProviders,setRunProviders]=useState<string[]>([]),[runPrompts,setRunPrompts]=useState<number[]>([]);
  const [compareTo,setCompareTo]=useState(0),[comparison,setComparison]=useState<Row>();
  const [bulk,setBulk]=useState<Row[]>([]),[retryOf,setRetry]=useState<number>();
  const [limits,setLimits]=useState<Row>({}),[configs,setConfigs]=useState<Row[]>([]);
  async function load(preferredCampaign?:number) {
    const next=await api(root);
    setCampaign(c=>preferredCampaign??(c<0?next.campaigns[0]?.id||0:c));setData(next);setLimits(next.settings.limits);setConfigs(next.settings.providers);
    const cid=preferredCampaign??(campaignId<0?next.campaigns[0]?.id||0:campaignId);const available=cid?next.campaigns.find((c:Row)=>c.id===cid)?.prompts??[]:next.prompts;
    setVersion(v=>v&&available.some((p:Row)=>p.id===v)?v:available[0]?.id??0);
  }
  useEffect(()=>{load().catch(e=>setError(e.message));},[marketId]);
  useEffect(()=>{
    let active=true; setMetrics(undefined);setCorrection(undefined);
    if(prospect) api('/prospects/'+prospect+'?campaignId='+campaignId).then(v=>{if(active)setMetrics(v);}).catch(e=>{if(active)setError(e.message);});
    return ()=>{active=false;};
  },[prospect,data,campaignId]);
  async function act(fn:()=>Promise<void>) {
    setError('');setMsg('');setBusy(true);
    try {await fn();} catch(e) {setError(e instanceof Error?e.message:'Action failed');} finally {setBusy(false);}
  }
  if(!data) return error?<Alert severity="error">{error} <Button onClick={()=>void act(load)}>Retry</Button></Alert>:<Typography>Loading market intelligence…</Typography>;
  const conf=configs.find(c=>c.provider===provider)!;
  function changeConfig(k:string,v:unknown) {setConfigs(configs.map(c=>c.provider===provider?{...c,...(['model','input_rate','output_rate','search_rate'].includes(k)?{pricing_confirmed:false}:{}),[k]:v}:c));setEstimate(undefined);}
  const campaignPrompts=campaignId?data.campaigns.find((c:Row)=>c.id===campaignId)?.prompts??[]:data.prompts;
  const selection={provider,versionId:version,campaignId:campaignId||undefined,retryOf};
  const selected=campaignPrompts.find((v:Row)=>v.id===version);
  const template=(v:Prompt,id=0)=>{setDraft({query:v.query,service:v.service,location:v.location,intent:v.intent});edit(id);};
  const action=(label:string,fn:()=>Promise<void>,disabled=false)=><Button disabled={busy||disabled} variant="outlined" onClick={()=>void act(fn)}>{label}</Button>;
  return <Stack gap={2} mt={2} aria-label="Market intelligence">
    <Typography variant="h6">Shared market intelligence</Typography>
    {error&&<Alert severity="error">{error}</Alert>}{msg&&<Alert severity="info">{msg}</Alert>}
    {section('Assessment periods',<>
      <Typography>Assessment periods preserve reviewed search questions. Confirm service and location for each business. Once campaigns exist, legacy observations are read-only.</Typography>
      {select('Campaign',campaignId,[[0,'Legacy observations'],...data.campaigns.map((c:Row)=>[c.id,c.name] as [number,string])],s=>{const c=data.campaigns.find((c:Row)=>c.id===Number(s));setComparison(undefined);setCampaign(Number(s));setVersion(c?.prompts[0]?.id??data.prompts[0]?.id??0);setEstimate(undefined);setBatch(undefined);setRetry(undefined);})}
      {field('New assessment period name',campaignName,setCampaignName)}
      {action('Create assessment period from reviewed questions',async()=>{const c=await api(root+'/campaigns',{name:campaignName,versionIds:data.prompts.map((p:Row)=>p.id)});setCampaign(c.id);setCampaignName('');await load(c.id);},!campaignName.trim()||!data.prompts.length)}
    </>,true)}
    {section('Customer search questions',<>
      <Typography variant="body2">Select a template or write a non-branded query. Service and location must match the prospect’s confirmed fields.</Typography>
      <Stack direction="row" gap={1} flexWrap="wrap">{data.templates.map((t:Prompt)=><Button key={t.service} onClick={()=>template(t)}>Use {t.service} template</Button>)}
      {data.legacyPrompts.map((query:string,i:number)=><Button key={i} onClick={()=>template({...data.templates[0],query})}>Review {query}</Button>)}</Stack>
      {Object.entries({query:'Commercial query',service:'Service category',location:'Location',intent:'Customer intent'}).map(([k,label])=>field(label,draft[k as keyof Prompt],s=>setDraft({...draft,[k]:s}),k==='query'))}
      <Stack direction="row" gap={1}>{action(editing?'Save revised prompt':'Save prompt',async()=>{
        const saved=await api(root+'/prompts',{...draft,versionId:editing||undefined});edit(0);setDraft(blank);setEstimate(undefined);await load();if(!campaignId)setVersion(saved.id);else setMsg('Prompt saved for a future campaign. This campaign retains its original version.');
      },Object.values(draft).some(v=>!v.trim()))}{editing>0&&<Button onClick={()=>{edit(0);setDraft(blank);}}>Cancel revision</Button>}</Stack>
    </>,!data.prompts.length)}
    {data.prompts.length>0&&<>
      {select('Search question',version,campaignPrompts.map((v:Row)=>[v.id,v.query]),s=>{setVersion(Number(s));setEstimate(undefined);setRetry(undefined);})}
      {selected&&<Stack direction="row" alignItems="center" gap={1}><Typography variant="body2">{[selected.service,selected.location,selected.intent].join(' · ')}</Typography><Button onClick={()=>template(selected as Prompt,data.prompts.find((p:Row)=>p.prompt_id===selected.prompt_id)?.id??version)}>Edit version</Button></Stack>}
    </>}
    {select('API provider',provider,configs.map(c=>[c.provider,c.provider]),s=>{providerSet(s);setEstimate(undefined);setRetry(undefined);})}
    {section('Provider and spending settings',<>
      <Typography variant="body2">Daily budgets reset at midnight UTC. Reservations include search calls, retrieved text and output tokens. Provider invoices determine final charges.</Typography>
      {field('Global daily cap (USD)',limits.daily,s=>setLimits({...limits,daily:s}))}
      {field('Per-run cap (USD)',limits.per_run,s=>setLimits({...limits,per_run:s}))}
      {action('Save spending caps',async()=>{await api('/settings',{daily:Number(limits.daily),per_run:Number(limits.per_run)},'PUT');setEstimate(undefined);await load();})}
      <Typography variant="subtitle2">{provider} · {conf.configured?'Backend key available':'Set '+conf.credential+' on the backend'}</Typography>
      <FormControlLabel label="I confirmed these model and search prices" control={<Checkbox checked={!!conf.pricing_confirmed} onChange={e=>changeConfig('pricing_confirmed',e.target.checked)}/>}/>
      {field('Exact API model',conf.model,s=>changeConfig('model',s))}
      {Object.entries({budget:'Provider daily cap (USD)',tokens:'Maximum output tokens',input_rate:'Input USD per million tokens',output_rate:'Output USD per million tokens',search_rate:'Estimated USD per search'}).map(([k,label])=>field(label,conf[k],s=>changeConfig(k,s)))}
      <FormControlLabel label="Enable paid search for this provider" control={<Checkbox checked={conf.enabled} onChange={e=>changeConfig('enabled',e.target.checked)}/>}/>
      {action('Save provider settings',async()=>{const body:Row={...conf,pricing_confirmed:!!conf.pricing_confirmed};for(const k of ['budget','tokens','input_rate','output_rate','search_rate'])body[k]=Number(body[k]);await api('/settings/'+provider,body,'PUT');setEstimate(undefined);await load();})}
      <Typography variant="subtitle2">Today’s provider usage</Typography>
      {data.settings.usage.length===0?'No API requests today.':data.settings.usage.map((u:Row)=><Typography key={u.provider} variant="body2">{u.provider} · {u.requests} requests · committed {dollars(u.committed)} · estimated {dollars(u.estimated)} · provider reported {dollars(u.reported)}</Typography>)}
    </>)}
    {section('Run a shared API measurement',<>
      <Typography variant="body2">One request per prompt, provider and configuration per UTC day. All matching businesses share the response. API measurements describe the selected API configuration.</Typography>
      {action('Estimate this run',async()=>setEstimate(await api(root+'/estimate',selection)),!version||!data.settings.providers.find((p:Row)=>p.provider===provider)?.enabled)}
      {estimate&&<>{estimate.cached?'Existing run #'+estimate.cached:'Estimated reservation '+dollars(estimate.estimate)}{!estimate.allowed?' · exceeds remaining budget':''}
      {action(estimate.cached?'Inspect saved run':'Approve paid request',async()=>{const r=await api(root+'/runs',{...selection,approved:true,token:estimate.token});setEstimate(undefined);await load();setMsg('Run #'+r.id+' · '+(r.status??'cached'));},!estimate.allowed)}</>}
    </>)}
    {campaignId>0&&section('Execute selected campaign measurements',<>
      {campaignPrompts.map((p:Row)=><FormControlLabel key={p.id} label={p.query} control={<Checkbox checked={runPrompts.includes(p.id)} onChange={e=>{setRunPrompts(e.target.checked?[...runPrompts,p.id]:runPrompts.filter(id=>id!==p.id));setBatch(undefined);}}/>}/>)}
      {configs.filter(c=>c.enabled).map(c=><FormControlLabel key={c.provider} label={c.provider} control={<Checkbox checked={runProviders.includes(c.provider)} onChange={e=>{setRunProviders(e.target.checked?[...runProviders,c.provider]:runProviders.filter(p=>p!==c.provider));setBatch(undefined);}}/>}/>)}
      {action('Estimate selected campaign',async()=>setBatch(await api(root+'/campaign-estimate',{campaignId,versionIds:runPrompts,providers:runProviders})),!runPrompts.length||!runProviders.length)}
      {batch&&<><Typography>{batch.quotes.length} measurements / reservation {dollars(batch.estimate)} / {batch.allowed?'Within budgets':'Exceeds budgets'}</Typography>
      {action('Approve selected paid campaign',async()=>{const r=await api(root+'/campaign-run',{campaignId,versionIds:runPrompts,providers:runProviders,approved:true,token:batch.token});setBatch(undefined);await load();setMsg(r.results.length+' measurements processed. Inspect statuses below.');},!batch.allowed)}</>}
    </>)}
    {section('Record manual search result',<>
      {select('Consumer product',consumer,consumers.map(v=>[v,v]),setConsumer)}
      {field('Displayed model (optional)',model,setModel)}
      <TextField type="datetime-local" size="small" label="Observation time (local)" InputLabelProps={{shrink:true}} value={at} onChange={e=>setAt(e.target.value)}/>
      {field('Verbatim answer',manual,setManual,true)}{field('Cited URLs, one per line',urls,setUrls,true)}
      <FormControlLabel label="I observed a completed web search for the selected prompt" control={<Checkbox checked={confirmed} onChange={e=>confirm(e.target.checked)}/>}/>
      {action('Add to entry batch',async()=>{setBulk([...bulk,{provider:consumer,versionId:version,campaignId:campaignId||undefined,model:model||undefined,observedAt:new Date(at).toISOString(),answer:manual,confirmed,citations:urls.split(/\r?\n/).map(v=>v.trim()).filter(Boolean)}]);setManual('');setUrls('');confirm(false);},!version||!at||!manual.trim())}
      {bulk.map((b,i)=><div key={i}>{b.provider} / prompt #{b.versionId} / {b.answer.slice(0,120)} <Button onClick={()=>setBulk(bulk.filter((_,j)=>i!==j))}>Remove</Button></div>)}
      {action('Save '+bulk.length+' observations',async()=>{await api(root+'/manual/bulk',{entries:bulk});setBulk([]);await load();setMsg('Consumer observations saved.');},!bulk.length)}
    </>)}
    {section('Response evidence ('+data.responses.length+')',data.responses.filter((r:Row)=>(r.campaign_id??0)===campaignId).map((r:Row)=><details key={r.id}><summary>#{r.id} · {r.channel} / {r.provider} · {r.status} · {r.requested_at}</summary>
      <p>{r.query} · {r.model}</p><p style={{whiteSpace:'pre-wrap'}}>{r.error||r.answer||r.status}</p>
      {r.citations.map((u:string)=><div key={u}><a href={u} target="_blank" rel="noreferrer">{u}</a></div>)}{r.channel==='API'&&['failed','interrupted','incomplete'].includes(r.status)&&<Button onClick={()=>{providerSet(r.provider);setVersion(r.version_id);setRetry(r.id);setEstimate(undefined);setMsg('Retry selected. Open shared API measurement and review the estimate. Previous charges remain reserved.');}}>Prepare approved retry</Button>}</details>))}
    {section('Prospect visibility',<>
      {select('Market prospect',prospect,[[0,'Select a business'],...data.prospects.map((p:Row)=>[p.id,p.business_name] as [number,string])],s=>setProspect(Number(s)))}
      {campaignId>0&&prospect>0&&<>
        {select('Compare to earlier campaign',compareTo,[[0,'Select campaign'],...data.campaigns.filter((c:Row)=>c.id!==campaignId).map((c:Row)=>[c.id,c.name] as [number,string])],s=>{setCompareTo(Number(s));setComparison(undefined);})}
        {action('Compare matching observations',async()=>setComparison(await api('/prospects/'+prospect+'/comparison?before='+compareTo+'&after='+campaignId)),!compareTo)}
        {comparison&&<><Typography>{comparison.limitation}</Typography>{!comparison.comparisons.length&&<Typography>No comparable fresh observations.</Typography>}{comparison.comparisons.map((c:Row,i:number)=><Typography key={i}>{c.provider} / {c.query} / recommendations {c.before.recommendations}/{c.before.recommendationDenominator??c.before.count} to {c.after.recommendations}/{c.after.recommendationDenominator??c.after.count}; mentions {c.before.mentions}/{c.before.count} to {c.after.mentions}/{c.after.count}; citations {c.before.citations}/{c.before.count} to {c.after.citations}/{c.after.count}</Typography>)}</>}
      </>}
      {metrics&&<><Typography variant="body2">Prism assessment index · recommendation 50%, mention 30%, citation 20%. Samples below ten responses are preliminary.</Typography>
      <Typography>{metrics.reviewCount} ambiguous classifications require review. Consumer and API measurements are shown separately.</Typography><Snapshot rows={metrics.byChannel}/>
      <Snapshot rows={[{...metrics,label:'All eligible responses'},...metrics.byProvider,...metrics.byQuery,...metrics.competitors.map((c:Row)=>({...c,label:'Peer · '+c.name}))]}/>
      {metrics.thirdPartySources.map((s:Row)=><Typography key={s.host} variant="body2">{s.host} cited in {s.count} / {metrics.count} responses</Typography>)}
      {metrics.observations.map((o:Row)=><div key={o.id}>#{o.id} {o.reviewRequired?'Analyst review required':''} · {o.excerpt||'No verified mention'} <Button size="small" onClick={()=>setCorrection({...o})}>Review classification</Button></div>)}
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
