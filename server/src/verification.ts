import {createHash} from 'node:crypto';
import {analysisSchema,groundAnalysis,sourcePages,materialConflicts,optimizationPlan,thirdPartyService} from './optimization.js';
import {sameArea,areaParts,placeMention,geographicRelation,serviceCategory,serviceRelevance,normalizeScope} from './scope.js';
import {parseAnalysis} from './aiResponse.js';
import {one,write,visibilityFor} from './intelligenceStore.js';
import {parse} from './db.js';
import {identityRelationships} from './businessIdentity.js';
type Row=Record<string,any>;
export const verificationVersion=12;
export function companyLabel(value:string){
  return value.split(/\s+(?:(?:is|are|was|provides|offers)\s+(?:a|an|the|locally|family|weekly)\b|brings\b|helps\b)/i)[0].replace(/[.!]+$/,'').trim();
}
const identityKey=(value:string)=>normalizeScope(companyLabel(value).replace(/,?\s+(?:LLC|Inc\.?|Ltd\.?)$/i,''));
export {verificationReasons} from './verificationCodes.js';

export function reevaluateSaved(raw:Row,runId?:number){
  if(!raw.analysis&&!raw.analysisSource&&!runId&&!raw.analysisFingerprint)return raw;
  let source=raw.analysisSource;
  if(runId||!source){const run=runId?one("SELECT answer FROM provider_responses WHERE id=? AND status='analyzed'",runId):raw.analysisFingerprint?one("SELECT s.answer FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.channel='Analysis' AND r.configuration=? AND s.status='analyzed' ORDER BY r.id DESC LIMIT 1",raw.analysisFingerprint):undefined;
    if(run?.answer)try{source=parseAnalysis(run.answer);}catch{} }
  source??=raw.analysis;if(!source)return raw;
  const incomplete=Array.isArray(raw.analysis?.warnings)&&raw.analysis.warnings.some((w:unknown)=>typeof w==='string'&&/incomplete/i.test(w));
  raw.analysisSource=source;raw.analysis=groundAnalysis(source,sourcePages(raw));
  if(incomplete)raw.analysis.warnings.push('Provider output was incomplete; supported dimensions retained.');
  return raw;
}
const host=(url:string)=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}};
export function supplementMarketEvidence(raw:Row,industry:string,location:string){
  // Saved provider output and legacy analyses must pass the same independent
  // validation as fresh output. Rebuild counts from claims, never saved eligibility.
  reevaluateSaved(raw);
  const a=raw.analysis;if(!a)return raw;
  const pages=sourcePages(raw);
  const identityWasRejected=!a.identity;
  const parsedIdentity=analysisSchema.shape.identity.safeParse(raw.analysisSource?.identity);
  const candidateIdentity=parsedIdentity.success?parsedIdentity.data:null;
  if(!a.identity){
    // Repeated official company metadata corroborated by an official title can
    // recover identity even when body extraction omitted a logo-only name.
    const officialPages=pages.filter((p:Row)=>host(p.url)===host(raw.url||pages[0]?.url||''));
    const recovered=officialPages.find((p:Row)=>p.companyName&&identityKey(p.companyName)&&normalizeScope(p.title).includes(identityKey(p.companyName))&&
      officialPages.filter((q:Row)=>normalizeScope(q.companyName)===normalizeScope(p.companyName)).length>=2);
    if(recovered)a.identity={value:recovered.companyName,url:recovered.url,excerpt:recovered.companyName,confidence:'high',evidenceField:'companyName',corroboration:'Official page title and repeated company metadata'};
  }
  if(a.identity)a.identity={...a.identity,value:companyLabel(a.identity.value)};
  if(!a.identity&&candidateIdentity){
    const value=String(candidateIdentity.value).replace(/,?\s+(?:LLC|Inc\.?|Ltd\.?)$/i,'');
    if(value!==candidateIdentity.value&&normalizeScope(candidateIdentity.excerpt).includes(normalizeScope(value))&&pages.some((p:Row)=>p.url===candidateIdentity.url&&normalizeScope(p.text).includes(normalizeScope(candidateIdentity.excerpt))))a.identity={...candidateIdentity,value};
    // Provider labels sometimes append a trade absent from the quoted name.
    // Recover the literal brand only when official metadata and titles agree.
    if(!a.identity){
      const official=pages.filter((p:Row)=>host(p.url)===host(candidateIdentity.url));
      const names=official.map((p:Row)=>p.companyName).filter((name:unknown):name is string=>typeof name==='string'&&name.length>3);
      const literal=names.sort((x:string,y:string)=>x.length-y.length).find((name:string)=>normalizeScope(candidateIdentity.value).startsWith(normalizeScope(name))&&normalizeScope(candidateIdentity.excerpt).includes(normalizeScope(name))&&official.some((p:Row)=>normalizeScope(p.title).includes(normalizeScope(name)))&&official.filter((p:Row)=>normalizeScope(p.companyName).startsWith(normalizeScope(name))).length>=2&&official.some((p:Row)=>p.url===candidateIdentity.url&&normalizeScope(p.text).includes(normalizeScope(candidateIdentity.excerpt))));
      if(literal)a.identity={...candidateIdentity,value:literal,corroboration:'Literal quoted brand corroborated by official titles and repeated metadata'};
    }
  }
  // A rejected label can be recovered from a different, explicit passage on its
  // cited page. Preserve the provider's original claim separately.
  const sourceServices:Row[]=Array.isArray(raw.analysisSource?.services)?raw.analysisSource.services.flatMap((c:unknown)=>{const result=analysisSchema.shape.services.element.safeParse(c);return result.success?[result.data]:[];}):[];
  for(const c of sourceServices){
    if(thirdPartyService(c,a.identity?.value))continue;
    if(a.services.some((v:Row)=>normalizeScope(v.value)===normalizeScope(c.value)))continue;
    for(const page of pages.filter((p:Row)=>p.url===c.url)){
      const passage=(page.text.match(/[^.!?]{1,1200}(?:[.!?]|$)/g)??[]).find((part:string)=>normalizeScope(part).includes(normalizeScope(c.value))&&/\b(?:we|our|offers?|provides?|services include)\b/i.test(part)&&!/\b(?:not|no longer|sister company|another company)\b/i.test(part));
      if(passage)a.services.push({...c,excerpt:passage.trim()});
    }
  }
  const city=areaParts(location).city;
  const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const coverage=new RegExp('\\b(?:serving|servicing|serves?|service for|throughout|across|provid(?:e|es|ing)[^.!?]{0,65} (?:in|for))[^.!?]{0,100}\\b'+escape(city)+'\\b','i');
  for(const page of pages){
    const passages=page.text.match(/[^.!?]{1,1200}(?:[.!?]|$)/g)??[];
    for(const excerpt of passages){
      if(!city&&!a.areas.length){
        const value=excerpt.match(/\b(?:Serving|Servicing|serving|servicing)\s+((?:Greater\s+)?[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*(?:,\s*(?:[A-Z]{2}|[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?))?)/)?.[1];
        if(value&&!/\b(?:Our|All|Residential|Commercial|Customers|Clients)\b/.test(value)&&!/\b(?:not|no longer)\b/i.test(excerpt))a.areas.push({value,url:page.url,excerpt:excerpt.trim(),confidence:'high'});
      }
      if(city&&coverage.test(excerpt)&&!/\b(?:not|no longer|outside|sister company|another company)\b/i.test(excerpt)){
        const mention=placeMention(location,excerpt);const matched=excerpt.match(new RegExp('\\b'+escape(city)+'\\b','i'))?.[0];const label=matched&&mention?.state?matched+' '+mention.state:matched;
        if(label&&sameArea(label,location)&&!a.areas.some((c:Row)=>sameArea(c.value,label)))a.areas.push({value:label,url:page.url,excerpt:excerpt.trim(),confidence:'high'});
      }
    }
  }
  // Recover the shortest literal relevant specialty from attributed passages.
  // Do not multiply confirmed service categories with overlapping n-grams.
  const officialHost=host(raw.url||pages[0]?.url||'');
  const candidates=[...sourceServices,...(identityWasRejected&&a.identity?[a.identity]:[]),
    // A literal specialty in an official service heading is independent evidence
    // when extraction omitted it. Never infer from a domain or industry alone.
    ...pages.filter((p:Row)=>!!officialHost&&host(p.url)===officialHost&&!/\/(?:jobs?|careers?|blog|news|reviews?|testimonials?|employment)(?:[-/]|$)/i.test(new URL(p.url).pathname))
      .flatMap((p:Row)=>[
        ...p.headings.filter(()=>/^(?:\/$|\/(?:services?|plans?|locations?|service-areas?)(?:[-/]|$))/i.test(new URL(p.url).pathname)).map((h:Row)=>({url:p.url,excerpt:h.text,confidence:'high'})),
        // Explicit first-party offering passages can recover omitted claims, even
        // when the provider returned no services. Keep the literal source text.
        ...(p.text.match(/[^.!?]{1,1200}(?:[.!?]|$)/g)??[])
          .filter((s:string)=>/\b(?:we (?:offer|provide|install|repair|service)|our (?:services|team)|offers?|provides?)\b/i.test(s))
          .map((excerpt:string)=>({url:p.url,excerpt,confidence:'high'}))])];
  for(const c of candidates){
    if(thirdPartyService(c,a.identity?.value))continue;
    if(a.services.some((v:Row)=>['primary','specialized'].includes(serviceRelevance(v.value,industry))))break;
    if(typeof c.excerpt!=='string'||!pages.some((p:Row)=>p.url===c.url&&(normalizeScope(p.text).includes(normalizeScope(c.excerpt))||p.headings.some((h:Row)=>h.text===c.excerpt))))continue;
    if(/\b(?:not|no longer|sister company|another company|supplies|supplier|training|school|review|testimonial)\b/i.test(c.excerpt))continue;
    const words=c.excerpt.match(/[\p{L}\p{N}-]+/gu)??[];
    let found=false;
    for(let n=2;n<=5&&!found;n++)for(let i=0;i+n<=words.length;i++){
      const value=words.slice(i,i+n).join(' ');
      if(['primary','specialized'].includes(serviceRelevance(value,industry))&&/\b(?:cleaning|maintenance|repair|services?|conditioning|installation|coaching|consulting|implants|lighting|reinforcement)\b/i.test(value)){
        a.services.push({value,url:c.url,excerpt:c.excerpt,confidence:c.confidence,recoveredFrom:'saved_official_page'});
        a.evidenceValidation.push({field:'services',value,url:c.url,excerpt:c.excerpt,status:'recovered',reason:'Literal relevant offering in saved official page; original provider output retained.'});found=true;break;
      }
    }
  }
  for(const k of ['identity','services','areas']){
    const values=k==='identity'?(a.identity?[a.identity]:[]):a[k];
    a.grounding[k+'After']=values.length;
    a.grounding[k+'HighAfter']=values.filter((c:Row)=>c.confidence==='high').length;
    a.grounding[k+'MediumAfter']=values.filter((c:Row)=>c.confidence==='medium').length;
  }

  return raw;
}
// Customer qualifiers narrow a market independently of its trade. Require saved
// customer or same-page context before accepting a specialty of that trade.
export function groundedIndustryRelation(c:Row,industry:string,analysis:Row,pages:Row[]){
  const direct=serviceRelevance(c.value,industry);
  if(direct!=='unresolved')return direct;
  const segment=/\b(?:residential|commercial|industrial)\b/i.exec(industry)?.[0].toLowerCase();
  const core=industry.replace(/\b(?:residential|commercial|industrial)\b/gi,'').trim();
  const page=pages.find(p=>p.url===c.url);
  const context=[c.excerpt,page?.title,...(page?.headings??[]).map((h:Row)=>h.text),...(analysis.customers??[]).filter((v:Row)=>v.confidence==='high'&&v.url===c.url).map((v:Row)=>v.excerpt)].join(' ');
  const audience=segment==='residential'?/\b(?:residential|homeowners?|homes?|household)\b/i:segment==='commercial'?/\b(?:commercial|businesses|offices|retail)\b/i:/\b(?:industrial|factories|manufacturing)\b/i;
  const contrary=segment&&/\b(?:residential|commercial|industrial)\b/i.test(c.value)&&!audience.test(c.value);
  if(contrary)return direct;
  if(segment&&audience.test(context)&&['primary','specialized'].includes(serviceRelevance(c.value,core)))return 'specialized';
  // Link an unfamiliar specialty heading to the trade on its own saved page.
  const headings=[page?.title,...(page?.headings??[]).map((h:Row)=>h.text)].filter(Boolean);
  if(segment&&audience.test(context)&&headings.some(h=>['primary','specialized'].includes(serviceRelevance(h,core)))&&
    (page?.headings??[]).some((h:Row)=>normalizeScope(h.text)===normalizeScope(c.value))&&!thirdPartyService(c,analysis.identity?.value))return 'specialized';
  // An explicit industry heading on the service's own grounded page links an
  // otherwise unknown specialty to an arbitrary industry, without a name list.
  const heading=[page?.title,...(page?.headings??[]).map((h:Row)=>h.text)].join(' ');
  const industryAt=normalizeScope(c.excerpt).indexOf(normalizeScope(industry));
  const serviceAt=normalizeScope(c.excerpt).indexOf(normalizeScope(c.value));
  const relationship=industryAt>=0&&serviceAt>industryAt&&/\b(?:includes?|consists? of|covers?)\b/i.test(c.excerpt);
  if(relationship&&(' '+normalizeScope(heading)+' ').includes(' '+normalizeScope(industry)+' ')&&!thirdPartyService(c,analysis.identity?.value))return 'specialized';
  return direct;
}
export function assessVerification(raw:Row,p:Row,industry:string,location:string){
  const a=raw.analysis, reasons:string[]=[],counts:Record<string,number>=a?.grounding??{};
  const identity=a?.identity;const identityState=!identity?(counts.identityBefore?'uncertain':'missing'):identity.confidence==='high'?'verified':'supported';
  if(identity?.confidence==='medium')reasons.push('identity_ambiguous');
  if(!identity)reasons.push(counts.identityBefore?'identity_evidence_rejected':'identity_missing');
  const official=!!identity&&host(identity.url)===host(p.website)&&!!host(p.website);
  const conflicts=materialConflicts(a?.conflicts??[]);
  if(conflicts.some((s:string)=>/identit|website|affiliated/i.test(s)))reasons.push('material_identity_conflict');
  if(conflicts.some((s:string)=>!/identit|website|affiliated/i.test(s)))reasons.push('material_scope_conflict');
  const services=(a?.services??[]).map((c:Row)=>{
    const semantic=(a?.industryMatches??[]).find((m:Row)=>normalizeScope(m.industry)===normalizeScope(industry)&&normalizeScope(m.service.value)===normalizeScope(c.value)&&m.service.url===c.url&&m.service.confidence==='high');
    const lexical=industry?groundedIndustryRelation(c,industry,a,sourcePages(raw)):'primary';
    const relation=semantic?.relation;
    // A grounded semantic judgment can resolve unknown vocabulary; explicit role
    // exclusions and unrelated specialties cannot be overridden by a judgment.
    const relevance=relation&&['supplier','adjacent','unrelated'].includes(relation)?(relation==='supplier'?'adjacent':relation):lexical==='unresolved'&&relation==='provider'?'specialized':lexical;
    return {...c,category:serviceCategory(c.value)??null,relevance,semanticEvidence:semantic??null};
  });
  const relevant=services.filter((c:Row)=>['primary','specialized'].includes(c.relevance));
  if(!services.length)reasons.push(counts.servicesBefore?'service_evidence_rejected':'service_missing');
  else if(!relevant.length)reasons.push('industry_relevance_unresolved');
  if(relevant.length&&!relevant.some((c:Row)=>c.confidence==='high'))reasons.push('service_confidence_insufficient');
  const areas=a?.areas??[],matching=areas.filter((c:Row)=>!location||geographicRelation(c.value,location,c.excerpt)!=='unresolved');
  if(!areas.length)reasons.push('geographic_evidence_missing');
  else if(!matching.length)reasons.push('geographic_match_failed');
  else if(!matching.some((c:Row)=>c.confidence==='high'))reasons.push('geographic_confidence_insufficient');
  const physical=(a?.locations??[]).concat(a?.contacts??[]).filter((c:Row)=>/\b(?:office|address|located|based|visit|headquarters)\b|\b\d{1,6} [A-Za-z]+ (?:St|Street|Road|Rd|Ave|Avenue|Blvd)\b/i.test(c.excerpt)&&location&&normalizeScope(c.excerpt).includes(normalizeScope(location).replace(/ [a-z]{2}$/,'')));
  const contradictory=(a?.contradictedAreas??[]).some((c:Row)=>sameArea(c.value,location));
  if(contradictory)reasons.push('material_scope_conflict');
  const geography=contradictory?'contradicted':matching.some((c:Row)=>c.confidence==='high')?'verified':matching.length?'supported':physical.length?'supported_location':areas.length?'unresolved':'uncertain';
  const unrelated=services.length>0&&services.every((c:Row)=>c.relevance==='unrelated');
  const commercial=identityState==='verified'&&official&&relevant.some((c:Row)=>c.confidence==='high')&&geography==='verified'&&!conflicts.length;
  const exploratory=!!identity&&official&&!conflicts.length&&!unrelated&&!contradictory;
  if(a?.warnings?.some((w:string)=>/incomplete/i.test(w))||!a)reasons.push('incomplete_analysis');
  if(!commercial&&raw.verification?.reasons?.includes('targeted_verification_no_new_evidence'))reasons.push('targeted_verification_no_new_evidence');
  return {version:verificationVersion,identity:identityState,officialWebsite:official?'supported':'uncertain',serviceRelevance:relevant.length?'supported':unrelated?'unrelated':'unresolved',geographicRelevance:geography,evidenceQuality:!a?'missing':reasons.includes('incomplete_analysis')?'partial':'grounded',conflictingInformation:conflicts.length?'material':a?.conflicts?.length?'assessment_uncertainties':'none',exploratoryEligible:exploratory,commercialEligible:commercial,observationClass:commercial?'verified':exploratory?'exploratory':'ineligible',reasons,counts,services,physicalLocationEvidence:physical,explicitCoverage:areas};
}
export function evidenceFingerprint(raw:Row){return createHash('sha256').update(JSON.stringify(sourcePages(raw))).digest('hex');}
export function mergeVerificationEvidence(existing:Row,additional:Row){
  const pages=new Map<string,Row>();
  for(const p of existing.pages??[])pages.set(p.url,p);
  const unique=(values:any[])=>[...new Map(values.map(v=>[JSON.stringify(v),v])).values()];
  for(const p of additional.pages??[]){
    const old=pages.get(p.url);if(!old){pages.set(p.url,p);continue;}
    const text=old.text===p.text||String(old.text).includes(String(p.text))?old.text:[old.text,p.text].filter(Boolean).join('\n');
    pages.set(p.url,{...old,text,headings:unique([...(old.headings??[]),...(p.headings??[])]),structuredData:unique([...(old.structuredData??[]),...(p.structuredData??[])]),evidenceVersions:unique([...(old.evidenceVersions??[{text:old.text,observedAt:old.observedAt}]),{text:p.text,observedAt:p.observedAt}])});
  }
  const merged:Row={...existing,pages:[...pages.values()]};return {raw:merged,changed:evidenceFingerprint(merged)!==evidenceFingerprint(existing)};
}
// Every consumer uses the same grounded source and explicit coverage recovery.
// Historical confirmation and saved verification metadata are never evidence.
const verificationCache=new Map<string,{analysis:Row;analysisSource:Row;verification:ReturnType<typeof assessVerification>}>();
export function currentVerification(raw:Row,p:Row,industry:string,location:string){
  const key=createHash('sha256').update(JSON.stringify([verificationVersion,raw.pages,raw.analysisSource??raw.analysis,Array.isArray(raw.analysis?.warnings)&&raw.analysis.warnings.some((w:unknown)=>typeof w==='string'&&/incomplete/i.test(w)),raw.analysisFingerprint,raw.verification?.reasons?.includes('targeted_verification_no_new_evidence'),p.website,industry,location])).digest('hex');
  const saved=verificationCache.get(key);
  if(saved){raw.analysis=structuredClone(saved.analysis);raw.analysisSource=structuredClone(saved.analysisSource);raw.verification=structuredClone(saved.verification);return raw.verification as ReturnType<typeof assessVerification>;}
  supplementMarketEvidence(raw,industry,location);
  const result=assessVerification(raw,p,industry,location);raw.verification=result;
  if(verificationCache.size>=300)verificationCache.delete(verificationCache.keys().next().value!);
  verificationCache.set(key,{analysis:structuredClone(raw.analysis),analysisSource:structuredClone(raw.analysisSource),verification:structuredClone(result)});return result;
}
export function persistVerification(auditId:number,raw:Row,p:Row,industry:string,location:string){const result=currentVerification(raw,p,industry,location);const value=JSON.stringify(raw);if(one('SELECT findings FROM audits WHERE id=?',auditId)?.findings!==value)write('UPDATE audits SET findings=? WHERE id=?',value,auditId);return result;}

// Research campaigns retain their paid responses; only current membership changes.
// Supplemental capabilities do not change verification. They are literal saved
// official service headings or affirmative first-party offering passages, used
// only to test a question's narrower requirements without buying another call.
export function savedCapabilityEvidence(raw:Row,website:string){
  return sourcePages(raw).filter((p:Row)=>host(p.url)===host(website)&&! /\/(?:blog|news|author|tag|category|reviews?|testimonials?|careers?|jobs?)(?:[-/]|$)/i.test(new URL(p.url).pathname)).flatMap((p:Row)=>{
    const headings=(p.headings??[]).map((h:Row)=>h.text).filter((s:unknown)=>typeof s==='string'&&s.length<=200&&!/[?]|^(?:how|why|when|what|is |do |does |factors|tips|benefits)/i.test(s));
    const passages=(p.text.match(/[^.!?\n]{1,1200}(?:[.!?]|$)/g)??[]).filter((s:string)=>/\b(?:we (?:offer|provide|install|repair|replace|inspect)|our (?:services|team)|services include)\b/i.test(s));
    return [...headings,...passages].filter((s:string)=>!thirdPartyService({value:s,excerpt:s},raw.analysis?.identity?.value)).map((s:string)=>({value:s,excerpt:s,url:p.url,recoveredFrom:'saved_official_capability'}));
  });
}
const campaignVerificationCache=new Map<string,{signature:string;verification:ReturnType<typeof currentVerification>&{capabilityEvidence:Row[]};revision?:string;result?:Row}>();
export function researchVerification(prospectId:number,campaignId:number){
  const key=prospectId+':'+campaignId,cached=campaignVerificationCache.get(key);
  // Without initialized revision tables, retain the original content-based check.
  let revision:string|undefined;
  try{revision=JSON.stringify([one('SELECT revision FROM research_revision WHERE id=1')!.revision,one('SELECT revision FROM visibility_revision WHERE id=1')!.revision]);}catch{}
  if(revision!==undefined&&cached?.revision===revision&&cached.result)return {...cached.result};
  const link=one('SELECT value FROM settings WHERE key=?','research.verificationCampaign.'+campaignId)??one('SELECT value FROM settings WHERE key=?','research.marketCampaign.'+campaignId);
  const saved=link?one('SELECT value FROM settings WHERE key=?','research.operation.'+link.value):one("SELECT s.value FROM settings s,json_each(s.value,'$.groups') g WHERE s.key LIKE 'research.operation.%' AND json_extract(g.value,'$.campaignId')=? LIMIT 1",campaignId);
  if(!saved&&!link)return undefined; // Independent non-research campaigns retain their existing scope rules.
  if(!saved)return {commercialEligible:false,measurementEligible:false};
  const op=JSON.parse(saved.value),item=op.items.find((i:Row)=>i.id===prospectId);
  if(!item)return {commercialEligible:false,measurementEligible:false};
  const p=one('SELECT * FROM prospects WHERE id=?',prospectId)??{};
  // A prepared repeat inherits only the original cohort, without joining the
  // autonomous operation's groups (which would queue unwanted paid searches).
  const parent=one('SELECT value FROM settings WHERE key=?','phase2.parentCampaign.'+campaignId);
  const parentCampaign=parent?Number(parent.value):campaignId;
  const parentOwner=parent?(one('SELECT value FROM settings WHERE key=?','research.marketCampaign.'+parentCampaign)??one('SELECT value FROM settings WHERE key=?','research.verificationCampaign.'+parentCampaign)):link;
  const scopedCampaign=parent&&(!parentOwner||parentOwner.value===link?.value)?parentCampaign:campaignId;
  const measurementEligible=!!item.confirmed&&op.groups.some((g:Row)=>g.campaignId===scopedCampaign&&(g.prospectIds?g.prospectIds.includes(prospectId):p.market_id===g.marketId));
  const findings=one('SELECT findings FROM audits WHERE id=?',item.auditId??0)?.findings??'{}';
  const signature=createHash('sha256').update(findings).update(JSON.stringify([p.website,op.verificationIndustry||op.industry||p.industry||'',op.location||p.location||''])).digest('hex');
  if(cached?.signature===signature){
    const result={...cached.verification,requestedIndustry:op.verificationIndustry||op.industry||p.industry,measurementEligible:measurementEligible&&cached.verification.commercialEligible};
    cached.revision=revision;cached.result=result;return result;
  }
  const raw=parse<Row>(findings,{});
  const verification={...currentVerification(raw,p,op.verificationIndustry||op.industry||p.industry||'',op.location||p.location||''),capabilityEvidence:savedCapabilityEvidence(raw,p.website)};
  if(campaignVerificationCache.size>=300)campaignVerificationCache.delete(campaignVerificationCache.keys().next().value!);
  const result={...verification,requestedIndustry:op.verificationIndustry||op.industry||p.industry,measurementEligible:measurementEligible&&verification.commercialEligible};
  campaignVerificationCache.set(key,{signature,verification,revision,result});return result;
}

export function reconcileVerification(op:Row,options:{plans?:boolean}={}){
  let changed=false;
  const relationships=identityRelationships(op.items.map((item:Row)=>{const p=one('SELECT * FROM prospects WHERE id=?',item.id)??{};const raw=parse<Row>(one('SELECT findings FROM audits WHERE id=?',item.auditId??0)?.findings??'{}',{});return {id:item.id,name:p.business_name??'',website:p.website??'',pages:raw.pages};}));
  op.identityRelationships=relationships;
  for(const item of op.items){
    try{
    const p=one('SELECT * FROM prospects WHERE id=?',item.id)??{};
    const audit=one('SELECT findings FROM audits WHERE id=?',item.auditId??0);
    const raw=parse<Row>(audit?.findings??'{}',{});
    const v=audit?persistVerification(item.auditId,raw,p,op.verificationIndustry||op.industry||p.industry||'',op.location||p.location||''):currentVerification(raw,p,op.verificationIndustry||op.industry,op.location);
    if(relationships.some(r=>r.businessId===item.id&&r.status==='confirmed_duplicate')){if(item.confirmed){item.confirmed=false;changed=true;}continue;}
    if(v.commercialEligible)write("UPDATE research_tasks SET state='complete',error=NULL,finished_at=coalesce(finished_at,CURRENT_TIMESTAMP) WHERE operation_id=? AND task_key=? AND state<>'complete'",op.id,'verification:'+item.id);
    if(v.identity==='verified'&&v.officialWebsite==='supported'&&raw.analysis?.identity?.value){
      const name=companyLabel(raw.analysis.identity.value);
      if(name&&name!==p.business_name){
        const aliases=[...new Set([...parse<string[]>(p.aliases??'[]',[]),p.business_name])];
        write('UPDATE prospects SET business_name=?,aliases=? WHERE id=?',name,JSON.stringify(aliases),item.id);changed=true;
      }
    }
    if(!item.confirmed&&v.commercialEligible&&op.kind==='find'&&op.authorization&&op.groups.length){
      item.confirmed=true;item.error=undefined;changed=true;
      for(const g of op.groups){
        g.prospectIds??=[];if(!g.prospectIds.includes(item.id))g.prospectIds.push(item.id);
        write('INSERT INTO prospect_market_scopes VALUES(?,?,?,?) ON CONFLICT(prospect_id,market_id) DO UPDATE SET location=excluded.location,services=excluded.services',item.id,g.marketId,op.location,JSON.stringify([op.industry]));
      }
    }
    if(item.confirmed&&!v.commercialEligible){item.verificationReconciled={at:new Date().toISOString(),reasons:v.reasons};item.confirmed=false;changed=true;}
    }catch(error){item.error=(error as Error).message;item.confirmed=false;changed=true;}
  }
  for(const g of op.groups){
    const members=(g.prospectIds??op.items.filter((i:Row)=>one('SELECT market_id FROM prospects WHERE id=?',i.id)?.market_id===g.marketId).map((i:Row)=>i.id)).filter((id:number)=>op.items.some((i:Row)=>i.id===id&&i.confirmed));
    if(JSON.stringify(g.prospectIds)!==JSON.stringify(members)){g.prospectIds=members;changed=true;}
  }
  if(changed){
    if(op.phase==='complete'&&op.items.filter((i:Row)=>i.confirmed).length<(op.kind==='find'?(op.count??10):1))op.phase='partially_complete';
    write('UPDATE settings SET value=? WHERE key=?',JSON.stringify(op),'research.operation.'+op.id);
    const cache=new Map<string,any>();
    for(const item of options.plans===false?[]:op.items){
      try{
      const audit=one('SELECT findings FROM audits WHERE id=?',item.auditId??0);
      if(!audit)continue;
      const group=op.groups.find((g:Row)=>g.prospectIds?.includes(item.id));
      const visibility=item.confirmed&&group?visibilityFor(item.id,group.campaignId,cache):undefined;
      write('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)','research.plan.'+op.id+'.'+item.id,JSON.stringify(optimizationPlan(parse<Row>(audit.findings,{}),visibility)));
      }catch(error){item.error=(error as Error).message;}
    }
  }
  return changed;
}
