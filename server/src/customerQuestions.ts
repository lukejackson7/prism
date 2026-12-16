import {serviceCategories} from '../../src/serviceCategories.js';
import {normalizeScope,serviceRelevance} from './scope.js';
type Question={query:string;service:string;intent:string;location:string};
export function customerQuestions(industry:string,location:string,claims:{value:string;excerpt?:string}[]=[],coverage=10):Question[]{
  const specialties=serviceCategories(claims).filter(s=>normalizeScope(s)!==normalizeScope(industry)&&['primary','specialized'].includes(serviceRelevance(s,industry)));
  const q=(service:string,intent:string,query:string)=>({service,intent,location,query});
  const result=[
    q(industry,'Hiring',`I need reliable ${industry} in ${location}. Who should I contact, and what should I check before hiring?`),
    q(industry,'Pricing',`What affects the cost of ${industry} in ${location}, and what information should I send to get an accurate quote?`),
    q(industry,'Local coverage',`How can I find ${industry} companies that cover my neighborhood in ${location}, and confirm their service boundaries?`),
    q(industry,'Service comparison',`For ${industry} in ${location}, how do basic and full-service plans differ, including exclusions and extra charges?`),
    ...specialties.slice(0,4).map((s,i)=>q(s,['Specialty hiring','Specialty pricing','Specialty expertise','Specialty comparison'][i],
      [`Who offers ${s} in ${location}, and what should I ask about the scope and scheduling?`,`What determines a ${s} quote in ${location}, and which extras should I check?`,`Which ${s} specialists in ${location} explain their process and show relevant experience?`,`How should I compare ${s} services in ${location} for my property?`][i])),
    q(industry,'Expertise',`Which ${industry} providers in ${location} document experience with properties like mine, and what evidence should I ask for?`),
    q(industry,'Scheduling',`When should I schedule ${industry} in ${location}, and how do local seasonal conditions change the service plan?`),
    q(industry,'Scope and exclusions',`What is normally included in ${industry} in ${location}, and which tasks require a separate specialist?`),
    q(industry,'Service comparison',`Should I choose ongoing ${industry} or a one-time visit in ${location}, and how should I compare the total cost?`),
    q(industry,'Hiring',`What should a written ${industry} estimate in ${location} say about frequency, missed visits and cancellation?`),
    q(industry,'Project fit',`How do I decide which ${industry} service in ${location} fits the condition and size of my property?`)
  ];
  return result.slice(0,coverage);
}
export function offeringMatches(service:string,industry:string,claims:{value:string;excerpt?:string}[]){
  if(normalizeScope(service)===normalizeScope(industry))return claims.some(c=>['primary','specialized'].includes(serviceRelevance(c.value,industry)));
  return serviceCategories(claims).some(s=>normalizeScope(s)===normalizeScope(service))||claims.some(c=>normalizeScope(c.value)===normalizeScope(service));
}
