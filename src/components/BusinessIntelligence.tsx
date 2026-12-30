import {Box,Stack,Typography} from '@mui/material';
type Row=Record<string,any>;
export function ExecutiveAssessment({plan}:{plan:Row}){
  const a=plan.prospectAssessment;
  if(!a)return null;
  return <Stack spacing={1}>
    {plan.competitiveIntelligence&&<CompetitivePurchasingOpportunities engine={plan.competitiveIntelligence}/>}
    <Typography variant="h6">Executive assessment</Typography><Typography fontWeight={600}>{a.decision}</Typography>
    <Typography>{a.explanation}</Typography>
    {plan.contactPlan&&<Typography><strong>Who to contact:</strong> {plan.contactPlan.role}. {plan.contactPlan.routes.map((c:Row)=>c.value+' ('+c.url+')').join('; ')||plan.contactPlan.nextStep}</Typography>}
    {plan.priorities?.[0]&&<><Typography><strong>What to offer:</strong> {plan.priorities[0].work}</Typography><Typography><strong>Commercial relevance:</strong> {plan.priorities[0].commercialRelevance}</Typography><Typography><strong>Measure improvement:</strong> {plan.priorities[0].measurement?.completion} {plan.priorities[0].measurement?.outcome}</Typography></>}
    <Typography variant="body2">{a.visibilityWeakness.explanation} {a.opportunityQuality.supported} business {a.opportunityQuality.supported===1?'opportunity':'opportunities'}; {a.opportunityQuality.maintenanceOnly} maintenance items. Assessment confidence: {a.confidence}.</Typography>
    <Typography variant="body2">{a.feasibility.difficulty}. {a.ongoingPotential}.</Typography>
    <details><summary>Evidence still needed</summary>{plan.evidenceGaps.map((s:string)=><Typography key={s} variant="body2">{s}</Typography>)}</details>
  </Stack>;
}
export function CompetitivePurchasingOpportunities({engine}:{engine:Row}){
  return <Stack spacing={1}>
    <Typography variant="h6">Competitive purchasing opportunities</Typography>
    {!engine.topThree?.length&&<Typography>No supported competitive intervention is established from eligible purchasing answers.</Typography>}
    {!!engine.researchGaps?.length&&<details><summary>Research sampling still needed</summary>{engine.researchGaps.map((g:Row)=><Typography key={g.responseId} variant="body2">{g.question}: {g.nextStep} {g.candidateUrls.join(', ')}</Typography>)}</details>}
    {engine.topThree?.map((o:Row)=><Box key={o.id} sx={{overflowWrap:'anywhere'}}>
      <Typography fontWeight={600}>{o.question}</Typography>
      <Typography variant="body2">{({executable_initial:'Reviewed initial work',optional_content:'Optional content development',external_authority:'External authority opportunity',experimental_hypothesis:'Experiment requiring review'} as Row)[o.lane]} · {o.state.replace(/_/g,' ')}</Typography>
      <Typography>{o.implementation}</Typography>
      <details><summary>Evidence, scope and measurement</summary>
        <Typography>{o.disadvantage} Responses: {o.responseIds.join(', ')}.</Typography>
        {o.competitorEvidence.map((e:Row,i:number)=><Typography key={i} variant="body2">{e.name}: <a href={e.url} target="_blank" rel="noreferrer">Exact source</a> · response {e.responseId} · {e.excerpt} · {e.sourceStatus}</Typography>)}
        <Typography fontWeight={600}>Existing customer evidence and counterevidence</Typography>
        {o.counterevidence.map((e:Row,i:number)=><Typography key={i} variant="body2"><a href={e.url} target="_blank" rel="noreferrer">Saved page</a>: {e.excerpt}</Typography>)}
        <Typography variant="body2">Mechanism hypothesis: {o.mechanism}</Typography>
        <Typography variant="body2">Permissions: {o.permissions.join('; ')}</Typography>
        <Typography variant="body2">Workload: {o.workload.minHours}–{o.workload.maxHours} hours. {o.workload.basis}</Typography>
        <Typography variant="body2">Independent completion: {o.completion.join(' ')}</Typography>
        <Typography variant="body2">Future visibility measurement: {o.measurement.outcome} {o.measurement.paidAuthorization}.</Typography>
        <Typography variant="body2">{o.blockedReasons.join(' ')} {o.confounders.join(' ')}</Typography>
      </details>
    </Box>)}
    <Typography variant="body2">{engine.limitation}</Typography>
  </Stack>;
}
export function CompetitorIntelligence({plan}:{plan:Row}){
  return <Stack spacing={2}>
    <Typography variant="h6">Competitor intelligence</Typography>
    {!plan.competitors?.length&&<Typography>No relevant competitor research is supported by the saved responses.</Typography>}
    {plan.competitors?.slice(0,8).map((c:Row)=><Box key={c.name}>
      <Typography fontWeight={600}>{c.name}</Typography><Typography variant="body2">Recommended {c.denominator?Math.round(100*c.recommended/c.denominator)+'%':'Unavailable'} ({c.recommended} / {c.denominator}); mentioned {c.mentioned} / {c.completed}; {c.uncertain} uncertain. {c.researchStatus}.</Typography>
      <Typography variant="body2">{c.limitation}</Typography>
      {c.comparisons.map((p:Row,i:number)=><Typography key={i}>{p.lesson}</Typography>)}
      <details><summary>Questions, cited pages and comparison evidence</summary>
        {c.questions.map((q:Row)=><Typography key={q.id} variant="body2">{q.query} / {q.service} / {q.location}</Typography>)}
        {c.citedUrls.map((url:string)=><Typography key={url} variant="body2"><a href={url} target="_blank" rel="noreferrer">{url}</a></Typography>)}
        {c.strengths.map((s:Row,i:number)=><Box key={i}><Typography>{s.description} / {s.observedAt}</Typography>{s.evidence.map((e:Row,j:number)=><Typography key={j} variant="body2"><a href={e.url} target="_blank" rel="noreferrer">Saved source</a>: {e.excerpt}</Typography>)}</Box>)}
      </details>
    </Box>)}
  </Stack>;
}
export function ServicePlans({plan}:{plan:Row}){
  const project=plan.initialProject,monthly=plan.monthlyStrategy;
  if(!project||!monthly)return null;
  return <Stack spacing={2} sx={{mt:3,overflowWrap:'anywhere'}}>
    <EntityResearch plan={plan}/>
    <Typography variant="h6">Initial project scope</Typography><Typography>{project.status}</Typography>
    {project.oneDayScope?.range&&<><Typography>Recommended one-day scope: {project.oneDayScope.range.min}–{project.oneDayScope.range.max} hours, including shared inspection, validation and handoff.</Typography><Typography variant="body2">{project.oneDayScope.estimateBasis} {project.oneDayScope.conditions}</Typography><Typography variant="body2">{project.oneDayScope.ownerConfirmationRequest}</Typography></>}
    {project.deliverables.map((d:Row)=><details key={d.key}><summary>{d.order}. {d.problem}</summary><Typography>{d.work}</Typography><Typography variant="body2">Difficulty: {d.difficulty}. Required: {d.required.join('; ')}</Typography>{d.pages.map((url:string)=><Typography key={url}><a href={url} target="_blank" rel="noreferrer">{url}</a></Typography>)}{d.materials?.map((m:Row,i:number)=><Box key={i}><Typography fontWeight={600}>Draft {m.kind}</Typography><Typography sx={{whiteSpace:'pre-wrap'}}>{m.content}</Typography></Box>)}{d.validation?.map((v:string)=><Typography key={v} variant="body2">Validate: {v}</Typography>)}<Typography variant="body2">Completion: {d.completion}</Typography></details>)}
    <Typography variant="body2">{project.completion}</Typography>
    {!!plan.holisticStrategy?.ownerQuestions?.length&&<details><summary>Owner questions and scope decisions</summary>{plan.holisticStrategy.ownerQuestions.map((q:Row,i:number)=><Typography key={i} variant="body2">{q.question} {q.ask||q.reason||q.ownerQuestion||q.nextStep} {q.unlocks} {q.page&&<a href={q.page} target="_blank" rel="noreferrer">Relevant page</a>}</Typography>)}</details>}
    {project.oneDayScope?.deferred?.length>0&&<details><summary>Optional deferred opportunities</summary>{project.oneDayScope.deferred.map((d:Row)=><Typography key={d.problem} variant="body2">{d.work} — {d.reason}</Typography>)}</details>}
    {plan.monitoringPilot&&<><Typography variant="h6">Optional recurring monitoring pilot</Typography><Typography>{plan.monitoringPilot.status}</Typography><Typography>{plan.monitoringPilot.justification}</Typography><Typography variant="body2">{plan.monitoringPilot.duration}. {plan.monitoringPilot.budget}</Typography>{plan.monitoringPilot.deliverables.map((d:string)=><Typography key={d} variant="body2">{d}</Typography>)}<Typography variant="body2">{plan.monitoringPilot.successCriteria} {plan.monitoringPilot.limitation}</Typography></>}
    <Typography variant="h6">Ongoing evidence-led optimization</Typography><Typography>{monthly.status}. {monthly.cadence}.</Typography>
    <Typography variant="body2">{monthly.justification} {monthly.limitation}</Typography>{monthly.independentReasons?.map((r:Row)=><Typography key={r.problem} variant="body2">{r.problem}: {r.reason}</Typography>)}
    <details><summary>Monthly deliverables and historical baseline</summary>
      <Typography variant="body2">Campaign {monthly.baseline.campaignId||'not established'} / {monthly.baseline.responseIds.length} saved responses / {monthly.baseline.dates.join(', ')||'No dated baseline'}</Typography>
      {monthly.activities.map((a:Row)=><Box key={a.work} sx={{my:1}}><Typography fontWeight={600}>{a.work}</Typography><Typography variant="body2">{a.output}</Typography></Box>)}
    </details>
  </Stack>;
}

