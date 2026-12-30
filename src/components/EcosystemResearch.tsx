import {useEffect,useRef,useState} from 'react';
import {Alert,Button,Checkbox,FormControlLabel,MenuItem,Paper,Stack,TextField,Typography} from '@mui/material';
import {request} from '../api';

type Row=Record<string,any>;
const money=(v:number)=>'$'+Number(v??0).toFixed(4);

export function EcosystemResearch({operation:op,businessId,onRefresh}:{operation:Row;businessId?:number;onRefresh:()=>Promise<void>}){
 const [selected,setSelected]=useState<number[]>([]),[provider,setProvider]=useState(op.ecosystemAuthorization?.provider??'openai'),[quote,setQuote]=useState<Row>(),[data,setData]=useState<Row>(),[error,setError]=useState(''),[busy,setBusy]=useState(false),[replacements,setReplacements]=useState<number[]>(op.ecosystemAuthorization?.replaceRunIds??[]);
 const [budget,setBudget]=useState(String(op.maxBudget));
 useEffect(()=>setBudget(String(op.maxBudget)),[op.maxBudget]);
 const running=op.completion?.state==='running'||op.ecosystemPending;
 const eligible=op.results.filter((r:Row)=>r.confirmed&&r.analysis&&(!businessId||r.id===businessId));
 const selectionEdited=useRef(false);
 const eligibleKey=eligible.map((r:Row)=>r.id).sort((a:number,b:number)=>a-b).join(',');
 useEffect(()=>{setSelected(current=>selectionEdited.current?current.filter(id=>eligible.some((r:Row)=>r.id===id)):businessId?eligible.map((r:Row)=>r.id):op.ecosystemAuthorization?op.ecosystemAuthorization.businessIds.filter((id:number)=>eligible.some((r:Row)=>r.id===id)):op.expandedEcosystem?eligible.map((r:Row)=>r.id):[]);setQuote(undefined);},[op.id,businessId,eligibleKey]);
 useEffect(()=>{
  const controller=new AbortController();
  void request<Row>('/research/'+op.id+'/ecosystem-results',undefined,'GET',{signal:controller.signal}).then(v=>{if(!controller.signal.aborted){setData(v);setError('');}}).catch(e=>{if(!controller.signal.aborted)setError(e.message);});
  return()=>controller.abort();
 },[op.id,op.phase,op.committed,op.events?.length]);
 const act=async(work:()=>Promise<void>)=>{setBusy(true);setError('');try{await work();}catch(e){setError((e as Error).message);setQuote(undefined);}finally{setBusy(false);}};
 const selection={businessIds:selected,provider,replaceRunIds:replacements};
 const refresh=async()=>{setData(await request<Row>('/research/'+op.id+'/ecosystem-results'));await onRefresh();};
 const savedBusinesses:Row[]=data?.businesses.filter((b:Row)=>(!businessId||b.businessId===businessId)&&(b.costs.length||b.evidence.sources?.length))??[];
 return <Paper sx={{p:2,minWidth:0,overflowWrap:'anywhere'}}><Stack spacing={2}>
  <Typography variant="h6">Expanded ecosystem research</Typography>
  <Typography variant="body2">Research public profiles, trade directories, issuer records and independent mentions. Search answers are leads; original sources and factual review determine supported findings. No ranking or revenue lift is established.</Typography>
  {op.expandedEcosystem&&!op.ecosystemAuthorization&&<Alert severity="info">Expanded research requested with this operation. Once website research finishes, select assessed businesses and review the exact quote before authorizing paid searches.</Alert>}
  {error&&<Alert severity="error" action={<Button onClick={()=>void act(refresh)}>Retry results</Button>}>{error}</Alert>}
  {running&&<Typography role="status">{op.ecosystemPending?'Ecosystem research queued or running.':'Website research is running.'} {op.activity?.stage} {op.activity?.business} Coverage below reflects saved work.</Typography>}
  {!running&&<>
   {!eligible.length?<Alert severity="info">A confirmed business with completed website analysis is required. Existing research and unresolved businesses remain available.</Alert>:<>
    <Stack direction={{xs:'column',md:'row'}} spacing={2}>
     <TextField select fullWidth disabled={busy} label="Businesses for ecosystem research" SelectProps={{multiple:true}} value={selected} onChange={e=>{selectionEdited.current=true;const value=e.target.value;setSelected((typeof value==='string'?value.split(','):value as unknown as number[]).map(Number));setQuote(undefined);setReplacements([]);}}>
      {eligible.map((r:Row)=><MenuItem key={r.id} value={r.id}>{r.business_name}</MenuItem>)}
     </TextField>
     <TextField select disabled={busy} label="Ecosystem search provider" sx={{minWidth:210}} value={provider} onChange={e=>{setProvider(e.target.value);setQuote(undefined);setReplacements([]);}}>{['openai','claude','gemini','perplexity','grok'].map(p=><MenuItem key={p} value={p}>{p}</MenuItem>)}</TextField>
    </Stack>
    <Typography variant="body2">{money(op.committed)} committed / {money(op.maxBudget)} authorized / {money(op.remainingBudget)} remaining in this research budget. Prior reservations remain committed.</Typography>
    <details><summary>Increase authorized research budget</summary><Stack spacing={1} sx={{mt:1}}><TextField type="number" label="Authorized total research budget ($)" value={budget} inputProps={{min:op.maxBudget,step:'any'}} onChange={e=>{setBudget(e.target.value);setQuote(undefined);}}/><Button disabled={busy||!Number.isFinite(Number(budget))||Number(budget)<=op.maxBudget} onClick={()=>void act(async()=>{await request('/research/'+op.id+'/authorize',{approved:true,maxBudget:Number(budget),budgetOnly:true});setQuote(undefined);await refresh();})}>Authorize updated total budget</Button><Typography variant="caption">Updates the existing operation cap. Review a fresh ecosystem quote to approve additional searches.</Typography></Stack></details>
    <Button sx={{alignSelf:'start'}} disabled={busy||!selected.length} onClick={()=>void act(async()=>setQuote(await request<Row>('/research/'+op.id+'/ecosystem-estimate',selection)))}>Review ecosystem estimate</Button>
    {quote&&<Stack spacing={1}>
     <Typography fontWeight={700}>Ecosystem estimate: {money(quote.estimate)} / {quote.additionalPaidRequests} additional paid searches</Typography>
     <Typography variant="body2">Available after protected research reservations: {money(quote.remainingBudget)}. Fresh successful cached searches are reused without another charge.</Typography>
     {quote.quotes.map((q:Row)=><div key={q.businessId}><Typography>{eligible.find((r:Row)=>r.id===q.businessId)?.business_name}: {q.requests.filter((r:Row)=>r.cached).length} cached / {q.requests.length} questions / {money(q.estimate)}</Typography><Typography variant="body2">{q.pricingLimitation}</Typography>{q.blockedReason&&<Alert severity="warning">{q.blockedReason}</Alert>}{q.requests.map((r:Row)=><div key={r.cache}><Typography variant="body2">{r.query} — {r.cached?'cached':r.blocked?'requires explicit replacement':'new search'} / {money(r.estimate)}</Typography>{r.blocked&&r.previous&&<FormControlLabel control={<Checkbox checked={replacements.includes(r.previous.id)} onChange={(_,checked)=>{setReplacements(v=>checked?[...v,r.previous.id]:v.filter(id=>id!==r.previous.id));setQuote(undefined);}}/>} label={`Replace saved run ${r.previous.id} (${r.previous.status}); retain its reservation and review a fresh quote`}/>}</div>)}</div>)}
     {!quote.allowed&&<Alert severity="warning">Authorization is blocked. Review provider configuration, saved requests and the available research budget. Reduce the selected businesses or use the research budget recovery controls.</Alert>}
     <Button variant="contained" sx={{alignSelf:'start'}} disabled={busy||!quote.allowed} onClick={()=>void act(async()=>{await request('/research/'+op.id+'/ecosystem-authorize',{...selection,approved:true,token:quote.token});setQuote(undefined);await refresh();})}>Authorize ecosystem research within budget</Button>
    </Stack>}
   </>}
  </>}
  {!!savedBusinesses.length&&<details><summary>External research findings and unresolved evidence / {savedBusinesses.reduce((n,b)=>n+b.comparison.coverage.filter((c:Row)=>c.status==='ecosystem_complete').length,0)} completed searches / {savedBusinesses.reduce((n,b)=>n+b.comparison.newVerifiedFindings,0)} verified findings / {money(savedBusinesses.reduce((n,b)=>n+b.committed,0))} committed</summary>{savedBusinesses.map((b:Row)=><details key={b.businessId}><summary>External evidence: {op.results.find((r:Row)=>r.id===b.businessId)?.business_name} / {b.comparison.coverage.filter((c:Row)=>c.status==='ecosystem_complete').length} completed searches / {b.comparison.newVerifiedFindings} verified findings / {money(b.committed)} committed</summary><EcosystemEvidence business={b} name={op.results.find((r:Row)=>r.id===b.businessId)?.business_name} operationId={op.id} disabled={!!running||busy} onRefresh={refresh}/></details>)}</details>}
 </Stack></Paper>;
}

