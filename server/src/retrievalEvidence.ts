// Local projections only. Provider metadata is partial evidence, never a crawl log.
type Row=Record<string,any>;
const rows=(v:unknown):Row[]=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
const strings=(v:unknown):string[]=>Array.isArray(v)?v.filter(x=>typeof x==='string'):[];
const unique=(v:string[])=>[...new Set(v)];
function url(v:unknown){try{const u=new URL(String(v));return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
function host(v:unknown){try{return new URL(String(v)).hostname.toLowerCase().replace(/^www\./,'');}catch{return '';}}
function sameSite(a:unknown,b:unknown){const x=host(a),y=host(b);return !!x&&!!y&&(x===y||x.endsWith('.'+y));}
function pageKey(v:unknown){try{const u=new URL(String(v));u.hash='';return u.href.replace(/\/$/,'');}catch{return '';}}
export type RetrievalTrace={queries:string[];sources:{url:string;title:string;kind:string}[];citations:{url:string;claim:string;sourceExcerpt:string}[];availability:string;limitations:string};
export function retrievalTrace(provider:string,native:unknown):RetrievalTrace{
 let data:Row={};try{data=typeof native==='string'?JSON.parse(native):native&&typeof native==='object'?native as Row:{};}catch{}
 const queries:string[]=[],sources:RetrievalTrace['sources']=[],citations:RetrievalTrace['citations']=[];
 const source=(u:unknown,title:unknown,kind:string)=>{const link=url(u);if(link)sources.push({url:link,title:typeof title==='string'?title:'',kind});};
 const citation=(u:unknown,claim:unknown,excerpt:unknown='')=>{const link=url(u);if(link)citations.push({url:link,claim:typeof claim==='string'?claim:'',sourceExcerpt:typeof excerpt==='string'?excerpt:''});};
 let exposed=false;
 if(provider==='openai')for(const item of rows(data.output)){
   if(item.type==='web_search_call'){
     const a=item.action??{};queries.push(...strings(a.queries));if(typeof a.query==='string')queries.push(a.query);
     if(Array.isArray(a.sources))exposed=true;
     for(const s of rows(a.sources))source(s.url,s.title,'consulted source');
     if(a.type==='open_page'&&item.status==='completed')source(a.url,'','opened URL');
   }
   if(item.type==='message')for(const p of rows(item.content))for(const c of rows(p.annotations))
     if(c.type==='url_citation')citation(c.url,Number.isInteger(c.start_index)&&Number.isInteger(c.end_index)?String(p.text??'').slice(c.start_index,c.end_index):'');
 }
 if(provider==='claude')for(const b of rows(data.content)){
   if(b.type==='server_tool_use'&&b.name==='web_search'&&typeof b.input?.query==='string')queries.push(b.input.query);
   if(b.type==='web_search_tool_result'&&Array.isArray(b.content)){
     exposed=true;for(const r of rows(b.content))if(r.type==='web_search_result')source(r.url,r.title,'returned search result');
   }
   if(b.type==='text')for(const c of rows(b.citations))citation(c.url,b.text,c.cited_text);
 }
 if(provider==='gemini'){
   const g=data.candidates?.[0]?.groundingMetadata??{};
   queries.push(...strings(g.webSearchQueries));exposed=Array.isArray(g.groundingChunks);
   for(const c of rows(g.groundingChunks))source(c.web?.uri,c.web?.title,'grounding chunk');
   for(const s of rows(g.groundingSupports))for(const i of s.groundingChunkIndices??[])citation(g.groundingChunks?.[i]?.web?.uri,s.segment?.text);
 }
 return {queries:unique(queries),sources:sources.filter((s,i)=>sources.findIndex(x=>x.url===s.url&&x.kind===s.kind)===i),citations,
   availability:exposed?'Source metadata exposed; retrieval coverage remains partial':Object.keys(data).length?'Native response saved; source list not exposed':'Native response unavailable',
   limitations:'Queries and source lists may be incomplete. A returned result is not proof of a full page fetch. Citation attachment does not verify relevance or factual support. Missing citations do not prove a page was never retrieved.'};
}
export function discoveryDiagnosis(raw:Row,visibility:Row){
 const website=raw.url||raw.pages?.[0]?.url||'',pages=rows(raw.pages);
 const observations=rows(visibility.observations).map(o=>{
   const trace:RetrievalTrace=o.retrieval??retrievalTrace('',null);
   const citations=unique([...strings(o.citations),...trace.citations.map(c=>c.url)].map(url).filter(Boolean));
   const targetSources=trace.sources.filter(s=>sameSite(s.url,website));
   const targetCitations=citations.filter(u=>sameSite(u,website));
   const selection=o.recommendationEligible!==false&&!o.reviewRequired&&[0,1,false,true].includes(o.recommended);
   const observed:string[]=[];
   if(targetCitations.length)observed.push('Target website cited in the answer.');
   if(targetSources.length)observed.push('Target website present in provider source metadata.');
   if(selection)observed.push(o.recommended?'Target recommended.':'Target not recommended in this classifiable selection answer.');
   else observed.push('Recommendation outcome is uncertain or this question is informational.');
   const status=targetCitations.length?'Target cited':targetSources.length?'Target source observed':'Retrieval unknown';
   const hypotheses=selection&&!o.recommended&&targetSources.length?['Selection or supporting-evidence differences may contribute; the cause is unverified.']:selection&&!o.recommended?['Discovery, retrieval or selection may contribute; the saved evidence cannot distinguish them.']:[];
   const competitors=rows(visibility.observedCompetitors).filter(c=>c.responseId===o.id&&!sameSite(c.url,website)).map(c=>({name:c.name,url:url(c.url),
     sources:trace.sources.filter(s=>sameSite(s.url,c.url)),evidenceStrength:'Unknown; source counts and citation presence do not establish stronger supporting evidence.'}));
   return {responseId:o.id,provider:o.provider,question:o.query,observedAt:o.observedAt,status,observed,hypotheses,
     unknowns:['Complete retrieval history and reason for selection or omission.','Citation relevance, claim entailment and independent corroboration unless separately reviewed.'],
     queries:trace.queries,availability:trace.availability,
     sources:trace.sources.map(s=>({...s,relationship:sameSite(s.url,website)?'first-party host':/vertexaisearch\.cloud\.google\.com/.test(host(s.url))?'unresolved grounding redirect':'third-party host; independence unverified'})),
     citations:citations.map(u=>({url:u,relationship:sameSite(u,website)?'first-party host':'third-party or unresolved host',support:'Not assessed',
       mappings:trace.citations.filter(c=>c.url===u).map(c=>({...c,quoteScreen:c.sourceExcerpt&&pages.some(p=>pageKey(p.url)===pageKey(u)&&String(p.text??'').replace(/\s+/g,' ').includes(c.sourceExcerpt.replace(/\s+/g,' ')))?'Provider quote located on saved page; claim entailment unassessed':'Source quotation not verified against saved page'}))})),competitors,
     sampledPagesAbsentFromCitations:pages.filter(p=>!citations.some(u=>pageKey(u)===pageKey(p.url))).map(p=>({url:p.url,title:p.title??'',relevance:'Not assessed for this question; absence is citation-only evidence'}))};
 });
 const websiteEvidence=rows(raw.findings).filter(f=>['Confirmed issue','Improvement opportunity'].includes(f.status)&&f.evidence?.length&&
   /access|crawl|index|robots|render|canonical|sitemap|services|locations|identity|clarity|internal-link|questions|extract/i.test(f.key??'')).map(f=>({key:f.key,observation:f.detail,urls:f.urls,evidence:f.evidence,
     work:f.recommendation,limitation:'Saved website assessment finding; revalidate its evidence before implementation. Its effect on provider retrieval or recommendations is unverified.'}));
 const accessibility=rows(raw.providerAccessibility).filter(a=>a.status==='Needs review').map(a=>({provider:a.provider,control:a.control,url:a.url,declaredRobots:a.declaredRobots,
   indexingEligibility:a.indexingEligibility,auditorHttp:a.auditorHttp,limitation:a.limitations}));
 return {version:1,observations,websiteEvidence,accessibility,
   limitation:'No observed citation is not proof of non-retrieval. No verified retrieval failure, indexing absence or causal recommendation explanation is established by this projection. Third-party hosts are not automatically independent corroboration. Sampled pages are not the whole website.',
   nextSteps:'Prioritize supported access/indexability, service and geographic coverage, business identity, commercial extractability, internal discovery and actual customer-information defects. Review attributable third-party corroboration where relevant. Revalidate the specific evidence and existing scope before implementation; do not add schema, repetitive names, FAQs or content merely because absent.'};
}
export type DiscoveryDiagnosis=ReturnType<typeof discoveryDiagnosis>;
export function diagnosisLines(d:DiscoveryDiagnosis):string[]{
 return [d.limitation,...d.observations.flatMap(o=>[
   `Observed — response ${o.responseId}; ${o.provider}; ${o.observedAt??'date unavailable'}; ${o.question}: ${o.status}. ${o.observed.join(' ')}`,
   `Search queries exposed: ${o.queries.join(' | ')||'Unavailable'}. ${o.availability}.`,
   ...o.sources.map(s=>`Source: ${s.url} | ${s.kind} | ${s.relationship}${s.title?' | '+s.title:''}`),
   ...o.citations.flatMap(c=>[`Citation: ${c.url} | ${c.relationship} | factual support: ${c.support}`,...c.mappings.map(m=>`Provider citation mapping (not verified support): ${m.claim} | source excerpt: ${m.sourceExcerpt||'Unavailable'} | ${m.quoteScreen}`)]),
   ...o.hypotheses.map(h=>'Inferred — '+h),
   ...o.competitors.map(c=>`Competitor: ${c.name} ${c.url}; ${c.sources.length} matching source URLs. ${c.evidenceStrength}`),
   `Sampled pages absent from citations (question relevance unassessed): ${o.sampledPagesAbsentFromCitations.map(p=>p.url).join(', ')||'None in sampled pages'}.`,
   'Unknown — '+o.unknowns.join(' ')]),
   ...d.websiteEvidence.map(f=>`Website evidence — ${f.key}: ${f.observation} | ${(f.urls??[]).join(', ')} | ${f.work} | ${f.limitation}`),
   ...d.accessibility.map(a=>`Provider policy/access evidence — ${a.provider} ${a.control}: ${a.url} | robots ${a.declaredRobots} | ${a.indexingEligibility} | ${a.limitation}`),d.nextSteps];
}
export function diagnosisHtml(d:DiscoveryDiagnosis|undefined){
 if(!d)return '';
 const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
 const providers=unique(d.observations.map(o=>o.provider));
 return '<section class="page retrieval-evidence"><h2>Discovery and retrieval evidence</h2><p>'+esc(d.limitation)+'</p>'+providers.map(provider=>{
   const obs=d.observations.filter(o=>o.provider===provider),sources=unique(obs.flatMap(o=>o.sources.map(s=>s.url+' ('+s.relationship+')'))),queries=unique(obs.flatMap(o=>o.queries));
   const citations=unique(obs.flatMap(o=>o.citations.map(c=>c.url))),absent=unique(obs.flatMap(o=>o.sampledPagesAbsentFromCitations.map(p=>p.url)));
   return '<article><h3>'+esc(provider)+'</h3><p>'+esc(`Observed: ${obs.length} saved answers; ${obs.filter(o=>o.status==='Target cited').length} target-cited; ${obs.filter(o=>o.status==='Target source observed').length} target-source-observed without target citation; ${obs.filter(o=>o.status==='Retrieval unknown').length} retrieval unknown. Response IDs: ${obs.map(o=>o.responseId).join(', ')}.`)+'</p><p>'+esc(`Exposed search queries (${queries.length}; up to 3 shown): ${queries.slice(0,3).join(' | ')||'Unavailable'}.`)+'</p><p>'+esc(`Source URLs (${sources.length}; up to 3 shown): ${sources.slice(0,3).join(' | ')||'Unavailable'}.`)+'</p><p>'+esc(`Citations (${citations.length}; up to 3 shown): ${citations.slice(0,3).join(' | ')||'None observed'}. Relevance and factual support unassessed.`)+'</p><p>'+esc(`Sampled pages absent from at least one answer’s citations (${absent.length}; relevance unassessed; up to 3 shown): ${absent.slice(0,3).join(' | ')||'None in sampled pages'}.`)+'</p></article>';
 }).join('')+'<p>Inferred: discovery, retrieval or selection could contribute to omissions; no cause is verified. Unknown: complete retrieval history, comparative evidence strength and factual support. Full response-level evidence is retained in the assessment; this report shows a bounded summary.</p>'+d.websiteEvidence.slice(0,3).map(f=>'<p>'+esc(`Saved website finding: ${f.observation} | ${(f.urls??[]).join(', ')}. ${f.limitation}`)+'</p>').join('')+unique(d.accessibility.map(a=>a.provider)).map(provider=>'<p>'+esc(`Provider access review - ${provider}: ${unique(d.accessibility.filter(a=>a.provider===provider).map(a=>a.control+': '+a.url+'; robots '+a.declaredRobots+'; '+a.indexingEligibility)).slice(0,3).join(' | ')}. Up to three control/URL observations shown; auditor HTTP and declared rules do not establish genuine provider access or confirmed indexing.`)+'</p>').join('')+'<p>'+esc(d.nextSteps)+'</p></section>';
}