export function EntityResearch({plan}:{plan:Row}){
  const agenda=plan.holisticStrategy?.researchAgenda,strategy=plan.holisticStrategy?.strategy;
  if(!agenda)return null;
  return <Stack spacing={1}>
    <Typography variant="h6">Entity and ecosystem intelligence</Typography>
    <Typography>{agenda.objective}</Typography>
    <Typography variant="body2">{agenda.selectionPolicy}</Typography>
    <details><summary>Research dimensions and evidence coverage</summary>
      {agenda.dimensions.map((d:Row)=><Box key={d.id} sx={{my:1}}><Typography fontWeight={600}>{d.dimension}</Typography><Typography variant="body2">{d.status}. {d.question}</Typography><Typography variant="body2">{d.evidence.length} evidence leads. {d.disposition}</Typography></Box>)}
    </details>
    <details><summary>Sources observed in AI answers</summary>
      {agenda.providerSources.length?agenda.providerSources.map((o:Row,i:number)=><Box key={o.responseId??i} sx={{my:1}}>
        <Typography>{o.provider} / {o.model} / {o.date||'Date unavailable'} / response {o.responseId}: {o.question}</Typography>
        <Typography variant="body2">{o.service} / {o.location}. {o.reviewRequired?'Uncertain response. ':''}{o.limitation}</Typography>
        {o.sources.map((s:Row,j:number)=><Typography key={j} variant="body2"><a href={s.url} target="_blank" rel="noreferrer">{s.url}</a>: {s.observation}. {s.relationship}.</Typography>)}
        {!o.sources.length&&<Typography variant="body2">No source trace available; retrieval remains unknown.</Typography>}
      </Box>):<Typography>No saved provider source observations.</Typography>}
    </details>
    {!!agenda.researchLeads?.length&&<details><summary>Business evidence requiring further research</summary>{agenda.researchLeads.map((l:Row,i:number)=><Box key={i} sx={{my:1}}><Typography>{l.observedOpportunity}</Typography>{l.evidence.map((e:Row,j:number)=><Typography key={j} variant="body2"><a href={e.url} target="_blank" rel="noreferrer">Original evidence</a>: {e.excerpt}</Typography>)}<Typography variant="body2">{l.nextAction} {l.requiredPermissions.join('; ')}. {l.scope}</Typography></Box>)}</details>}
    {!!strategy?.candidates?.length&&<details><summary>Intervention evidence, mechanism and commercial relevance</summary>{strategy.candidates.map((c:Row,i:number)=><Box key={c.id??i} sx={{my:1}}>
      <Typography fontWeight={600}>{c.observedOpportunity}</Typography>
      {c.supportingEvidence?.map((e:Row,j:number)=><Typography key={j} variant="body2"><a href={e.url} target="_blank" rel="noreferrer">Supporting source</a>: {e.excerpt}</Typography>)}
      <Typography variant="body2">Plausible mechanism: {c.plausibleMechanism}</Typography>
      <Typography variant="body2">Actions: {c.implementationActions}</Typography>
      <Typography variant="body2">Permissions: {c.requiredPermissions?.join('; ')}</Typography>
      <Typography variant="body2">Commercial relevance: {typeof c.expectedCommercialRelevance==='string'?c.expectedCommercialRelevance:JSON.stringify(c.expectedCommercialRelevance)}</Typography>
      <Typography variant="body2">Independent validation: {c.independentValidation?.join(' ')}</Typography>
      <Typography variant="body2">Outcome measurement: {c.outcomeValidation}</Typography>
    </Box>)}</details>}
  </Stack>;
}
