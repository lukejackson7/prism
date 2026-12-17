import {recommendationIntent} from '../../src/questionIntent.js';
import {serviceCategories} from '../../src/serviceCategories.js';
import {normalizeScope,serviceRelevance,canonicalService} from './scope.js';
export type Question={query:string;service:string;intent:string;location:string;intendedPurpose:'provider_selection'|'informational'};
export function generatedCustomerQuestions(location:string,generated:unknown[],industry=""):Question[]{
  const accepted=generated.flatMap((raw:any)=>{
    if(!raw||typeof raw.query!=='string'||raw.query.length>600||!raw.query.includes('?')||!raw.query.toLowerCase().includes(location.toLowerCase())||typeof raw.service!=='string'||!raw.service.trim()||raw.service.length>150||typeof raw.intent!=='string'||raw.intent.length>100||typeof raw.rationale!=='string'||!raw.rationale.trim())return [];
    if(industry&&['unrelated','adjacent'].includes(serviceRelevance(raw.service,industry)))return [];
    const intent=recommendationIntent(raw.query);
    if(intent.questionPurpose!==raw.intendedPurpose)return [];
    return [{query:raw.query.trim(),service:raw.service.trim(),intent:raw.intent.trim(),location,intendedPurpose:raw.intendedPurpose} as Question];
  }).filter((q,i,all)=>all.findIndex(v=>v.query.toLowerCase()===q.query.toLowerCase())===i);
  // Require a complete balanced set; partial/invalid output cannot silently
  // change the measurement denominator. Legacy exports use disclosed fallback.
  if(accepted.length===10&&accepted.filter(q=>q.intendedPurpose==='provider_selection').length===6)return accepted;

  return [];
}
export function customerQuestions(industry:string,location:string,claims:{value:string;excerpt?:string}[]=[],coverage=10,generated:unknown[]=[]):Question[]{
  const accepted=generatedCustomerQuestions(location,generated,industry);
  if(accepted.length)return accepted.slice(0,coverage);

  const specialties=serviceCategories(claims).filter(s=>normalizeScope(s)!==normalizeScope(industry)&&['primary','specialized'].includes(serviceRelevance(s,industry)));
  const q=(service:string,intent:string,query:string)=>({service,intent,location,query,intendedPurpose:(['Hiring','Provider comparison','Scope fit','Local selection','Experience selection','Quote selection'].includes(intent)?'provider_selection':'informational') as Question['intendedPurpose']});
  // Six independent selection prompts and four informational prompts at full
  // coverage. Keep the selection sample useful even without known specialties.
  const selection=[q(industry,'Hiring',`I need reliable ${industry} in ${location}. Who should I contact, and what should I check before hiring?`),
    q(industry,'Provider comparison',`Which ${industry} providers in ${location} should I compare based on their documented service scope?`),
    q(industry,'Scope fit',`Who should I contact for ${industry} in ${location}, and how do their published service scopes compare?`),
    q(industry,'Local selection',`Which ${industry} companies in ${location} should I contact to confirm neighborhood coverage and availability?`),
    q(industry,'Experience selection',`Which ${industry} providers in ${location} should I shortlist based on documented experience?`),
    q(specialties.at(-1)??industry,'Quote selection',`Who should I ask for an itemized ${specialties.at(-1)??industry} quote in ${location}, and why consider each provider?`)];
  return [...selection.slice(0,3),q(industry,'Pricing',`What affects the cost of ${industry} in ${location}, and what information should I send to get an accurate quote?`),...selection.slice(3),q(industry,'Service comparison',`For ${industry} in ${location}, what service options and exclusions affect the final price?`),
    q(industry,'Scheduling',`When should I schedule ${industry} in ${location}, and what affects availability?`),
    q(industry,'Scope and exclusions',`What is normally included in ${industry} in ${location}, and what requires a separate specialist?`)].slice(0,coverage);
}
export function offeringMatches(service:string,industry:string,claims:{value:string;excerpt?:string}[]){
  if(canonicalService(service)===canonicalService(industry))return claims.some(c=>['primary','specialized'].includes((c as any).relevance??serviceRelevance(c.value,industry)));
  return serviceCategories(claims).some(s=>canonicalService(s)===canonicalService(service))||claims.some(c=>canonicalService(c.value)===canonicalService(service));
}
