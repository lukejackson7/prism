import {z} from 'zod';
import {businessText} from './researchEvidence.js';
import {parseAnalysis} from './aiResponse.js';
import {sourceHost} from './competitiveSources.js';
import {primaryPageText} from './interventionTargeting.js';
import {validatedCompetitiveFindings,competitiveOptimizationInstructions,competitiveFindingSchema,competitiveFindingRejection} from './competitiveOptimization.js';

type Row=Record<string,any>;
export const researchYieldInstructions=`Evaluate strategic content, documented expertise, project evidence, industry authority, third-party presence and technical discoverability together. Begin with verified competitive advantages and the specific purchasing decisions they support. Evaluate the sampled competitor passages and response-level cited sources supplied in context; distinguish recommendations, retrieval, citations and unverified associations. Explain where the business evidence currently appears and what meaningful incremental value any intervention adds. Missing competitive evidence remains unknown. A supported capability is not proof of superiority over unresearched competitors. Derive bounded actions from existing process explanations, project records and professional knowledge; do not primarily search for deficiencies or credentials. Compare with the current page and cancel equivalent or low-value work.
Research failure describes a route, not absence of an advantage. Prefer exact issuer/record URLs, professional or project collaborators and identity anchors (official domain, grounded phone or registry identifier). Avoid generic indexes and similarly named people. Do not repeat factual questions through paraphrases. Use remaining authorized research for stronger sources or different viable interventions; retain failed originals as unresolved. Never reroute provider policy/access restrictions or uncertain billing.
Return separately scoped findings for independently supported portions. Keep unresolved owner facts and their dependent actions deferred; evaluate another finding using only verified facts with its own destination, passages, purchasing contribution, permissions, counterevidence and validation. Do not strip a dependency from the same action or transfer unsupported claims to a smaller finding. Final draft approval and CMS access remain required. Rejecting an award, identity correction, credential or dataset must not end exploration of unrelated process, expertise, project and technical alternatives. No opportunity quota, forced project or visibility guarantee is allowed. Empty findings are valid after considering supported alternatives.`;
const passage=z.object({url:z.string().url(),excerpt:z.string().min(12).max(1800)});
export const researchLeadSchema=z.object({dimension:z.enum(['credentials','original','publication','profiles','entity','local','competitive','reputation']),
  subject:z.string().min(3).max(180),rationale:z.string().min(30).max(1200),buyerQuestion:z.string().min(15).max(500),
  query:z.string().min(10).max(600),evidence:z.array(passage).min(1).max(3)});
const interventionSchema=z.object({targetUrl:z.string().url(),before:passage,after:passage,process:passage,
  buyerBenefit:z.string().min(40).max(1200),proposedText:z.string().min(20).max(1800)});

/** A preparation deliverable never pretends to possess the owner's account or consent.
 * Exact current record, official replacement copy and the publisher's update route
 * must all be inspected. Submission remains conditional and is not selected work. */
export function validatedResearchInterventions(raw:Row,input:unknown):Row[]{
 const sources=raw.ecosystemResearch?.admittedSources??raw.ecosystemResearch?.sources??[];
 const supplied=Array.isArray(input)?input:[];
 const legacy=supplied.slice(0,3).flatMap(value=>{
  const parsed=interventionSchema.safeParse(value);if(!parsed.success)return [];
  const c=parsed.data,source=sources.find((s:Row)=>s.url===c.targetUrl&&s.status==='inspected'&&s.identity==='matched');
  const exact=(e:Row)=>source?.passages?.some((p:Row)=>p.url===e.url&&p.excerpt.includes(e.excerpt));
  if(!source||c.before.url!==source.url||!exact(c.before)||!exact(c.process)||sourceHost(c.process.url)!==sourceHost(c.targetUrl))return [];
  if(!(raw.pages??raw.ecosystemResearch?.officialPages??[]).some((p:Row)=>p.url===c.after.url&&String(p.text??'').includes(c.after.excerpt)))return [];
  // Model-written business claims cannot silently exceed the official replacement.
  if(!c.after.excerpt.includes(c.proposedText)||source.passages.some((p:Row)=>String(p.excerpt).normalize('NFKC').toLowerCase().includes(c.proposedText.normalize('NFKC').toLowerCase())))return [];
  return [{...c,kind:'external update preparation',status:'Source-supported proposal; owner approval and publisher acceptance pending'}];
 });
 return [...legacy,...validatedCompetitiveFindings(raw,supplied)];
}

