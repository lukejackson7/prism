import {recommendationIntent} from '../../src/questionIntent.js';
import {serviceCategories} from '../../src/serviceCategories.js';
import {normalizeScope,serviceRelevance} from './scope.js';
import {matchOffering,questionScope,serviceConcepts} from './serviceMatching.js';
export type Question={query:string;service:string;intent:string;location:string;intendedPurpose:'provider_selection'|'informational'};
// General labels cannot hide a technical requirement in the query. Unknown
// query concepts are deliberately conservative; regenerate locally from safe
// general templates rather than spending on a mislabeled specialty question.
const purchasingLanguage=new Set(serviceConcepts('who what which when where why how can could would should i we you they me my your their it its this that these those is are be have has do does to on at before after about from by need want reliable trusted qualified local near serving recommend recommended recommendations suggest shortlist contact hire hiring compare comparing based documented published experience scope scopes qualifications availability available neighborhood coverage accurate information send get request itemized affects affecting price final exclusions normally included normally included separate specialist specialists check checking confirm confirming consider each explain explanation difference practical options estimate quote warranty warranties workmanship manufacturer cleanup signing contract scheduling schedule time service process customer customers homeowners').join(' ').split(' '));
export function generatedCustomerQuestions(location:string,generated:unknown[],industry=""):Question[]{
  const accepted=generated.flatMap((raw:any)=>{
    if(!raw||typeof raw.query!=='string'||raw.query.length>600||!raw.query.includes('?')||!raw.query.toLowerCase().includes(location.toLowerCase())||typeof raw.service!=='string'||!raw.service.trim()||raw.service.length>150||typeof raw.intent!=='string'||raw.intent.length>100||typeof raw.rationale!=='string'||!raw.rationale.trim())return [];
    if(industry&&['unrelated','adjacent'].includes(serviceRelevance(raw.service,industry)))return [];
    if(industry&&questionScope(raw.service,industry)==='general'){
      const context=serviceConcepts(industry+' '+location);
      if(serviceConcepts(raw.query).some(w=>!context.includes(w)&&!purchasingLanguage.has(w)))return [];
    }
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
  if(accepted.length){
    // Reserve three of six purchasing slots for the whole qualified cohort.
    // This only prepares new campaigns; saved question versions are immutable.
    const general=accepted.filter(q=>q.intendedPurpose==='provider_selection'&&questionScope(q.service,industry)==='general').length;
    let missing=Math.max(0,3-general);
    const baseline=customerQuestions(industry,location,claims,10).filter(q=>q.intendedPurpose==='provider_selection');
    const available=baseline.filter(q=>!accepted.some(a=>a.query.toLowerCase()===q.query.toLowerCase()));
    if(available.length<missing)return customerQuestions(industry,location,claims,coverage);
    const prepared=accepted.map(q=>{
      if(q.intendedPurpose==='provider_selection'&&questionScope(q.service,industry)==='specialty'&&missing>0){missing--;return available.shift()!;}
      return q;
    });
    const generalFirst=prepared.filter(q=>q.intendedPurpose==='provider_selection'&&questionScope(q.service,industry)==='general').slice(0,3);
    return [...generalFirst,...prepared.filter(q=>!generalFirst.includes(q))].slice(0,coverage);
  }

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
  return matchOffering(service,industry,claims).eligible;
}
