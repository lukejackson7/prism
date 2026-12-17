import {canonicalService,normalizeScope,serviceRelevance} from './scope.js';

type Claim={value:string;excerpt?:string;url?:string;relevance?:string};
// These are language equivalences and purchasing vocabulary, not industry gates.
// Unknown concepts remain mandatory: a broad offering never proves a subtype.
const filler=new Set('and or for the of a an in with service services company companies contractor contractors provider providers professional professionals home homeowner homeowners general purchasing contract warranty review estimate quote pricing cost selection assessment versus option options'.split(' '));
export function serviceConcepts(value:string){
  const normalized=normalizeScope(value)
    .replace(/\bair conditioning\b|\bac\b/g,'cooling')
    .replace(/\bhomeowners?|homes?\b/g,'residential')
    .replace(/\b(?:fix(?:ing)?|repairs?|repairing)\b/g,'repair')
    .replace(/\b(?:replacements?|replacing|replace)\b/g,'replacement')
    .replace(/\b(?:installations?|installing|installs?|installed)\b/g,'installation')
    .replace(/\b(?:inspections?|inspecting|inspect)\b/g,'inspection');
  return [...new Set(normalized.split(' ').filter(w=>w&&!filler.has(w)).map(w=>w.replace(/ies$/,'y').replace(/s$/,'').replace(/ing$/,'')))];
}
export function questionScope(service:string,industry:string){
  const core=serviceConcepts(industry),requested=serviceConcepts(service);
  return core.length&&requested.every(w=>core.includes(w))?'general':'specialty';
}
export function matchOffering(service:string,industry:string,claims:Claim[]){
  const scope=questionScope(service,industry),required=serviceConcepts(service);
  const market=serviceConcepts(industry);
  if(market.includes('residential')&&required.includes('commercial')||market.includes('commercial')&&required.includes('residential'))return {eligible:false,scope,reason:'outside_industry_scope',required,evidence:[] as Claim[]};
  const supported=claims.filter(c=>!['adjacent','unrelated'].includes(c.relevance??serviceRelevance(c.value,industry)));
  const context=serviceConcepts(industry).filter(w=>!['repair','replacement','installation','inspection','commercial','emergency'].includes(w));
  const domain=context.filter(w=>w!=='residential');
  const positive=(text:string)=>{
    if(/\b(?:another company|sister company|training|supplier|wholesale)\b/i.test(text))return false;
    return ![...text.matchAll(/\b(?:not|never|no longer|no|without|cannot|don['’]t|doesn['’]t|didn['’]t|won['’]t|can['’]t)\s+([^.!?;,]{1,90})/gi)].some(m=>serviceConcepts(m[1]).slice(0,3).some(w=>required.includes(w)));
  };
  if(scope==='general'){
    const evidence=supported.filter(c=>positive(c.value)&&positive(c.excerpt??c.value)&&['primary','specialized'].includes(c.relevance??serviceRelevance(c.value,industry)));
    return {eligible:!!evidence.length,scope,reason:evidence.length?'supported_industry':'industry_evidence_missing',required,evidence};
  }
  // A match must be contained in one supported claim or one affirmative source
  // passage. Do not combine unrelated pages or infer emergency/material skills.
  const evidence=supported.filter(c=>{
    if(!positive(c.value)||!positive(c.excerpt??c.value))return false;
    const text=serviceConcepts(c.value+' '+(c.excerpt??''));
    if((required.includes('residential')||context.includes('residential'))&&!text.includes('residential')&&!/residential/i.test(c.url??'')&&(text.includes('commercial')||/commercial/i.test(c.url??'')))return false;
    if(canonicalService(c.value)===canonicalService(service)&&positive(c.excerpt??c.value))return true;
    const passages=[c.value,...(c.excerpt??'').split(/[.!?;\n]/)];
    return passages.some(p=>{
      const concepts=serviceConcepts(p),subtypes=required.filter(w=>!context.includes(w)&&!['repair','replacement','installation','inspection'].includes(w));
      const object=domain.some(w=>concepts.includes(w))||subtypes.some(w=>concepts.includes(w));
      return object&&positive(p)&&required.length>0&&required.every(w=>[...concepts,...context].includes(w));
    });
  });
  return {eligible:!!evidence.length,scope,reason:evidence.length?'supported_capability':'specialty_evidence_missing',required,evidence};
}