/** Models choose meaning; code checks provenance, shape and bounds, never keyword relevance. */
export function validatedResearchLeads(raw:Row,input:unknown):(z.infer<typeof researchLeadSchema>&Row)[]{
 const values=Array.isArray(input)?input:[];
 const pages=[...(raw.pages??[]),...(raw.ecosystemResearch?.officialPages??[])];
 return values.slice(0,6).flatMap(value=>{
  const p=researchLeadSchema.safeParse(value);if(!p.success)return [];
  const lead=p.data;
  if(!lead.evidence.every(e=>sourceHost(e.url)===sourceHost(raw.url)&&pages.some(p=>p.url===e.url&&String(p.text??'').includes(e.excerpt))))return [];
  if(!lead.evidence.some(e=>e.excerpt.includes(lead.subject)))return [];
  return [{...lead,status:'Grounded research lead; not a deficiency',observedOpportunity:lead.rationale,
    nextAction:lead.query,requiredPermissions:['Research only; owner factual approval and actual publishing rights required for implementation'],
    scope:'Pursue within the existing authorized research and source inspection caps; no placement or client change authorized.'}];
 }).filter((l,i,all)=>all.findIndex(x=>x.dimension===l.dimension&&x.subject===l.subject)===i);
}

export const semanticResearchInstructions=`Reason about this individual business and its competitive ecosystem, not word matches or a mandatory list of opportunities. Identify at most six promising leads supported by exact supplied official passages. A named designation can warrant an original issuer search even without the word certified. Ordinary financing, an email, a job title or the word project do not establish original research. Original research needs an actual identifiable dataset, documented measurements, completed-work records or a method with a useful buyer question. Do not invent data availability, eligibility, deficiencies or editorial independence. Evaluate existing representation and counterevidence. Pursue the highest-value relevant leads NOW using the available web searches, including exact named issuer/designation queries where justified; do not return investigation instructions in place of research. Empty leads are valid. Return JSON: {researchLeads:[{dimension:'credentials'|'original'|'publication'|'profiles'|'entity'|'local'|'competitive'|'reputation',subject:verbatim short phrase from official evidence,rationale,buyerQuestion,query,evidence:[{url,excerpt:verbatim official passage}]}],sources:[{url,title,excerpt:discovery summary only,role:'credential'|'profile'|'mention'|'commercial'}],findings:[{targetUrl,before:{url,excerpt},after:{url,excerpt},process:{url,excerpt},buyerBenefit,proposedText}]}. Findings are optional specific off-site update PREPARATION deliverables: require an inspected identity-matched current record, exact official factual copy that makes that record more useful for a specific buyer, and an inspected publisher passage providing a legitimate update route. Include counterevidence; do not propose duplicate information, contradictory contact changes with unknown roles, invented deficiencies, or bulk directory submissions. proposedText must be verbatim within after.excerpt. process must quote the inspected publisher update route. researchLeads.evidence must use ONLY the supplied official passages, preserving their exact wording and URLs. Put newly discovered evidence in sources, not researchLeads.evidence. Source summaries and search answers remain discovery, never inspected evidence. Findings may be empty. Do not claim permissions or successful publication.`+"\n"+competitiveOptimizationInstructions;

/** Preserve original whitespace for quotations; sanitization must never silently
 * manufacture a passage that cannot be found in the inspected original. */
function exactResearchPassage(value:unknown,limit:number){
 if(typeof value!=='string')return '';
 const safe=(s:string)=>businessText(s,s.length*2)===s.replace(/\s+/g,' ').trim();
 const window=value.slice(0,limit);
 if(safe(window))return window;
 return window.split(/\n/).filter(s=>s.trim()&&safe(s)).sort((a,b)=>b.length-a.length)[0]??'';
}

