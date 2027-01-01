import {z} from 'zod';
import {businessText} from './researchEvidence.js';
import {parseAnalysis} from './aiResponse.js';
import {sourceHost} from './competitiveSources.js';
import {validatedCompetitiveFindings,competitiveOptimizationInstructions,competitiveFindingSchema,competitiveFindingRejection} from './competitiveOptimization.js';

type Row=Record<string,any>;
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

/** Bounded, sanitized context includes actual business facts and inspected records, not CRM notes. */
export function semanticResearchContext(raw:Row){
 const claims=['differentiators','customers','services','areas'].flatMap(k=>(raw.analysis?.[k]??[]).filter((c:Row)=>c.confidence==='high'&&(raw.pages??[]).some((p:Row)=>p.url===c.url&&String(p.text??'').includes(c.excerpt))).map((c:Row)=>({url:c.url,value:businessText(c.value,180),excerpt:businessText(c.excerpt,900)})));
 const verificationEvidence=(raw.ecosystemResearch?.pendingFindings??[]).slice(0,3).flatMap((f:Row)=>(f.evidence??[]).filter((e:Row)=>(raw.pages??[]).some((p:Row)=>p.url===e.url&&String(p.text??'').includes(e.excerpt))).slice(0,2).map((e:Row)=>({url:e.url,excerpt:businessText(e.excerpt,1800)})));
 const context={verificationEvidence,pendingProposals:(raw.ecosystemResearch?.pendingFindings??[]).slice(0,3).map((f:Row)=>({opportunity:f.opportunity,buyerQuestion:f.buyerQuestion,evidence:f.evidence,rejectionReason:f.rejectionReason,status:'Discovery only; verify exact inspected passages or return no finding'})),name:raw.analysis?.identity?.value,industry:raw.industry,location:raw.researchLocation,claims:claims.slice(0,24),
  pages:(raw.pages??[]).slice(0,10).map((p:Row)=>({url:p.url,text:businessText(p.text,1100)})),
  inspectedSources:(raw.ecosystemResearch?.sources??[]).filter((s:Row)=>s.status==='inspected').slice(0,8).map((s:Row)=>({url:s.url,identity:s.identity,passages:(s.passages??[]).slice(0,3).map((p:Row)=>({url:p.url,page:p.page,excerpt:businessText(p.excerpt,4200)}))}))};
 // Keep valid JSON and retain the grounded claims before broad page samples.
 while(Buffer.byteLength(JSON.stringify(context))>30000&&context.pages.length)context.pages.pop();
 while(Buffer.byteLength(JSON.stringify(context))>30000&&context.inspectedSources.length)context.inspectedSources.pop();
 while(Buffer.byteLength(JSON.stringify(context))>30000&&context.claims.length)context.claims.pop();
 return JSON.stringify(context);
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
   const verificationUrls=[...new Set([...c.evidence.map(e=>e.url),...proseUrls].filter(url=>sourceHost(url)!==sourceHost(raw.url)&&allowed.has(url)))];
   const rejectionReason=competitiveFindingRejection(raw,v);
   return verificationUrls.length||/^Verification dependency:|^Purchasing relevance/.test(rejectionReason)?[{...c,verificationUrls,status:'Unverified proposal; inspection and purchasing relevance required',rejectionReason,verificationDependencies:[rejectionReason]}]:[];
 });
 return {researchLeads:validatedResearchLeads(raw,parsed.researchLeads),findings:validatedResearchInterventions(raw,parsed.findings),pendingFindings,sources,validation:{parseStatus,proposedLeads:Array.isArray(parsed.researchLeads)?parsed.researchLeads.length:0,admittedLeads:validatedResearchLeads(raw,parsed.researchLeads).length,proposedFindings:Array.isArray(parsed.findings)?parsed.findings.length:0,admittedFindings:validatedResearchInterventions(raw,parsed.findings).length,pendingFindings:pendingFindings.length}};
}