function EcosystemEvidence({business:b,name,operationId,disabled,onRefresh}:{business:Row;name:string;operationId:string;disabled:boolean;onRefresh:()=>Promise<void>}){
 const e=b.evidence,sources:Row[]=e.sources??[],coverage:Row[]=b.comparison.coverage??[];
 return <Stack spacing={1}>
  <Typography variant="h6">External evidence: {name}</Typography>
  <Typography>{coverage.filter(c=>c.status==='ecosystem_complete').length} / {coverage.length} dispatched searches completed; {sources.filter(s=>s.status==='inspected').length} original sources inspected; {sources.filter(s=>s.identity==='matched').length} identity matched.</Typography>
  <Typography>{b.comparison.newVerifiedFindings} independently verified findings / {b.comparison.externalQualified} qualified external opportunities. {money(b.committed)} committed, including retained reservations.</Typography>
  {!b.comparison.evidenceCurrent&&<Alert severity="warning">Evidence is expired, changed or not yet available. Previous findings remain historical; current factual review is required.</Alert>}
  <details><summary>Search coverage and costs</summary>{coverage.map((c:Row,i:number)=><Typography key={i} variant="body2">{c.query}: {c.status}; {c.discovered} source leads. {c.error}</Typography>)}{b.costs.map((c:Row)=><Typography key={c.id} variant="body2">Run {c.id}: {c.status} / reported {c.reported==null?'unavailable':money(c.reported)} / estimated {c.estimated==null?'unavailable':money(c.estimated)} / reserved {money(c.reserved)}</Typography>)}</details>
  <details><summary>Inspected external sources and unresolved evidence</summary>{sources.map((s:Row,i:number)=><Stack key={i} spacing={1} sx={{my:1}}><Typography><a href={s.url} target="_blank" rel="noreferrer">{s.url}</a>: {s.status} / identity {s.identity}</Typography><Typography variant="body2">{s.disposition}. Independence: {s.independence}. Observed {s.observedAt}.</Typography>{s.passages?.map((p:Row,j:number)=><details key={j}><summary>Original source passage {j+1}</summary><Typography sx={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{p.excerpt}</Typography></details>)}</Stack>)}{e.claims?.limitations?.map((v:string)=><Typography key={v} variant="body2">{v}</Typography>)}</details>
  <details><summary>Verified external findings and factual review</summary>
   {(e.reviews??[]).map((r:Row)=><Typography key={r.id}>Reviewed by {r.reviewer}: {r.before?.value} → {r.after?.value}. {r.customerBenefit}</Typography>)}
   {!(e.claims?.comparisons??[]).length&&<Typography>No supported before/after comparisons available. Unavailable sources and search silence do not establish missing listings.</Typography>}
   {(e.claims?.comparisons??[]).map((c:Row)=><details key={c.id}><summary>{c.field}: {c.external.value} — {(e.reviews??[]).some((r:Row)=>r.comparisonId===c.id)&&b.comparison.evidenceCurrent?'review recorded':'unresolved comparison'}</summary><Typography variant="body2">{c.reason}</Typography><ReviewForm comparison={c} business={b} operationId={operationId} disabled={disabled||!b.comparison.evidenceCurrent} onRefresh={onRefresh}/></details>)}
  </details>
  <Typography variant="caption">Qualified findings appear in Optimization, reports and implementation prompts after independent factual review and owner permission. {b.comparison.commercialOutcome}.</Typography>
 </Stack>;
}

function ReviewForm({comparison:c,business:b,operationId,disabled,onRefresh}:{comparison:Row;business:Row;operationId:string;disabled:boolean;onRefresh:()=>Promise<void>}){
 const claims=[c.external,...c.official];
 const [form,setForm]=useState<Row>({beforeClaimId:c.external.id,afterClaimId:c.official[0]?.id??'',accessMode:'publisher correction request',estimatedHours:1}),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 const field=(key:string,value:unknown)=>{setForm(v=>({...v,[key]:value}));setSaved(false);};
 return <Stack component="form" spacing={2} sx={{my:2}} onSubmit={event=>{event.preventDefault();setBusy(true);setError('');void request('/research/'+operationId+'/ecosystem-review/'+b.businessId,{...form,comparisonId:c.id,evidenceHash:b.evidenceHash,sourceHash:b.evidence.sourceHash}).then(async()=>{await onRefresh();setSaved(true);}).catch(e=>setError(e.message)).finally(()=>setBusy(false));}}>
  {error&&<Alert severity="error">{error}</Alert>}{saved&&<Alert severity="success">Factual review saved. Qualified opportunities and implementation materials have been refreshed.</Alert>}
  <TextField select label="Proposed intervention" value={form.interventionKind??'record correction'} onChange={e=>{const placement=e.target.value==='evidence placement';setForm(v=>({...v,interventionKind:e.target.value,accessMode:placement?'website CMS edit':'publisher correction request',afterClaimId:placement?c.external.id:c.official[0]?.id??''}));setSaved(false);}}>{['record correction','evidence placement'].map(v=><MenuItem key={v} value={v}>{v}</MenuItem>)}</TextField>
  {form.interventionKind==='evidence placement'?<>
   <TextField select required label="Official page for evidence placement" value={form.targetUrl??''} onChange={e=>field('targetUrl',e.target.value)}>{(b.evidence.officialPages??[]).map((p:Row)=><MenuItem key={p.url} value={p.url}>{p.url}</MenuItem>)}</TextField>
   <TextField required multiline minRows={3} label="Exact current decision passage" helperText="Copy at least 20 characters from the original official page. Equivalent accessible information blocks redundant placement." value={form.beforeExcerpt??''} onChange={e=>field('beforeExcerpt',e.target.value)}/>
   <details><summary>Original official page passage</summary><Typography sx={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{b.evidence.officialPages?.find((p:Row)=>p.url===form.targetUrl)?.text??'Select an official page.'}</Typography></details>
  </>:['beforeClaimId','afterClaimId'].map((key,i)=><TextField key={key} required select label={i?'Verified current claim':'Claim to correct'} value={form[key]} onChange={e=>field(key,e.target.value)}>{claims.map((claim:Row)=><MenuItem key={claim.id} value={claim.id}>{claim.value} ({claim.url})</MenuItem>)}</TextField>)}
  {claims.map((claim:Row)=><Typography key={claim.id} variant="body2"><a href={claim.url} target="_blank" rel="noreferrer">{claim.origin}</a>: {claim.excerpt}</Typography>)}
  {Object.entries({proposer:'Proposer name',reviewer:'Independent reviewer name',customerBenefit:'Customer benefit',permissionReference:'Owner permission reference',validationPlan:'Independent validation plan'}).map(([key,label])=><TextField key={key} required label={label} value={form[key]??''} onChange={e=>field(key,e.target.value)}/>)}
  <TextField select label="Authorized access process" value={form.accessMode} onChange={e=>field('accessMode',e.target.value)}>{(form.interventionKind==='evidence placement'?['website CMS edit']:['publisher correction request','authorized account edit']).map(v=><MenuItem key={v} value={v}>{v}</MenuItem>)}</TextField>
  <TextField required type="number" label="Estimated external work hours" inputProps={{min:0.1,max:8,step:0.1}} value={form.estimatedHours} onChange={e=>field('estimatedHours',Number(e.target.value))}/>
  {Object.entries({sameEntityAndRole:'Same business entity and contact or credential role confirmed',currentFactsVerified:'Current facts verified against original records',ownerApproved:'Owner permission obtained',...(form.accessMode==='authorized account edit'?{separateScopeApproved:'Separate external account edit scope agreed'}:{}),...(c.category==='credentials'?{issuerRecordVerified:'Original issuer record verified',credentialHolderConfirmed:'Credential holder confirmed'}:{})}).map(([key,label])=><FormControlLabel key={key} label={label} control={<Checkbox required checked={!!form[key]} onChange={(_,value)=>field(key,value)}/>}/>)}
  <Button type="submit" disabled={disabled||busy} sx={{alignSelf:'start'}}>Save independent factual review</Button>
 </Stack>;
}
