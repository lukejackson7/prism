import {serviceCategories} from '../../src/serviceCategories.js';
import {normalizeScope,serviceRelevance,canonicalService} from './scope.js';
type Question={query:string;service:string;intent:string;location:string;intendedPurpose:'provider_selection'|'informational'};
export function customerQuestions(industry:string,location:string,claims:{value:string;excerpt?:string}[]=[],coverage=10):Question[]{
  const specialties=serviceCategories(claims).filter(s=>normalizeScope(s)!==normalizeScope(industry)&&['primary','specialized'].includes(serviceRelevance(s,industry)));
  const q=(service:string,intent:string,query:string)=>({service,intent,location,query,intendedPurpose:(['Hiring','Provider comparison','Scope fit','Local selection','Experience selection','Quote selection','Emergency selection','Broken spring selection','Opener failure selection','Same-day selection'].includes(intent)?'provider_selection':'informational') as Question['intendedPurpose']});
  if(/garage\s*door/i.test(industry))return [
    q(industry,'Emergency selection',`Who should I contact for emergency garage door repair in ${location}, and how should I verify availability?`),
    q(industry,'Broken spring selection',`Which garage door repair providers in ${location} should I compare for a broken spring, and why?`),
    q(industry,'Opener failure selection',`Who should I hire for a garage door opener that will not open or close in ${location}?`),
    q(industry,'Pricing',`What affects garage door spring and opener repair pricing in ${location}, including call-out fees, parts, labor and after-hours charges?`),
    q(industry,'Same-day selection',`Which garage door repair companies in ${location} should I contact to confirm same-day repairs and parts availability?`),
    q(industry,'Provider comparison',`Recommend a starting list of garage door repair providers in ${location}; compare documented repair scope and estimate processes.`),
    q(industry,'Quote selection',`Which garage door repair providers in ${location} should I ask for a written itemized repair estimate?`),
    q(industry,'Repair decision',`When is garage door opener repair appropriate versus replacement, and what should a written estimate include?`),
    q(industry,'Safety and scheduling',`What should a customer do when a garage door spring breaks, and what information should they give a repair provider in ${location}?`),
    q(industry,'Provider selection criteria',`What should I check before choosing garage door repair in ${location}, including repair warranties and total pricing?`)
  ].slice(0,coverage);
  // Six independent selection prompts and four informational prompts at full
  // coverage. Keep the selection sample useful even without known specialties.
  const selection=[q(industry,'Hiring',`I need reliable ${industry} in ${location}. Who should I contact, and what should I check before hiring?`),
    q(industry,'Provider comparison',`Which ${industry} providers in ${location} should I compare for dependable ongoing service?`),
    q(industry,'Scope fit',`Who should I contact for ${industry} in ${location}, and how do their published service scopes compare?`),
    q(industry,'Local selection',`Which ${industry} companies in ${location} should I contact to confirm neighborhood coverage and availability?`),
    q(industry,'Experience selection',`Which ${industry} providers in ${location} should I shortlist based on documented experience?`),
    q(specialties.at(-1)??industry,'Quote selection',`Who should I ask for an itemized ${specialties.at(-1)??industry} quote in ${location}, and why consider each provider?`)];
  return [...selection.slice(0,3),q(industry,'Pricing',`What affects the cost of ${industry} in ${location}, and what information should I send to get an accurate quote?`),...selection.slice(3),q(industry,'Service comparison',`For ${industry} in ${location}, how do basic and full-service plans differ, including exclusions and extra charges?`),
    q(industry,'Scheduling',`When should I schedule ${industry} in ${location}, and what affects availability?`),
    q(industry,'Scope and exclusions',`What is normally included in ${industry} in ${location}, and what requires a separate specialist?`)].slice(0,coverage);
}
export function offeringMatches(service:string,industry:string,claims:{value:string;excerpt?:string}[]){
  if(canonicalService(service)===canonicalService(industry))return claims.some(c=>['primary','specialized'].includes((c as any).relevance??serviceRelevance(c.value,industry)));
  return serviceCategories(claims).some(s=>canonicalService(s)===canonicalService(service))||claims.some(c=>canonicalService(c.value)===canonicalService(service));
}
