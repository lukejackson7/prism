import {createHash} from 'node:crypto';
import type {Question} from './customerQuestions.js';
import {matchOffering,questionScope} from './serviceMatching.js';
import {normalizeScope,sameArea} from './scope.js';

type Claim={value:string;url?:string;excerpt?:string};
export type PurchasingIntent={version:1;panel:'core'|'specialty';decisionKey:string;requirements:string[];demandBasis:string};
export type PurchasingQuestion=Question&{purchasing?:PurchasingIntent};
const key=(s:string)=>createHash('sha256').update(normalizeScope(s)).digest('hex').slice(0,16);

// Local allocation replaces redundant slots; it never adds requests, generates
// demand estimates, or edits a previously measured prompt version.
export function allocatePurchasingQuestions(industry:string,location:string,questions:Question[],cohort:{id:number;services:Claim[]}[]){
  const candidates=[...new Map(cohort.flatMap(b=>b.services).filter(c=>c.url&&c.excerpt&&c.value.length<=150&&questionScope(c.value,industry)==='specialty')
    .map(c=>[normalizeScope(c.value),c])).values()];
  const supported=candidates.filter(c=>cohort.some(b=>matchOffering(c.value,industry,b.services).eligible))
    .sort((a,b)=>Number(/repair|diagnos|emergency/i.test(b.value))-Number(/repair|diagnos|emergency/i.test(a.value))||a.value.localeCompare(b.value)).slice(0,2);
  const result:PurchasingQuestion[]=questions.map(q=>({...q,purchasing:{version:1,panel:questionScope(q.service,industry)==='specialty'?'specialty':'core',decisionKey:key(q.query),requirements:[q.service],demandBasis:'Existing purchasing question; demand volume unknown.'}}));
  // Keep four selection anchors, replacing the overlapping scope comparison and
  // final quote slot. A specialty supported by one business remains useful.
  const selection=result.map((q,i)=>q.intendedPurpose==='provider_selection'?i:-1).filter(i=>i>=0);
  const general=selection.filter(i=>result[i].purchasing?.panel==='core'),specialty=selection.length-general.length;
  const slots=[...new Set([selection[2],selection[5],...general.slice().reverse()])].filter((i):i is number=>i!==undefined&&general.includes(i));
  const replacements=Math.max(0,Math.min(2-specialty,general.length-4));
  supported.filter(c=>!result.some(q=>q.purchasing?.panel==='specialty'&&normalizeScope(q.service)===normalizeScope(c.value))).slice(0,replacements).forEach((c,i)=>{
    const subject=`${c.value} (${industry})`;
    const query=i===0&&/repair|diagnos/i.test(c.value)?`For ${subject} in ${location}, which providers should I contact about a failure, and what diagnostic or service-call terms should I confirm?`:
      `For ${subject} in ${location}, who should I ask for an itemized quote, including property eligibility, scheduling limits and exclusions?`;
    result[slots[i]]={service:c.value,location,intent:i===0?'Equipment failure selection':'Specialty purchase conditions',query,intendedPurpose:'provider_selection',
      purchasing:{version:1,panel:'specialty',decisionKey:key(c.value+' '+location),requirements:[c.value],demandBasis:'Documented service capability; purchasing scenario is a research proxy, not measured demand.'}};
  });
  return {version:1 as const,questions:result,allocation:{total:result.length,core:result.filter(q=>q.purchasing?.panel==='core').length,specialty:result.filter(q=>q.purchasing?.panel==='specialty').length},
    limitation:'Existing campaign versions remain historical baselines. Specialty questions start separate baselines within the same authorized question count.'};
}

export function purchasingEligibility(industry:string,location:string,services:Claim[],question:{service:string;location:string;purchasing?:PurchasingIntent}){
  if(!sameArea(location,question.location))return {state:'ineligible' as const,evidence:[],reason:'Outside documented geographic scope'};
  const required=question.purchasing?.requirements??[question.service];
  const matches=required.map(service=>matchOffering(service,industry,services));
  const evidence=matches.flatMap(m=>m.evidence);
  return {state:matches.every(m=>m.eligible)?'eligible' as const:'unknown' as const,evidence,
    reason:matches.every(m=>m.eligible)?'Required capability and geography supported':'Required specialty is not established; do not score as an omission'};
}