/** Bounded, sanitized context includes actual business facts and inspected records, not CRM notes. */
export function semanticResearchContext(raw:Row){
 const dependencies=new Set<string>((raw.ecosystemResearch?.pendingFindings??[]).flatMap((f:Row)=>[...(f.verificationUrls??[]),...(f.evidence??[]).map((e:Row)=>e.url)]));
 const orderedPages:Row[]=[...(raw.pages??[])].sort((a:Row,b:Row)=>Number(dependencies.has(b.url))-Number(dependencies.has(a.url)));
 const claims=['differentiators','customers','services','areas'].flatMap(k=>(raw.analysis?.[k]??[]).filter((c:Row)=>c.confidence==='high'&&(raw.pages??[]).some((p:Row)=>p.url===c.url&&String(p.text??'').includes(c.excerpt))).map((c:Row)=>({url:c.url,value:businessText(c.value,180),excerpt:exactResearchPassage(c.excerpt,900)})));
 const verificationEvidence=(raw.ecosystemResearch?.pendingFindings??[]).slice(0,3).flatMap((f:Row)=>(f.evidence??[]).filter((e:Row)=>(raw.pages??[]).some((p:Row)=>p.url===e.url&&String(p.text??'').includes(e.excerpt))).slice(0,2).map((e:Row)=>({url:e.url,excerpt:exactResearchPassage(e.excerpt,1800)})));
 const currentFindings=[...(raw.analysis?.assessments??[]),...(raw.findings??[])].filter((f:Row)=>['Confirmed issue','Improvement opportunity','Insufficient evidence','Needs review'].includes(f.status))
  .sort((a:Row,b:Row)=>{const significance=(f:Row)=>Number(/critical|high/i.test(f.severity??''))*16+Number(f.key==='identity-consistency')*8+Number(f.status==='Confirmed issue')*4;return significance(b)-significance(a);})
  .slice(0,8).map((f:Row)=>({key:f.key,status:f.status,severity:f.severity,observation:businessText(f.problem??f.detail,900),evidence:(f.evidence??[]).slice(0,2).map((e:Row)=>({url:e.url,excerpt:exactResearchPassage(e.excerpt,450)})),limitation:'Prior finding, not permission or a new diagnosis. Revalidate original facts and technical conditions; retain serious conditions regardless of package scope.'}));
 const context={currentFindings,
  observedSearchBehavior:(raw.strategicContext?.observations??[]).slice(0,12).map((o:Row)=>({responseId:o.id,question:o.query,service:o.service,location:o.location,provider:o.provider,recommended:o.recommended,reviewRequired:o.reviewRequired,recommendationEligible:o.recommendationEligible,citations:o.citations,retrievedSources:(o.retrieval?.sources??[]).slice(0,8),answer:businessText(o.answer,500)})),
  competitiveEvidence:(raw.strategicContext?.competitors??[]).slice(0,6).map((c:Row)=>({name:c.name,url:c.url,responseId:c.responseId,pages:(c.pages??[]).slice(0,2).map((p:Row)=>({url:p.url,text:businessText(primaryPageText(p,c.pages),900)})),limitation:'Sampled competitor evidence; eligibility and comparative advantages require review. No source-selection causation established.'})),
  verificationEvidence,pendingProposals:(raw.ecosystemResearch?.pendingFindings??[]).slice(0,3).map((f:Row)=>({opportunity:f.opportunity,buyerQuestion:f.buyerQuestion,evidence:f.evidence,rejectionReason:f.rejectionReason,status:'Discovery only; verify exact inspected passages or return no finding'})),name:raw.analysis?.identity?.value,industry:raw.industry,location:raw.researchLocation,claims:claims.slice(0,24),
  // Shared navigation previously consumed most of each 1,100-character sample,
  // hiding the actual process and project evidence. All supplied URLs remain
  // originals; this is a bounded reading projection, never absence evidence.
  pages:orderedPages.slice(0,15).map((p:Row)=>{
   const original=String(p.text??''),h1=(p.headings??[]).find((h:Row)=>String(h.level).replace('h','')==='1')?.text;
   const start=h1?original.indexOf(h1):original.indexOf(primaryPageText(p,raw.pages).slice(0,60));
   // Select an original contiguous window. primaryPageText restores spacing for
   // matching, which must never become a fabricated "exact" quoted passage.
   return {url:p.url,text:exactResearchPassage(original.slice(Math.max(0,start)),1400)};
  }),
  inspectedSources:(raw.ecosystemResearch?.admittedSources??raw.ecosystemResearch?.sources??[]).filter((s:Row)=>s.status==='inspected').slice(0,8).map((s:Row)=>({url:s.url,identity:s.identity,passages:(s.passages??[]).slice(0,3).map((p:Row)=>({url:p.url,page:p.page,excerpt:exactResearchPassage(p.excerpt,1800)}))}))};
 const feedback={
  attemptedQuestions:(raw.ecosystemResearch?.dispatchCoverage??[]).map((q:Row)=>({query:q.query,status:q.status})).slice(0,8),
  unsuccessfulSources:(raw.ecosystemResearch?.sources??[]).filter((s:Row)=>s.status!=='inspected'||s.identity!=='matched').map((s:Row)=>({url:s.url,status:s.status,identity:s.identity})).slice(0,8),
  boundary:'These failed routes do not establish absence. Find independent supported alternatives; do not repeat the same question.'};
 const bounded={...context,researchFeedback:feedback};
 // Balance evidence families instead of deleting every destination page
 // before considering source volume. Retain at least one record per populated
 // family; passage bounds keep that minimum comfortably under the byte cap.
 while(Buffer.byteLength(JSON.stringify(bounded))>30000){
  const families=[bounded.currentFindings,bounded.pages,bounded.inspectedSources,bounded.claims,bounded.observedSearchBehavior,bounded.competitiveEvidence,bounded.pendingProposals,bounded.verificationEvidence,bounded.researchFeedback.attemptedQuestions,bounded.researchFeedback.unsuccessfulSources];
  const largest=families.filter(a=>a.length>1).sort((a,b)=>Buffer.byteLength(JSON.stringify(b))-Buffer.byteLength(JSON.stringify(a)))[0];
  if(!largest){
   // A single oversized untrusted observation/proposal may still exceed the
   // budget. Drop that context, never truncate it into invalid evidence JSON.
   const oversized=families.filter(a=>a.length).sort((a,b)=>Buffer.byteLength(JSON.stringify(b))-Buffer.byteLength(JSON.stringify(a)))[0];
   if(!oversized)break;
   oversized.pop();
  }else largest.pop();
 }
 return JSON.stringify(bounded);
}

