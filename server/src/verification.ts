import {createHash} from 'node:crypto';
import {groundAnalysis,sourcePages,materialConflicts} from './optimization.js';
import {sameArea,areaParts,placeMention,geographicRelation,serviceCategory,serviceRelevance,normalizeScope} from './scope.js';
import {parseAnalysis} from './aiResponse.js';
import {one,write} from './intelligenceStore.js';
type Row=Record<string,any>;
export const verificationVersion=3;
export {verificationReasons} from './verificationCodes.js';

export function reevaluateSaved(raw:Row,runId?:number){
  if(!raw.analysis)return raw;
  let source=raw.analysisSource;
  if(!source){const run=runId?one('SELECT answer FROM provider_responses WHERE id=?',runId):raw.analysisFingerprint?one("SELECT s.answer FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.channel='Analysis' AND r.configuration=? AND s.status='analyzed' ORDER BY r.id DESC LIMIT 1",raw.analysisFingerprint):undefined;
    if(run?.answer)try{source=parseAnalysis(run.answer);}catch{} }
  source??=raw.analysis;const incomplete=raw.analysis.warnings?.some((w:string)=>/incomplete/i.test(w));
  raw.analysisSource=source;raw.analysis=groundAnalysis(source,sourcePages(raw));
  if(incomplete)raw.analysis.warnings.push('Provider output was incomplete; supported dimensions retained.');
  return raw;
}
const host=(url:string)=>{try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '';}};
export function supplementMarketEvidence(raw:Row,industry:string,location:string){
  const a=raw.analysis;if(!a)return raw;
  const city=areaParts(location).city;
  const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const coverage=new RegExp('\\b(?:serving|servicing|serves?|service for|throughout|across|provid(?:e|es|ing)[^.!?]{0,65} (?:in|for))[^.!?]{0,100}\\b'+escape(city)+'\\b','i');
  for(const page of sourcePages(raw)){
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
  // Recover verbatim specialties from already extracted service evidence; composite AI labels
  // remain in analysisSource, separate from these literal supported terms.
  for(const c of raw.analysisSource?.services??[]){
    if(typeof c.excerpt!=='string'||!sourcePages(raw).some((p:Row)=>p.url===c.url&&normalizeScope(p.text).includes(normalizeScope(c.excerpt))))continue;
    if(/\b(?:not|no longer|sister company|another company)\b/i.test(c.excerpt))continue;
    for(const m of c.excerpt.matchAll(/\b(?:pool cleaning|pool maintenance|pool equipment repair|weekly pool service|swimming pool service|roof repair|roof replacement|air conditioning|drain cleaning|dental implants|stage lighting|sound reinforcement)\b/gi))
      if(!a.services.some((v:Row)=>normalizeScope(v.value)===normalizeScope(m[0])))a.services.push({value:m[0],url:c.url,excerpt:c.excerpt,confidence:c.confidence==='high'?'high':'medium'});
  }
  return raw;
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
  const services=(a?.services??[]).map((c:Row)=>({...c,category:serviceCategory(c.value)??null,relevance:industry?serviceRelevance(c.value,industry):'primary'}));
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
  if(raw.verification?.reasons?.includes('targeted_verification_no_new_evidence'))reasons.push('targeted_verification_no_new_evidence');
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
export function persistVerification(auditId:number,raw:Row,p:Row,industry:string,location:string){const result=assessVerification(raw,p,industry,location);raw.verification=result;write('UPDATE audits SET findings=? WHERE id=?',JSON.stringify(raw),auditId);return result;}
