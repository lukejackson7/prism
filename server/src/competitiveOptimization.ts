import {z} from 'zod';
import {createHash} from 'node:crypto';

type Row=Record<string,any>;
// Keep this contract a leaf module: the broader source classifiers import the
// report/optimization pipeline and would create an initialization cycle here.
const sourceHost=(url:string)=>{try{return new URL(url).hostname.toLowerCase().replace(/^www\./,'');}catch{return '';}};
const exactText=(v:unknown)=>String(v??'').replace(/<br\s*\/?\s*>/gi,' ').replace(/\s+/g,' ').trim();
const text=z.string().trim().min(20).max(2400);
export function optimizationApproach(o:Row){
 return o.optimizationCategory??(o.status==='Confirmed issue'||['identity-consistency','structured-data','accessibility'].includes(o.key)&&!o.comparativeFeature?'corrective':'competitive');
}
export const competitiveFindingSchema=z.object({
 kind:z.literal('competitive'),opportunity:text,targetUrl:z.string().url(),
 delivery:z.enum(['existing-page','preparation','owner-dependent','longer-term']),
 content:z.enum(['existing','new','external']),
 evidence:z.array(z.object({url:z.string().url(),excerpt:z.string().min(12).max(1800)})).min(1).max(6),
 mechanism:text,actions:text,commercialRelevance:text,buyerQuestion:text,
 permissions:z.array(text).min(1).max(6),independentValidation:z.array(text).min(1).max(6),
 counterevidence:text,
});

// Semantic proposals use the existing research request and findings storage. Code
// validates provenance and execution boundaries; a model's proposed benefit is
// never proof of entitlement, a defect, editorial independence or visibility lift.
export function competitiveFindingRejection(raw:Row,value:unknown):string{
 const parsed=competitiveFindingSchema.safeParse(value);
 if(!parsed.success)return 'Invalid competitive proposal schema: '+parsed.error.issues.map(i=>i.path.join('.')).join(', ');
 const c=parsed.data;
 const pages=raw.pages??raw.ecosystemResearch?.officialPages??[];
 const sources=raw.ecosystemResearch?.admittedSources??raw.ecosystemResearch?.sources??[];
  const official=(url:string)=>sourceHost(url)===sourceHost(raw.url)&&pages.some((p:Row)=>p.url===url);
  const inspected=(url:string)=>Date.parse(raw.ecosystemResearch?.expiresAt)>Date.now()&&sources.find((s:Row)=>(s.url===url||s.passages?.some((p:Row)=>p.url===url))&&s.identity==='matched'&&s.status==='inspected');
  for(const e of c.evidence){
   if(official(e.url)){
    if(!pages.some((p:Row)=>p.url===e.url&&String(p.text??'').includes(e.excerpt)))return 'Exact passage unavailable in saved official page: '+e.url;
   }else if(sourceHost(e.url)===sourceHost(raw.url))return 'Official evidence page was not supplied or inspected: '+e.url;
   else if(!inspected(e.url))return 'External evidence lacks a current inspected identity-matched original: '+e.url;
   else if(!inspected(e.url).passages?.some((p:Row)=>p.url===e.url&&exactText(p.excerpt).includes(exactText(e.excerpt))))return 'Exact passage unavailable in inspected original: '+e.url;
  }
  if(!c.evidence.some(e=>official(e.url)))return 'No supplied official business evidence';
  if(!official(c.targetUrl)&&!inspected(c.targetUrl))return 'Destination is not an official or inspected identity-matched record: '+c.targetUrl;
  if(c.delivery==='existing-page'&&(!official(c.targetUrl)||c.content!=='existing'))return 'Existing-page delivery requires an official destination and existing content';
  return '';
}
export function validatedCompetitiveFindings(raw:Row,input:unknown):Row[]{
 return (Array.isArray(input)?input:[]).flatMap(value=>{
  if(competitiveFindingRejection(raw,value))return [];
  return [competitiveFindingSchema.parse(value)];
 }).filter((c,i,all)=>all.findIndex(p=>p.targetUrl===c.targetUrl&&p.actions===c.actions)===i);
}

