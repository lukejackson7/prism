const clean=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const serviceAreaEvidence=(excerpt:string)=>/\bservice\s*(?:areas?|coverage)|\b(serv(?:e[sd]?|ing|icing|ice for)|coverage|throughout|across|available in|work(?:ing)? in|projects? in|deliver(?:y|ing)? (?:to|in))\b/i.test(excerpt);
export const physicalAddress=(excerpt:string)=>excerpt.match(/\b\d{1,6}\s+[A-Za-z0-9 .'-]{2,65}\b(?:Road|Rd|Street|St|Avenue|Ave|Boulevard|Blvd|Drive|Dr|Lane|Ln|Court|Ct)\b(?:,?\s+(?:Ste|Suite|Unit)\s+[A-Z0-9-]+)?[,]?\s+[A-Za-z ]{2,40},?\s+[A-Z]{2}\s+\d{5}(?:-\d{4})?\b/i)?.[0];
const states:Record<string,string>={alabama:'al',alaska:'ak',arizona:'az',arkansas:'ar',california:'ca',colorado:'co',connecticut:'ct',delaware:'de',florida:'fl',georgia:'ga',hawaii:'hi',idaho:'id',illinois:'il',indiana:'in',iowa:'ia',kansas:'ks',kentucky:'ky',louisiana:'la',maine:'me',maryland:'md',massachusetts:'ma',michigan:'mi',minnesota:'mn',mississippi:'ms',missouri:'mo',montana:'mt',nebraska:'ne',nevada:'nv','new hampshire':'nh','new jersey':'nj','new mexico':'nm','new york':'ny','north carolina':'nc','north dakota':'nd',ohio:'oh',oklahoma:'ok',oregon:'or',pennsylvania:'pa','rhode island':'ri','south carolina':'sc','south dakota':'sd',tennessee:'tn',texas:'tx',utah:'ut',vermont:'vt',virginia:'va',washington:'wa','west virginia':'wv',wisconsin:'wi',wyoming:'wy','district of columbia':'dc'};
const stateNames=new RegExp('\\b('+Object.keys(states).sort((a,b)=>b.length-a.length).join('|')+')$');
const stateSuffix=new RegExp(' ('+Object.values(states).join('|')+')$');
export function normalizeScope(value:string){
  return clean(value).replace(stateNames,name=>states[name]).replace(/\broofing repairs?\b|\broof repairs\b/g,'roof repair')
    .replace(/\broofing replacement\b/g,'roof replacement').replace(/\bhvac\b/g,'heating and cooling')
    .replace(/\b(?:live |audiovisual )event production(?: services)?\b/g,'event production')
    .replace(/\belectricians?\b|\belectric\b/g,'electrical')
    .replace(/\bsaint\b/g,'st').replace(/\btexas\b/g,'tx').replace(/\billinois\b/g,'il').replace(/ services$/,'');
}
// Geographic descriptors identify the named market, not every surrounding municipality.
export function areaParts(value:string){
  const normalized=normalizeScope(value).replace(/\b(?:greater|metropolitan area|metro area|metropolitan|metro|and (?:its )?surrounding (?:areas|communities)|area|region)\b/g,' ').replace(/\s+/g,' ').trim();
  const state=normalized.match(stateSuffix)?.[0].trim();
  return {city:normalized.replace(stateSuffix,''),state};
}
export function sameArea(a:string,b:string){
  const x=areaParts(a),y=areaParts(b);
  return !!x.city&&x.city===y.city&&(!x.state||!y.state||x.state===y.state);
}
// Resolve only the explicitly named place and its optional state qualifier.
export function placeMention(value:string,excerpt:string){
  const place=areaParts(value),source=clean(excerpt).replace(/\bsaint\b/g,'st');
  const escaped=place.city.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  if(!escaped)return undefined;
  const match=source.match(new RegExp('(?:^| )('+escaped+')(?: ('+[...Object.keys(states).sort((a,b)=>b.length-a.length),...Object.values(states)].join('|')+'))?(?= |$)'));
  if(!match)return undefined;return {city:place.city,state:match[2]?(states[match[2]]??match[2]):undefined};
}
export function supportedPlaceLabel(value:string,excerpt:string){const place=areaParts(value),mention=placeMention(value,excerpt);return !!mention&&(!place.state||!mention.state||place.state===mention.state);}
export function geographicRelation(area:string,market:string,excerpt:string){
  if(sameArea(area,market))return 'equivalent';
  const requested=areaParts(market),region=normalizeScope(area);
  if(requested.state&&region===requested.state&&/\b(?:statewide|all of|entire state|throughout|across)\b/i.test(excerpt))return 'explicit_statewide_coverage';
  return 'unresolved';
}
// Legacy vocabulary equivalences supplement open vocabulary and grounded semantic
// judgments. They are compatibility hints, never an exhaustive industry gate.
const vocabulary:Record<string,RegExp>={
  'lawn care':/\b(?:lawn|mowing|edging|fertiliz\w*|weed control|aeration|landscape maintenance)\b/,
  'pool care':/\b(?:pool (?:care|cleaning|maintenance|service|equipment|filter|water|brushing|chemical|repair|pump|heater|drain|renovat|construction|building|supplies|school)\w*|swimming pool|saltwater pool|green pool recovery)\b/,
  'roofing':/\b(?:roof(?:ing)?|shingle|re roofing)\b/,
  'heating and cooling':/\b(?:heating|cooling|air conditioning|furnace|heat pump|hvac)\b/,
  'event production':/\b(?:event production|audio visual|audiovisual|av rental|stage lighting|sound reinforcement|live sound)\b/,
  'dentistry':/\b(?:dentist|dentistry|dental|orthodontic|endodontic|periodontic)\b/,
  'plumbing':/\b(?:plumbing|plumber|drain cleaning|water heater|sewer repair)\b/
};
export function serviceCategory(value:string){const n=normalizeScope(value);return Object.keys(vocabulary).find(k=>vocabulary[k].test(n));}
// Canonicalize equivalent offerings, never all specialties in an industry.
// Open vocabulary still uses grounded industryMatches for semantic judgments.
export function canonicalService(value:string){
  const n=normalizeScope(value);
  if(/\bpool\b/.test(n)&&/\b(?:maintenance|cleaning|care|service)\b/.test(n)&&
    !/\b(?:repair|equipment|filter|construction|building|renovation|inspections?|supplies|supplier|distributor|wholesale|training|school|manufacturer|delivery|green|one time)\b/.test(n))return /\bcommercial\b/.test(n)?'commercial recurring pool care':'recurring pool care';
  return n;
}
export function serviceRelevance(service:string,industry:string):'primary'|'specialized'|'adjacent'|'unrelated'|'unresolved'{
  const a=normalizeScope(service),b=normalizeScope(industry);if(!a||!b)return 'unresolved';
  // Role exclusions precede equality: a supplier is not a service provider.
  if(/\b(?:supplies|supplier|distributor|wholesale|training|school|manufacturer)\b/.test(a))return 'adjacent';
  if(a===b)return 'primary';
  if(canonicalService(a)===canonicalService(b))return 'specialized';
  if(canonicalService(a)==='commercial recurring pool care'&&canonicalService(b)==='recurring pool care')return 'specialized';
  const x=serviceCategory(a),y=serviceCategory(b);
  if(x&&y&&x!==y)return 'unrelated';
  if(x&&x===y){
    if(/\b(?:construction|building|remodel)\b/.test(a)&&y==='pool care'&&/\b(?:care|cleaning|maintenance|service)\b/.test(b))return 'adjacent';
    // A broad industry accepts specialties. A requested specialty still needs
    // its own evidence; family membership cannot prove a narrower scope.
    const industryCore=b.replace(/\b(?:contractors?|companies|company|providers?|professionals?)\b/g,'').replace(/\s+/g,' ').trim();
    if(industryCore===y||/^(?:dentist|dental|plumber|roof|pool service)$/.test(industryCore))return 'specialized';
  }
  // Whole multiword category inclusion is acceptable; a shared generic word is not.
  if(b.split(' ').length>1&&(' '+a+' ').includes(' '+b+' '))return 'specialized';
  // Open vocabulary matching: require every distinctive industry concept.
  // Generic words alone (care, service, solutions) cannot establish relevance.
  const concepts=(value:string)=>value.split(' ').filter(w=>!['and','for','the','of','service','services','care','company','companies','provider','providers','professional','contractor','contractors'].includes(w)).map(w=>w.replace(/ies$/,'y').replace(/s$/,''));
  const requested=concepts(b),offered=concepts(a);
  if(requested.length&&requested.every(w=>offered.includes(w)))return 'specialized';
  return 'unresolved';
}
export function relevantService(service:string,industry:string){return ['primary','specialized'].includes(serviceRelevance(service,industry));}
