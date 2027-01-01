import {compareEcosystemClaims} from './ecosystemClaims.js';
import {sourceRelevance} from './ecosystemResearch.js';
type Row=Record<string,any>;
const record=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
/** Read historical sidecars without inventing evidence or changing valid source bytes. */
export function ecosystemEvidence(value:unknown,raw?:Row):Row {
 const e=record(value)?value:{};
 const source=(s:unknown)=>record(s)&&typeof s.url==='string'&&Array.isArray(s.passages)&&s.passages.every((p:unknown)=>record(p)&&typeof p.url==='string'&&typeof p.excerpt==='string');
 const claim=(c:unknown)=>record(c)&&typeof c.id==='string'&&typeof c.url==='string'&&typeof c.value==='string'&&typeof c.excerpt==='string';
 const comparison=(c:unknown)=>record(c)&&typeof c.id==='string'&&typeof c.field==='string'&&claim(c.external)&&Array.isArray(c.official)&&c.official.every(claim);
 const sourcesValid=Array.isArray(e.sources)&&e.sources.every(source);
 const comparisonsValid=record(e.claims)&&Array.isArray(e.claims.comparisons)&&e.claims.comparisons.every(comparison);
 const sources=Array.isArray(e.sources)?e.sources.filter(source):[];
 const relevanceContext=raw?{...raw,ecosystemResearch:{...raw.ecosystemResearch,pendingFindings:e.pendingFindings??[]}}:undefined;
 const admitted=relevanceContext?sources.filter(s=>sourceRelevance(relevanceContext,s).eligible):sources;
 const corrected=raw?compareEcosystemClaims(raw,admitted):undefined;
 // Reinterpret original saved passages on read. Stale claim IDs cannot authorize edits.
 return {...e,sources,admittedSources:raw?admitted:e.admittedSources,rejectedSources:relevanceContext?sources.filter(s=>!sourceRelevance(relevanceContext,s).eligible).map(s=>({url:s.url,reason:sourceRelevance(relevanceContext,s).reason})):e.rejectedSources,
  reviews:Array.isArray(e.reviews)?e.reviews.filter(record):[],
  dispatchCoverage:Array.isArray(e.dispatchCoverage)?e.dispatchCoverage.filter(record):[],
  officialPages:Array.isArray(e.officialPages)?e.officialPages.filter(record):[],
  claims:corrected??(record(e.claims)?{...e.claims,comparisons:Array.isArray(e.claims.comparisons)?e.claims.comparisons.filter(comparison):[],limitations:Array.isArray(e.claims.limitations)?e.claims.limitations.filter((v:unknown)=>typeof v==='string'):[]}: {comparisons:[],limitations:[]}),
  contractValid:e.contractValid!==false&&sourcesValid&&comparisonsValid&&typeof e.sourceHash==='string'&&Number.isFinite(Date.parse(e.expiresAt))&&record(e.claims)&&Array.isArray(e.claims.comparisons)};
}
export function ecosystemEvidenceCurrent(e:Row,sourceHash:string){
 return e.contractValid===true&&e.sourceHash===sourceHash&&Date.parse(e.expiresAt)>Date.now();
}
