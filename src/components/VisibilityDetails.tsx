import {Box,LinearProgress,Stack,Typography} from '@mui/material';
import {metricText,observationText} from '../visibilityMetrics';
type Row=Record<string,any>;
export function VisibilityDetails({business:r}:{business:Row}){
  const v=r.visibility,obs:Row[]=v.observations??[];
  const peers=[{name:r.business_name,...v},...(v.competitors??[])];
  const sourceMatches=(host:string)=>obs.flatMap(o=>(o.citations??[]).flatMap((url:string)=>{try{return new URL(url).hostname.replace(/^www\./,'')===host?[{id:o.id,query:o.query,url}]:[];}catch{return [];}}));
  return <Stack spacing={2} sx={{overflowWrap:'anywhere'}}>
    <Typography variant="h6">Observed AI visibility</Typography>
    <details><summary>Visibility summary</summary>
      <Typography>{metricText(v)}</Typography><Typography>{observationText(v)}</Typography>
      <Typography>{metricText(v,'mention')}</Typography><Typography>{metricText(v,'citation')}</Typography>
      <Typography variant="body2">Only completed, eligible observations enter these metrics. Failed requests are excluded. Samples below ten observations are preliminary.</Typography>
    </details>
    <details><summary>Customer search questions ({obs.length})</summary>{obs.map(o=><Box key={o.id} sx={{my:2}}>
      <Typography fontWeight={600}>{o.query}</Typography>
      <Typography>{o.reviewRequired?'Recommendation classification uncertain':o.recommended?'Recommended':o.mentioned?'Mentioned without a recommendation':o.cited?'Cited without a verified mention':'Absent from this completed response'}</Typography>
      <Typography variant="body2">Mention: {o.mentioned?'yes':'no'} / recommendation: {o.reviewRequired?'uncertain':o.recommended?'yes':'no'} / citation: {o.cited?'yes':'no'}</Typography>
      <Typography variant="caption">{o.provider} / {o.model} / {o.observedAt}</Typography>
      <details><summary>Observed answer and sources</summary><Typography sx={{whiteSpace:'pre-wrap'}}>{o.answer||o.excerpt||'No business mention in this completed response.'}</Typography>{o.citations?.map((url:string)=><Typography key={url}><a href={url} target="_blank" rel="noreferrer">{url}</a></Typography>)}</details>
    </Box>)}</details>
    <details><summary>Recommendation outcomes</summary>{['Recommended','Uncertain','Not recommended'].map(label=>{
      const items=obs.filter(o=>label==='Uncertain'?o.reviewRequired:label==='Recommended'?o.recommended&&!o.reviewRequired:!o.recommended&&!o.reviewRequired);
      return <Box key={label} sx={{my:1}}><Typography fontWeight={600}>{label}: {items.length}</Typography>{items.map(o=><Typography key={o.id} variant="body2">{o.query} / {o.excerpt||'Business absent from the completed response.'}</Typography>)}</Box>;
    })}</details>
    <details><summary>Competitor comparison</summary><Typography variant="body2">Peers below use the overlapping saved observations. Classifiable recommendation denominators can differ; compare the counts and uncertainty alongside each rate.</Typography>{peers.map((p:Row,i:number)=><Box key={p.id??i} sx={{my:2,maxWidth:750}}><Typography fontWeight={600}>{p.name}</Typography><Typography variant="body2">{metricText(p)}</Typography><Typography variant="body2">{observationText(p)}</Typography>{p.comparableRecommendations===false&&<Typography variant="body2">Different classifiable questions; rates are descriptive and do not establish a comparable recommendation gap.</Typography>}<Typography variant="body2">{metricText(p,'mention')} / {metricText(p,'citation')}</Typography><LinearProgress variant="determinate" value={Math.max(0,Math.min(100,(p.recommendationRate??0)*100))}/></Box>)}</details>
    <details><summary>Recurring cited sources</summary>{v.thirdPartySources?.map((s:Row)=><details key={s.host}><summary>{s.host}: cited in {s.count} of {v.count} completed observations</summary>{sourceMatches(s.host).map((match:Row,i:number)=><Typography key={i} variant="body2">{match.query} / <a href={match.url} target="_blank" rel="noreferrer">Cited source</a></Typography>)}</details>)}{!v.thirdPartySources?.length&&<Typography>No recurring third-party sources in the eligible observations.</Typography>}</details>
    <details><summary>Competitive improvement opportunities</summary><Typography variant="body2">Observed competitors and sources suggest hypotheses to review against the website evidence. They do not establish ranking factors or explain provider selection.</Typography>{r.optimizationPlan.competitorEvidence.map((c:Row,i:number)=><Box key={i} sx={{my:1}}><Typography fontWeight={600}>{c.name} / response #{c.responseId}</Typography><Typography sx={{whiteSpace:'pre-wrap'}}>{c.excerpt}</Typography>{c.url&&<a href={c.url} target="_blank" rel="noreferrer">Supporting source</a>}<Typography variant="body2">{c.hypothesis||'Compare the cited page with supported gaps in the optimization plan.'}</Typography></Box>)}{r.optimizationPlan.opportunities.map((o:Row,i:number)=><Box key={i} sx={{my:1}}><Typography fontWeight={600}>{o.problem}</Typography><Typography>{o.why}</Typography><Typography>Supported work: {o.work}</Typography>{!!o.competitorEvidence?.length&&<details><summary>Observed competitor evidence for this opportunity</summary><Typography variant="body2">Compare these observed passages with the supported website gap above. Validate any proposed content against the business evidence; the comparison does not establish why a provider was recommended.</Typography>{o.competitorEvidence.map((c:Row,j:number)=><Box key={j} sx={{my:1}}><Typography fontWeight={600}>{c.name} / response #{c.responseId}</Typography><Typography sx={{whiteSpace:'pre-wrap'}}>{c.excerpt}</Typography>{c.url&&<a href={c.url} target="_blank" rel="noreferrer">Observed supporting page</a>}</Box>)}</details>}</Box>)}{!r.optimizationPlan.opportunities.length&&<Typography>No supported implementation opportunity is established yet. Review the Optimization tab and its evidence before proposing work.</Typography>}</details>
  </Stack>;
}