export function semanticDiscovery(raw:Row,answer:string,returnedUrls:string[]){
 let parsed:Row={},parseStatus='parsed';try{parsed=parseAnalysis(answer) as Row;}catch{parseStatus='unreadable';}
 const allowed=new Set(returnedUrls);
 const sources=(Array.isArray(parsed.sources)?parsed.sources:[]).slice(0,30).filter((s:Row)=>s&&allowed.has(s.url)&&typeof s.title==='string'&&typeof s.excerpt==='string')
  .map((s:Row)=>({url:s.url,title:s.title.slice(0,250),excerpt:s.excerpt.slice(0,1000),...(['credential','profile','mention','commercial'].includes(s.role)?{researchRole:s.role}:{})}));
 // Keep grounded proposals as verification leads, separately from admitted work.
 // Only provider-returned external URLs can cause inspection; model URLs alone cannot.
 const pendingFindings=(Array.isArray(parsed.findings)?parsed.findings:[]).slice(0,6).flatMap((v:unknown)=>{
   const p=competitiveFindingSchema.safeParse(v);if(!p.success||!competitiveFindingRejection(raw,v))return [];
   const c=p.data;
   if(!c.evidence.some(e=>(raw.pages??[]).some((p:Row)=>p.url===e.url&&String(p.text??'').includes(e.excerpt))))return [];
   const proseUrls=JSON.stringify(c).match(/https?:\/\/[^\s"<>]+/g)??[];
   const verificationUrls=[...new Set([...c.evidence.map(e=>e.url),...(c.requiredOriginals??[]).map(e=>e.url),...proseUrls].filter(url=>allowed.has(url)&&!(raw.pages??[]).some((p:Row)=>p.url===url)))];
   const rejectionReason=competitiveFindingRejection(raw,v);
   return verificationUrls.length||/^Verification dependency:|^Purchasing relevance/.test(rejectionReason)?[{...c,verificationUrls,status:'Unverified proposal; inspection and purchasing relevance required',rejectionReason,verificationDependencies:[rejectionReason]}]:[];
 });
 return {researchLeads:validatedResearchLeads(raw,parsed.researchLeads),findings:validatedResearchInterventions(raw,parsed.findings),pendingFindings,sources,validation:{parseStatus,proposedLeads:Array.isArray(parsed.researchLeads)?parsed.researchLeads.length:0,admittedLeads:validatedResearchLeads(raw,parsed.researchLeads).length,proposedFindings:Array.isArray(parsed.findings)?parsed.findings.length:0,admittedFindings:validatedResearchInterventions(raw,parsed.findings).length,pendingFindings:pendingFindings.length,rejectedFindings:(Array.isArray(parsed.findings)?parsed.findings:[]).slice(0,6).filter((f:Row)=>f.kind==='competitive').map((f:Row)=>({opportunity:businessText(f.opportunity,500),reason:competitiveFindingRejection(raw,f)})).filter((f:Row)=>f.reason)}};
}
