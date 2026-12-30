import {Button,Stack,Typography} from '@mui/material';
import {uniqueValues} from '../findings';
type Row=Record<string,any>;
export function OpportunityCards({opportunities}:{opportunities:Row[]}){
  const work=new Map<string,Row>();
  for(const item of opportunities){
    const key=String(item.work||item.key).replace(/\s+/g,' ').trim().toLowerCase(),previous=work.get(key);
    if(!previous){work.set(key,{...item});continue;}
    for(const field of ['problem','why','label'])previous[field]=uniqueValues([previous[field],item[field]].filter(Boolean)).join('\n');
    for(const field of ['required','evidence','materials','details','urls'])previous[field]=uniqueValues([...(previous[field]||[]),...(item[field]||[])]);
    previous.pageCount=previous.urls.length;
  }
  return <Stack className="business-opportunities">{[...work.values()].map(o=><article key={o.id??o.key}>
    <Typography variant="h6">{o.label||o.problem}</Typography>
    <Typography><strong>Problem:</strong> {o.problem}</Typography>
    <Typography><strong>Evidence:</strong> {o.pageCount||o.urls?.length||1} affected {(o.pageCount||o.urls?.length||1)===1?'page':'pages'}. <a href={o.page||o.urls?.[0]} target="_blank" rel="noreferrer">Observed page</a>. Full source passages are available below.</Typography>
    <Typography><strong>Proposed work:</strong> {o.work}</Typography>
    <Typography><strong>Expected purpose:</strong> {o.why}</Typography>
    {o.externalIntervention&&<><Typography><strong>External scope:</strong> {o.planningOnly||'Independently verified, owner-authorized specific change'}. Estimated external work: {o.estimatedExternalHours} hours. {o.causalStatus}</Typography><Typography><strong>Independent acceptance:</strong> {o.independentAcceptance?.join('; ')}</Typography></>}
    {o.commercialRelevance&&<Typography variant="body2">{o.commercialRelevance}. {o.causalStatus}</Typography>}
    <Typography><strong>Implementation requirements:</strong> {o.required?.join('; ')||'Confirm scope, publishing access and owner approval.'}</Typography>
    <details><summary>Detailed evidence and implementation materials</summary>
      <Typography variant="body2">Priority: {o.priority} / Difficulty: {o.difficulty} / Evidence confidence: {o.confidence}</Typography>
      {o.relatedQuestions?.map((q:Row)=><Typography key={q.responseId} variant="body2">{q.query}: {q.uncertain?'uncertain':q.recommended?'recommended':'not recommended'} (response #{q.responseId})</Typography>)}
      {o.measurement&&<><Typography variant="body2"><strong>Completion:</strong> {o.measurement.completion}</Typography><Typography variant="body2"><strong>Measure:</strong> {o.measurement.outcome} {o.measurement.limitation}</Typography></>}
      {uniqueValues<Row>(o.evidence||[]).map((e,i)=><Typography key={i} variant="body2"><a href={e.url} target="_blank" rel="noreferrer">{e.url}</a> / {e.excerpt}</Typography>)}
      {o.details?.map((d:Row,i:number)=><Typography key={i} variant="body2">{d.problem||d.detail} {d.work||d.recommendation}</Typography>)}
      {uniqueValues<Row>([...(o.materials||[]),...(o.details||[]).flatMap((d:Row)=>d.materials||[])]).map((m,i)=><div key={i}><Typography fontWeight={600}>{m.kind}</Typography><pre style={{maxHeight:'none',height:'auto',overflow:'visible'}}>{m.content}</pre><Button onClick={()=>void navigator.clipboard.writeText(m.content)}>Copy material</Button></div>)}
    </details>
  </article>)}</Stack>;
}
