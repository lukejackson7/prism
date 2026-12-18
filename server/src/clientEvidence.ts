import {publicUrl,sampleMetrics,type Assessment} from './commercialReport.js';
import {sourceKey} from './recommendationQuality.js';

const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
type Evidence={url:string;excerpt:string};
type VerifiedComparison=Record<string,any>&{name:string;target:Evidence[];competitor:Evidence[]};
const validEvidence=(items:Evidence[]|undefined)=> (items??[]).filter(e=>publicUrl(e.url)&&e.excerpt?.trim());
const compact=(s:string,max=240)=>{const text=s.replace(/https?:\/\/\S+/g,'').replace(/\s+/g,' ').trim();return text.length<=max?text:text.slice(0,max).replace(/\s+\S*$/,'')+'…';};
const topic=(c:VerifiedComparison)=>{
  const text=c.competitor.map(e=>e.excerpt).join(' ');
  const topics=[[/\bquot|estimat|pric|fees?\b/i,'quote or pricing information'],[/coverage|service area|serving|serve|throughout/i,'service coverage'],[/warranty|workmanship guarantee/i,'warranty terms'],[/credentials|licen[cs]|certif|insurance/i,'business credentials'],[/includ|scope|treatment|production|lighting|sound/i,'service scope'],[/schedul|availab|same.day|24.hour/i,'availability'] ] as const;
  return topics.filter(([pattern])=>pattern.test(text)).slice(0,2).map(([,label])=>label).join(' and ')||'the services described on its reviewed page';
};
function comparisonSummary(c:VerifiedComparison){
  const labels:Record<string,string>={estimate:'quote and scope approval steps',pricing:'service charges','same-day':'same-day availability',emergency:'emergency availability',warranty:'warranty terms'};
  const label=labels[c.feature];
  if(label)return `The competitor explains ${label}. ${c.missingDetails?.length?'The assessed pages do not resolve the same details: '+c.missingDetails.join(', ')+'.':'Comparable detail could not be verified in the assessed pages.'} Confirm the applicable terms with the owner, then explain them where customers enquire.`;
  const differences:Record<string,string>={locations:'The assessed pages need a consistent explanation of where service is available.',clarity:'The assessed service information needs clearer organization for customers.',expertise:'The assessed credentials need verification before more specific claims can be published.','identity-consistency':'The assessed business statements need reconciliation before publication.'};
  return `The competitor documents ${topic(c)}. ${differences[c.key]??compact(c.problem,220)} Opportunity: clarify the relevant information using owner-confirmed facts.`;
}

export function verifiedComparisons(a:Assessment):VerifiedComparison[]{
  const m=sampleMetrics(a.samples);
  return (a.competitorMetrics??[]).filter(c=>c.name.trim().toLowerCase()!==a.business.trim().toLowerCase()&&c.comparableRecommendations===true&&c.count===m.count&&(c.recommendationDenominator??c.count)===m.recommendationDenominator&&Number.isInteger(c.recommendations)&&c.recommendations>0&&c.recommendations<=m.recommendationDenominator)
    .sort((x,y)=>y.recommendations-x.recommendations).flatMap(peer=>{
      const saved=a.optimizationPlan?.competitors?.find(c=>c.name.trim().toLowerCase()===peer.name.trim().toLowerCase());
      return (saved?.comparisons??[]).flatMap((c:Record<string,any>)=>{
        const target=validEvidence(c.targetEvidence),competitor=validEvidence(c.competitorEvidence);
        return target.length&&competitor.length&&c.problem?[{...c,name:peer.name,target,competitor}]:[];
      });
    });
}

// Select verbatim from completed observations; never manufacture presentation queries.
export function representativeSearches(a:Assessment){
  const questions=[...new Set(a.samples.filter(s=>s.recommendationEligible!==false&&!s.reviewRequired).map(s=>s.prompt).filter(s=>s.trim()))];
  const ranked=questions.map((prompt,index)=>({prompt,index,score:Number(/recommend|hiring|hire|quote|contact|book/i.test(prompt))*2+Number(/coverage|availability|scope|compare/i.test(prompt))})).sort((x,y)=>y.score-x.score||x.index-y.index);
  const selected=ranked.slice(0,2).map(q=>q.prompt);
  return `<h2>Representative customer searches</h2>${selected.length?`<ul class="searches">${selected.map(q=>`<li>${esc(q)}</li>`).join('')}</ul><p class="caption">${selected.length} selected ${selected.length===1?'example':'examples'} from ${questions.length} distinct evaluated customer ${questions.length===1?'question':'questions'}; ${a.samples.length} completed AI ${a.samples.length===1?'answer':'answers'} in the full sample. ${selected.length===a.samples.length?'All questions in this measurement sample are shown.':'Examples are not the complete measurement sample.'}</p>`:'<p>No evaluated provider-selection questions are available to display.</p>'}`;
}

export function competitiveInsights(a:Assessment){
  const groups=new Map<string,VerifiedComparison[]>();
  for(const c of verifiedComparisons(a)){const key=c.feature==='estimate'||c.feature==='pricing'?'quote':c.feature||c.key||c.problem;groups.set(key,[...(groups.get(key)??[]),c]);}
  const comparisons=[...groups.values()].map(group=>{
    const c=group[0],sources=[...new Map([c.target[0],c.competitor[0]].map(e=>[sourceKey(e.url),e])).values()];
    return `<article class="insight"><h3>${esc([...new Set(group.map(c=>c.name))].slice(0,2).join(', '))}</h3><p>${esc(comparisonSummary(c))}</p><p class="source">Representative sources: ${sources.map((e,i)=>`<a href="${esc(publicUrl(e.url))}" aria-label="Source ${i+1}: ${esc(e.url)}">${c.target.some(t=>sourceKey(t.url)===sourceKey(e.url))?'Business':'Competitor'} source ${i+1}</a>`).join(' · ')}</p></article>`;
  });
  return `<h2>Competitive insights</h2>${comparisons.length?comparisons.join('')+'<p class="caption">These content benchmarks are not proof of service capability or reasons for AI recommendations. Unverified claims require confirmation before implementation.</p>':'<p>Saved comparative evidence is insufficient to verify differences in services, coverage, credibility or customer requirements. Recommendation frequency and cited sources alone do not explain why a competitor appeared.</p>'}`;
}

export function proposedNextSteps(){
  return '<h2>Proposed next steps</h2><ol class="next-steps"><li>Confirm facts and agree priorities.</li><li>Publish approved improvements.</li><li>Verify accuracy and accessibility.</li><li>Repeat comparable visibility measurements.</li></ol>';
}

export function reportFilename(a:Assessment,draft=false){
  const name=a.business.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100).replace(/-$/,'')||'Business';
  const date=/^\d{4}-\d{2}-\d{2}/.exec(a.date)?.[0]??'Undated';
  const kind=a.format==='proposal'?'Implementation-Proposal':a.format==='monthly'?'AI-Visibility-Progress':'AI-Search-Visibility-Assessment';
  return `${name}-${kind}-${date}${draft?'-Draft':''}.pdf`;
}