/** Only a private evidence packet, never a draft public resource or external action. */
export function sourcePreparation(c:Row){
 const actions=String(c.actions??'').replace(/\b(?:do not|never)\b[^.!?]*[.!?]?/gi,'');
 return c.delivery==='preparation'&&c.content!=='external'&&
  /source[- ](?:linked brief|packet)|source packet|evidence (?:packet|ledger)|award-source packet/i.test(actions)&&
  !/\b(?:publish|submit|outreach|contact publishers|create accounts|new page|guide|case study|original research|collect data)\b/i.test(actions);
}
export function competitiveOptimizations(raw:Row):Row[]{
 return validatedCompetitiveFindings(raw,raw.ecosystemResearch?.findings).map(c=>({
  id:'competitive:'+createHash('sha256').update(JSON.stringify(c)).digest('hex').slice(0,16),
  key:c.delivery==='existing-page'?'services':'external-evidence',optimizationCategory:'competitive',
  strategyType:'Competitive optimization',status:'Improvement opportunity',confidence:'high',priority:'High',difficulty:'Low',
  problem:c.opportunity,work:c.actions,why:c.mechanism,commercialRelevance:c.commercialRelevance,
  evidence:c.evidence,page:c.targetUrl,urls:[c.targetUrl],affectedUrls:[c.targetUrl],materials:[],
  required:c.permissions,independentAcceptance:c.independentValidation,competitiveFinding:c,
  delivery:c.delivery,contentDevelopmentRequired:c.content==='new'&&!sourcePreparation(c),
  offsitePreparation:c.delivery==='preparation',estimatedExternalHours:c.delivery==='preparation'?(c.content==='new'&&!sourcePreparation(c)?3:1.5):undefined,
  planningOnly:c.delivery==='owner-dependent'?'Owner-dependent: required facts, rights or access remain unavailable':
   c.delivery==='longer-term'?'Longer-term opportunity; separate scope and authorization required':
   c.content==='new'&&!sourcePreparation(c)?'Content Development must be explicitly enabled; agree evidence-backed strategic scope within capacity':
   c.content==='external'?'External authority work requires its actual package scope and authorization':undefined,
  supportingResearch:{question:c.buyerQuestion},
  limitations:[c.counterevidence,'Evidence supports a candidate intervention, not a demonstrated defect or guaranteed commercial/visibility outcome.'],
 }));
}

export const competitiveOptimizationInstructions=`Evaluate corrective optimization and competitive optimization as complementary approaches. Corrective work resolves demonstrated technical, factual, accessibility or entity problems. Competitive work can strengthen discoverability, authority, citation suitability and recommendation potential on an already-correct site. No existing defect, missed recommendation or competitor gap is required. Derive specific actions from this business's evidence, never an industry template or opportunity quota. Consider verified partnerships, awards, credentials, original issuer records, public contracts, project documentation, directly relevant independent evidence, completed projects, authorized original knowledge, genuine third-party representation, relevant editorial contributions and high-value buyer questions only where supported. Prefer the best commercial contribution over the easiest website edit. Empty findings are valid.
A promising commercially specific proposal whose original external evidence is newly discovered but not yet inspected may use the same competitive findings shape as an UNVERIFIED verification lead. Include exact supplied official business evidence, only genuinely discovered original URLs and provisional quoted passages, the buyer question, mechanism, precise preparation or intervention, permissions and counterevidence. Explicitly describe the missing verification. Never say those sources were inspected. The system retains these separately from admitted findings and may inspect their supporting originals within the existing source cap; they authorize no implementation. Do not fill findings merely to trigger another request. Prefer relevant original issuer, public contract, project and independent records over generic directories when they can resolve that intervention. A discovered summary or provisional quote cannot pass evidence admission.
In the existing findings array you may also return {kind:'competitive',opportunity,targetUrl,delivery:'existing-page'|'preparation'|'owner-dependent'|'longer-term',content:'existing'|'new'|'external',evidence:[{url,excerpt}],mechanism,actions,commercialRelevance,buyerQuestion,permissions:[string],independentValidation:[string],counterevidence}. Every text must be substantive and business-specific. For admission require exact supplied official or inspected identity-matched source passages, a credible mechanism with uncertainty, exact actions and destination, a commercially relevant buyer decision, and independent original-source and before/after validation. Include counterevidence and an equivalence/cancellation check. An existing-page action reuses approved facts on an existing page; preparation delivers an exact private reviewable brief or source packet only. Classify reuse of verified records in a private evidence packet as existing evidence preparation, even though the packet itself is new. Distinguish this from drafting a new public resource. Explicitly configured initial strategic asset work can fit the same eight-hour engagement when commercially justified; recurring production and external execution remain separately bounded. New resources require identifiable authorized records, methods, rights and Content Development scope; a project count or portal does not establish a dataset. Unverified awards, partnerships and credentials stay owner-dependent. Editorial opportunities need an actual relevant audience, useful contribution and verified submission process before outreach; a mention or self-authored listing is not independent endorsement. Public agreements document contracted scope; invoices document billed scope. Neither establishes completed performance, payment, endorsement, current credential validity or verified outcomes without separate evidence. Preserve permissions, one-day capacity and package boundaries; publication, submissions, outreach, account creation, original-data collection and paid measurement are never implicitly authorized. Distinguish work deliverable now from preparation, owner dependencies and longer-term execution. Do not invent absent content, rights, data, eligibility or future lift.`;
