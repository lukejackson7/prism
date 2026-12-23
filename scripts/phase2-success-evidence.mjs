// Offline, manually adjudicated bounded panel. Never imports application/DB code.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const path='output/visibility-strategy-audit/answer-ledger.json';
const bytes=readFileSync(path),ledger=JSON.parse(bytes);
const hvac=Array.from({length:12},(_,i)=>681+i);
// S = candidate to compare/contact (not quality endorsement); N = neutral;
// A = no attributable business in answer prose. Labels from full-answer review,
// NOT from host frequency or the application's stored/derived classifications.
const targets=[
 {name:"Stan's",host:'stansac.com',ids:hvac,labels:'SSAAASASAASS',note:'688 uses a need-labelled entry. 682 combines two businesses in prose; resolve separately.'},
 {name:'Houk Air Conditioning',host:'houkac.com',ids:hvac,labels:'AASAASASSAAA',note:'Residential emphasis; published availability is conditional.'},
 {name:'Elite Air Conditioning & Plumbing',host:'eliteaustinac.com',ids:hvac,labels:'ASSAASAS S ASA'.replaceAll(' ',''),note:'683 is commercial-only conditional selection. Do not score it as residential eligibility.'},
 {name:'ABA Heating & Cooling',host:'abaaustin.com',ids:hvac,labels:'SAAASASAASAA',note:'This panel is OpenAI-only for ABA; separately reviewed Claude 665/667/669/671 also select it.'},
 {name:'Air Conditioning Specialists',host:'aircondspecialists.com',ids:hvac,labels:'AASASASAAAAA',note:'Selections in this panel are OpenAI-only; commercial specialties are actual scope differences.'},
 {name:'Service Wizard',host:'servicewizardac.com',ids:hvac,labels:'ASAAASASAASS',note:'Claude-only in this panel; self-reported ratings and conflicting ages require caution.'},
 {name:'Resilience',host:'resiliencehvac.com',ids:hvac,labels:'AAAAAAAAAAAA',note:'Broad HVAC eligibility only. Existing Forbes representation is a separately dated saved source check.'},
 {name:'Strategic Air',host:'strategicairservices.com',ids:hvac,labels:'AAAAAAAAAAAA',note:'Audit 650 omitted already-linked request/coverage pages. No demonstrated website absence.'},
 {name:'ATX Clima',host:'atxclima.com',ids:hvac,labels:'AAAAAAAAAAAA',note:'Distinct from ATX Heating & Air Conditioning; audit 671 has 23 service areas and populated offers.'},
 ...[['Hill Country Pools','hillcountrypoolsaustin.com','SSSSSSSS'],['Blue Premier Pools','bluepremierpools.com','AAAAAAAA']].map(([name,host,labels])=>({name,host,labels,ids:[543,550,587,588,593,595,647,650],note:'Selected eight-answer panel, not all pool answers. 647/650 are one identical equipment-failure intent across two providers. Construction belongs to the separately described sister company, not an inferred cleaning-business capability.'})),
];
for(const t of targets)if(t.ids.length!==t.labels.length)throw Error('Label length: '+t.name);
const records=targets.map(t=>({...t,observations:t.ids.map((id,i)=>{
 const r=ledger.find(r=>r.id===id);if(!r||r.status!=='confirmed')throw Error('Missing answer '+id);
 return {responseId:id,label:t.labels[i],provider:r.provider,model:r.model,campaignId:r.campaignId,date:r.date,query:r.query,intent:r.intent,
  answerArtifact:path+'#response='+id,answerSha256:createHash('sha256').update(r.answer).digest('hex'),
  references:[...new Set([...(r.storedCitations??[]),...(r.inlineUrls??[])])],
  // Navigational aid only; a full answer is required for selection context.
  hostPassages:r.answer.split(/\r?\n/).filter(line=>line.toLowerCase().includes(t.host))};
 })}));
writeFileSync('docs/visibility-interventions/phase2-evidence.json',JSON.stringify({date:'2026-12-23',method:'Single-reviewer full-answer adjudication; no independent second reviewer. Bounded purposive sample. S includes comparison shortlist; no effect estimate. References and host passages do not prove citation entailment or independence.',source:{path,sha256:createHash('sha256').update(bytes).digest('hex')},records},null,2)+'\n');
console.log('Wrote bounded evidence panel:',records.length,'businesses;',records.reduce((n,r)=>n+r.observations.length,0),'business-answer labels. No network or database access.');
