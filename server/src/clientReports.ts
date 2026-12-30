import {validatedAssessment} from './assessmentAccuracy.js';
import {externalOpportunitySupported} from './ecosystemClaims.js';
import {representativeSearches,competitiveInsights,proposedNextSteps,verifiedComparisons} from './clientEvidence.js';
import {diagnosisHtml} from './retrievalEvidence.js';
import {opportunitiesHtml} from './opportunityPresentation.js';
import {reportProviderLogo} from './reportProviders.js';
import {priorityFindings,businessFinding,publicUrl,sampleMetrics,type Assessment,type ReportSettings} from './commercialReport.js';
import {inScope,maintenanceOnly,recommendationRejection,sourceKey,commercialQualification} from './recommendationQuality.js';
import {matchedMeasurements} from './reportComparisons.js';

export const defaultReportSettings:ReportSettings={brand:'PRISM',consultant:'',contact:'',website:'',initialPrice:750,monthlyPrice:350};
export function qualifiedProposal(a:Assessment){
  a=validatedAssessment(a);
  return a.verification?.commercialEligible===true&&reportPriorities(a).length>0&&
    commercialQualification(a.optimizationPlan?.businessOpportunities??[],true).suitable;
}
const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const unique=(values:string[])=>[...new Set(values.filter(Boolean))];
const paragraph=(s:unknown)=>`<p>${esc(s)}</p>`;
const bullets=(items:string[])=>`<ul>${items.map(v=>`<li>${esc(v)}</li>`).join('')}</ul>`;
const link=(u:string,label?:string)=>publicUrl(u)?`<a href="${esc(publicUrl(u))}">${esc(label??u.replace(/^https?:\/\//,''))}</a>`:'';
const ratio=(count:number,total:number)=>total?Math.round(100*count/total)+'% ('+count+'/'+total+')':'Not measured';
const money=(v:number)=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(v);
const titles:Record<string,string>={locations:'Clarify where customers can book service',clarity:'Make service details easier to understand','identity-consistency':'Use a consistent business experience statement',services:'Explain the services customers can book',questions:'Answer relevant customer questions',expertise:'Clarify verified business credentials'};
const relevance:Record<string,string>={locations:'Customers need to confirm that their location is served before making an enquiry.',services:'Customers need to understand the available service, inclusions and limits before requesting a quote.',clarity:'Clear service explanations help customers understand what they are booking.',expertise:'Accurate credentials help customers assess whether the business meets their requirements.',accessibility:'Customers and search services need access to the published business information.'};
const comparativeTitles:Record<string,string>={estimate:'Explain the quote and scope approval process',pricing:'Explain service charges and quote requirements',emergency:'Clarify emergency service availability','same-day':'Explain how to confirm same-day availability',warranty:'Document warranty terms and exclusions'};

// A proposal must trace back to a supported site finding. Comparative hypotheses alone are not implementation scope.
export function reportPriorities(a:Assessment){
  a=validatedAssessment(a);
  if(a.format==='monthly'&&a.delivered.some(d=>/^\d{4}-\d{2}-\d{2}/.test(d)&&(!a.auditDate||d.slice(0,10)>a.auditDate.slice(0,10))))return [];
  const supported=priorityFindings(a.findings).filter(f=>!minorMaintenance(f));
  const plans=a.optimizationPlan?.businessOpportunities??a.optimizationPlan?.opportunities??[];
  const scope=a.optimizationPlan?.initialProject?.oneDayScope;
  if(scope?.recommended)return plans.filter(o=>inScope(scope,o)).map(o=>({
    priority:o.priority??'Medium',verification:o.status==='Confirmed issue'?'Confirmed finding':'Owner confirmation required',
    key:o.key,title:o.optimizationCategory==='competitive'?o.problem:o.key==='identity-consistency'&&!/experience|years|founding/i.test(o.problem)?'Align the public business identity and contact details':titles[o.key]??o.problem,
    finding:o.problem,why:o.why??relevance[o.key]??o.problem,work:o.work,
    urls:unique((o.affectedUrls??o.urls??[]).filter(publicUrl)),evidence:o.evidence?.[0]?.excerpt??'',
    required:(o.required??[]).map((v:string)=>v.replace(/\[OWNER:\s*(.*?)\]/g,'$1')) as string[]
  }));
  const priorities=supported.flatMap(f=>{
    const o=plans.find(p=>!p.comparativeFeature&&(p.key===f.key||p.problem?.startsWith(f.label+':')));
    if(a.optimizationPlan?.businessOpportunities&&!o)return [];
    if(/hypothes|partially verified/i.test(o?.evidenceStatus??'')||f.details?.some(d=>d.analysis?.validationStatus))return [];
    const b=businessFinding(f);
    const urls=unique(((f as any).affectedUrls??f.urls).filter(publicUrl));
    const evidence=f.excerpts.map((excerpt,i)=>({url:urls[Math.min(i,urls.length-1)],excerpt}));
    if(recommendationRejection({problem:f.detail,work:o?.work??f.recommendation,evidence},{industry:a.industry,analysis:{services:(a.services??[]).map(value=>({value}))}}))return [];
    return [{priority:o?.priority??'Medium',verification:f.status==='Confirmed issue'?'Confirmed finding':'Owner confirmation required',key:f.key,title:f.key==='identity-consistency'&&!/experience|years|founding/i.test(f.detail)?'Align the public business identity and contact details':titles[f.key??'']??b.title,finding:f.detail,why:o?.why??relevance[f.key??'']??b.why,work:o?.work??f.recommendation??b.work,urls,
      evidence:f.excerpts[0]??'',required:(o?.required??['Owner confirmation of business facts','Website publishing access','Owner approval of final copy']).map((s:string)=>s.replace(/\[OWNER:\s*(.*?)\]/g,'$1')) as string[]}];
  });
  for(const c of verifiedComparisons(a)){
    const o=plans.find(p=>p.comparativeFeature&&p.problem===c.problem);
    if(!(a.optimizationPlan?.initialProject?.oneDayScope?.recommended??[]).some((r:Record<string,any>)=>r.problem===o?.problem))continue;
    if(recommendationRejection({...o,competitorEvidence:[c],evidence:c.target},{industry:a.industry,analysis:{services:(a.services??[]).map(value=>({value}))}}))continue;
    if(!o?.work||priorities.some(p=>p.finding===o.problem)||/hypothes|partially verified/i.test(o.evidenceStatus??''))continue;
    priorities.push({priority:o.priority??'Medium',verification:'Content benchmark; owner confirmation required',key:o.key,title:comparativeTitles[c.feature]??titles[o.key??'']??'Clarify the documented service details',finding:o.problem,why:o.why??'Help customers compare the documented service details before making an enquiry.',work:o.work,urls:unique(c.target.map(e=>e.url)),evidence:c.target[0].excerpt,required:o.required??['Owner confirmation of service capability','Website publishing access']});
  }
  return priorities.filter((p,i)=>priorities.findIndex(q=>q.work===p.work)===i).map(p=>({...p,urls:[...new Map(p.urls.map(u=>[sourceKey(u),u])).values()]})).sort((x,y)=>{
    const rank=(k:string|undefined)=>{const p=plans.findIndex(p=>p.key===k);return p<0?999:p;};
    return rank(x.key)-rank(y.key);
  });
}
function minorMaintenance(f:{key?:string;label:string;detail:string;recommendation:string}){
  return maintenanceOnly({...f,problem:f.detail,work:f.recommendation})||/^page title$/i.test(f.label);
}
function maintenance(a:Assessment){
  const items=priorityFindings(a.findings).filter(minorMaintenance);
  return items.length?'<div class="maintenance"><h3>Minor maintenance</h3>'+items.map(f=>paragraph(f.detail+' '+f.recommendation)+' '+f.urls.map(u=>link(u)).join(' ')).join('')+'</div>':'';
}
const styles=`
@page{size:Letter;margin:17mm 18mm 19mm}*{box-sizing:border-box}body{margin:0;color:#30302e;font:10pt/1.4 Arial,sans-serif;overflow-wrap:anywhere}
header{border-bottom:1px solid #bdbdb6;padding:0 0 12px;margin-bottom:16px}.eyebrow{font-size:10pt;color:#555550;font-weight:400}
h1{color:#232321;font-size:27pt;line-height:1.15;margin:10px 0}h2{color:#232321;font-size:14pt;line-height:1.25;margin:14px 0 8px;break-after:avoid}h3{color:#232321;font-size:11pt;line-height:1.3;margin:0 0 7px;break-after:avoid}
p{margin:5px 0;orphans:3;widows:3}a{color:inherit;text-decoration:underline;text-underline-offset:2px}small,.caption{font-size:8.5pt;color:#60605b}.hero{padding:0;margin:12px 0}.value{font-size:30pt;color:#232321;line-height:1.2}.hero p{margin:6px 0}.page+.page{break-before:page}.page{display:flow-root}
table{width:100%;border-collapse:collapse;font-size:10pt;margin:12px 0}th,td{padding:9px 8px;text-align:left;border-bottom:1px solid #d8d8d2;vertical-align:top}th{font-size:8pt;color:#60605b}tr{break-inside:avoid}thead{display:table-header-group}
article{padding:8px 0;border-bottom:1px solid #deded8;break-inside:avoid}.source{font-size:8pt;color:#60605b;margin-top:8px}.source a{margin-right:8px}ul{padding-left:18px;margin:8px 0}li{margin-bottom:5px}.method{font-size:8.5pt;color:#60605b;break-inside:avoid}.method h2{font-size:11pt}.contact{margin-top:18px;padding-top:10px;border-top:1px solid #bdbdb6;font-size:9pt}.muted{color:#60605b}
.comparison{margin:12px 0;break-inside:avoid;break-after:avoid}.bar-row{display:grid;grid-template-columns:minmax(0,42%) minmax(0,1fr) 58px;gap:12px;align-items:center;padding:7px 8px;border-bottom:1px solid #e4e4df;break-inside:avoid;font-size:9.5pt}.bar-row.assessed{background:#f3f3ef;font-weight:700}.bar-track{height:10px;background:#efefeb;border:1px solid #d8d8d2}.bar-fill{height:100%;background:#8b8b82}.assessed .bar-fill{background:#45453f}.bar-count{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.comparison-note{margin-top:12px}
.compact h2{margin-top:16px}.compact header{padding-bottom:12px;margin-bottom:16px}.compact .hero{margin:12px 0}.compact .comparison{margin:10px 0}.compact .bar-row{padding-top:6px;padding-bottom:6px}.compact .platform{padding:10px}.compact .method h2{margin-top:12px}
.platforms{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:12px 0;break-inside:avoid}.platform{border:1px solid #d8d8d2;padding:12px;min-width:0}.platform h3{display:flex;align-items:center;gap:8px;min-height:24px;font-size:10pt;margin:0 0 8px}.platform-value{font-size:22pt;line-height:1.2;color:#232321;font-variant-numeric:tabular-nums}.platform-value.unavailable{font-size:13pt;line-height:26.4pt;color:#60605b}.platform p{font-size:8.5pt;color:#60605b;margin:5px 0 0}.measurement-note{border-left:2px solid #bdbdb6;padding-left:10px;font-size:8.5pt;color:#60605b}
.searches{font-size:9pt;line-height:1.35}.searches li{margin-bottom:5px}.next-steps{padding-left:18px;font-size:9pt;margin:6px 0}.next-steps li{margin-bottom:3px}.page+.page article{padding:4px 0}.page+.page .source{margin-top:4px}.page+.page h2{margin-top:11px;margin-bottom:6px}.page+.page h3{margin-bottom:4px}.page+.page p{margin-top:4px;margin-bottom:4px}.next-steps{margin:4px 0;display:grid;grid-template-columns:1fr 1fr;column-gap:24px}.method{line-height:1.3}.insight .source{display:block}.maintenance{margin-top:14px;font-size:9pt}.method p{margin:5px 0}.authored p{break-inside:avoid}
@media screen{html{background:#ecece8}body{max-width:816px;padding:60px 68px;margin:24px auto;background:white}.page+.page{border-top:1px solid #bdbdb6;margin-top:40px;padding-top:35px}}
`;
function contact(a:Assessment,s:ReportSettings){const details=[s.consultant,s.contact,a.consultant&&!s.consultant&&!s.contact?a.consultant:''].map(v=>v?.trim()).filter(Boolean).join(' | ');return details||s.website?`<div class="contact">${details?paragraph(details):''}${s.website?link(s.website):''}</div>`:'';}
function evidenceCards(a:Assessment){
  const p=reportPriorities(a),scope=a.optimizationPlan?.initialProject?.oneDayScope;
  const e=a.optimizationPlan?.holisticStrategy?.ecosystemResearch as Record<string,any>|undefined;
  const research=e?.dispatchCoverage?.length?paragraph(`External research completed ${e.dispatchCoverage.filter((c:Record<string,any>)=>c.status==='ecosystem_complete').length} independent search questions out of ${e.dispatchCoverage.length} dispatched attempts; ${(e.sources??[]).filter((s:Record<string,any>)=>s.status==='inspected').length} selected original sources were inspected and ${(e.sources??[]).filter((s:Record<string,any>)=>s.identity==='matched').length} matched the business identity. ${(e.reviews??[]).length} specific changes have independent factual review and owner permission. Committed research cost: USD ${(e.costs??[]).reduce((s:number,c:Record<string,any>)=>s+(c.reported??c.reserved??0),0).toFixed(6)}; this includes retained reservations when provider charges are unavailable. These observations do not establish improved rankings, recommendations or revenue.`):'';
  const strategy=p.length&&a.optimizationPlan?.holisticStrategy?paragraph(`The recommended one-day project coordinates these changes across ${unique(p.flatMap(o=>o.urls)).length} existing pages. Allow up to ${scope?.estimatedHours??8} hours including inspection, implementation, independent validation and handoff, conditional on access and factual approvals being ready. Validate the approved information, affected links and inquiry paths, and save before-and-after evidence. Evaluate visibility separately with authorized matching customer searches; improvement is not guaranteed.`):'';
  const external=(a.optimizationPlan?.businessOpportunities??[]).filter(o=>o.externalIntervention&&e&&externalOpportunitySupported(o,e));
  const externalCards=external.length?`<h2>Verified external record opportunities</h2>${external.map(o=>`<article><h3>${esc(o.problem)}</h3>${paragraph(o.work)}${paragraph(o.why)}${paragraph(o.planningOnly||'Specific owner-authorized change; confirm the agreed external scope and current access before implementation.')}${paragraph(`Estimated external effort: ${o.estimatedExternalHours} hours. ${o.causalStatus??''}`)}${paragraph(`Independent acceptance: ${(o.independentAcceptance??[]).join('; ')}`)}<div class="source">${(o.evidence??[]).map((v:Record<string,any>)=>link(v.url)).join(' · ')}</div></article>`).join('')}`:'';
  return research+(p.length?strategy+p.map((o,i)=>`<article><h3>${i+1}. ${esc(o.title)}</h3>${paragraph(o.finding)}${o.why!==o.finding?paragraph(o.why):''}${o.work!==o.finding?paragraph(o.work):''}<div class="source">${esc(o.priority)} priority | ${esc(o.verification)} | ${o.urls.map((u,i)=>link(u,`Page ${i+1}`)).join(' · ')} | Reviewed ${esc(a.auditDate?.slice(0,10)||'date unavailable')}</div></article>`).join(''):paragraph('The review did not identify changes with enough supporting evidence to recommend implementation.'))+externalCards;
}
function platformResults(a:Assessment){
  return ['openai','claude','gemini'].map((provider,i)=>{
    const samples=a.samples.filter(s=>(s.provider??'').toLowerCase().replace(/^api \/ /,'')===provider);
    const m=sampleMetrics(samples),planned=a.measurementCoverage?.byProvider.find(p=>p.provider===provider)?.planned??0;
    const measured=m.recommendationDenominator>0,excluded=!!a.measurementCoverage&&!a.measurementCoverage.historical&&!a.measurementCoverage.byProvider.some(p=>p.provider===provider)&&!samples.length;
    return {provider,name:['OpenAI','Claude','Gemini'][i],m,planned,measured,
      excluded,value:measured?Math.round(100*m.recommendations/m.recommendationDenominator)+'%':excluded?'Not included':planned||m.uncertainRecommendations?'Unavailable':'Not measured',
      context:measured?`${m.recommendations} of ${m.recommendationDenominator} ${m.recommendationDenominator===1?'search':'searches'}`:excluded?'Excluded from this assessment':m.uncertainRecommendations?'Answers need review':m.informationalCount?'Informational searches only':planned?'No evaluated searches':'No recommendation searches'};
  });
}
export function reportPlatformResults(a:Assessment){
  const platforms=platformResults(a);
  const missing=platforms.filter(p=>!p.measured&&!p.excluded).map(p=>p.name);
  const incomplete=!!a.measurementCoverage?.partial||platforms.some(p=>p.m.uncertainRecommendations>0||p.measured&&p.m.recommendationDenominator<p.planned);
  const notes=[incomplete?'Measurement is incomplete.':'',missing.length?`${missing.length>2?missing.slice(0,-1).join(', ')+' and '+missing.at(-1):missing.join(' and ')} ${missing.length===1?'has':'have'} no recommendation results.`:'',incomplete||missing.length?`${a.format==='monthly'?'Current platform results use':'The overall result uses'} evaluated searches only; missing results are excluded.`:''];
  return `<h2>${a.format==='monthly'?'Current results':'Results'} by AI platform</h2><div class="platforms">${platforms.map(p=>`<div class="platform"><h3>${reportProviderLogo(p.provider)}${p.name}</h3><div class="platform-value${p.measured?'':' unavailable'}">${p.value}</div><p>${p.context}</p></div>`).join('')}</div>${notes.some(Boolean)?`<p class="measurement-note">${esc(notes.filter(Boolean).join(' '))}</p>`:''}`;
}
function method(a:Assessment){
  const groups=unique(a.samples.map(s=>[({openai:'OpenAI',claude:'Claude',gemini:'Gemini'} as Record<string,string>)[(s.provider??'').toLowerCase().replace(/^api \/ /,'')]??'Other platform',s.source].filter(Boolean).join(' / ')));
  const dates=unique(a.samples.map(s=>s.date?.slice(0,10))).sort();
  const humanNotes=a.limitations.filter(s=>!/request cap|page cap|same.origin|cached|script|robots|http|HTML|commercial|eligib|proprietary|crawl/i.test(s));
  const m=sampleMetrics(a.samples);
  const exclusions=[m.informationalCount?`${m.informationalCount} informational ${m.informationalCount===1?'answer':'answers'}`: '',m.uncertainRecommendations?`${m.uncertainRecommendations} ${m.uncertainRecommendations===1?'answer':'answers'} needing review`:''].filter(Boolean);
  return `<div class="method"><h2>About this assessment</h2>${paragraph(`${a.samples.length} completed AI ${a.samples.length===1?'answer':'answers'}${dates.length?' tested '+dates[0]+(dates.length>1?' to '+dates.at(-1):''):''}; ${a.pages} sampled website ${a.pages===1?'page':'pages'} reviewed${a.auditDate?' on '+a.auditDate.slice(0,10):''}. ${groups.length?'AI platforms: '+groups.join('; ')+'.':''}${exclusions.length?' Recommendation percentages exclude '+exclusions.join(' and ')+'.':''}`)}${paragraph('Percentages describe recommendations in the evaluated searches, not total market visibility. Answers vary by question, AI platform and date. Search-enabled APIs were tested; consumer apps may differ. Website review does not confirm indexing. Website changes do not guarantee recommendations, rankings or revenue.')}${a.format==='monthly'?paragraph('Comparisons use newer answers to the same questions with the same AI platform, model and settings. Changes in results do not prove that website edits caused them.'):''}${humanNotes.length?paragraph(humanNotes.join(' ')):''}</div>`;
}
function customSummary(a:Assessment){
  const note=a.consultantSummary;
  return (a.consultantPlan?'<h2>Delivery note</h2>'+paragraph(a.consultantPlan):'')+(note?'<div class="authored"><h2>Consultant perspective</h2>'+note.split(/\n\s*\n/).map(paragraph).join('')+'</div>':'');
}
// Only peers measured against the same eligible, classifiable answer sample are comparable.
function comparison(a:Assessment){
  const overall=sampleMetrics(a.samples),saved=a.comparisonSample;
  const ids=new Set(saved?.observationIds??[]);
  const matched=a.samples.filter(s=>s.responseId!==undefined&&ids.has(s.responseId)&&s.recommendationEligible!==false&&!s.reviewRequired);
  const valid=!!saved&&ids.size===saved.denominator&&matched.length===ids.size&&saved.recommendations===matched.filter(s=>s.recommended).length;
  const m=valid?{...overall,recommendations:saved!.recommendations}:overall,d=valid?saved!.denominator:overall.recommendationDenominator;
  if(saved&&(!valid||!saved.denominator))return paragraph('Quantitative competitor comparison is unavailable: no common classifiable saved response sample could be verified across the businesses. Missing and uncertain answers are not counted as zero.');
  if(!d)return paragraph('Competitor comparison is unavailable because no customer searches could be evaluated for recommendations.');
  const peers=(saved?(valid?saved.peers.filter(p=>p.name.trim().toLowerCase()!==a.business.trim().toLowerCase()&&Number.isInteger(p.recommendations)&&p.recommendations>=0&&p.recommendations<=d).map(p=>({...p,count:overall.count,recommendationDenominator:d,comparableRecommendations:true})):[]):(a.competitorMetrics??[])).filter(c=>c.name.trim().toLowerCase()!==a.business.trim().toLowerCase()&&c.count===overall.count&&(c.recommendationDenominator??c.count)===d&&c.comparableRecommendations===true&&Number.isInteger(c.recommendations)&&c.recommendations>=0&&c.recommendations<=d).sort((x,y)=>y.recommendations-x.recommendations||x.name.localeCompare(y.name));
  const shown=peers.slice(0,3);
  return `<div class="comparison" role="img" aria-label="Business recommendations out of ${d} customer ${d===1?'search':'searches'}">${[{name:a.business,recommendations:m.recommendations},...shown].map((c,i)=>`<div class="bar-row${i===0?' assessed':''}"><div>${esc(c.name)}</div><div class="bar-track" aria-hidden="true"><div class="bar-fill" style="width:${100*c.recommendations/d}%"></div></div><div class="bar-count" title="${c.recommendations} of ${d}">${Math.round(100*c.recommendations/d)}%</div></div>`).join('')}</div><p class="caption comparison-note">${peers.length?`${valid&&d!==overall.recommendationDenominator?`Comparison uses ${d} shared classifiable answers; overall visibility uses ${overall.recommendationDenominator}. The assessed business is recalculated on the shared sample. `:''}${d} evaluated ${d===1?'search':'searches'} per business. ${shown.length<peers.length?`Top ${shown.length} of ${peers.length} measured competitors shown. `:''}`:'Competitor results are unavailable; missing results are not counted as zero. '}${valid&&d<10?'Small comparable sample; results are preliminary. ':''}Multiple businesses can appear in the same answer.</p>`;
}
function executive(a:Assessment,s:ReportSettings){
  const m=sampleMetrics(a.samples),n=a.samples.length,d=m.recommendationDenominator;
  return `<section class="page"><header><span class="eyebrow">AI Search Visibility Assessment</span><h1>${esc(a.business)}</h1>${link(a.website)}<p class="caption">Prepared ${esc(a.date.slice(0,10))}${!n?' | Website assessment - visibility not measured':''}</p></header><h2>Current AI visibility</h2><div class="hero"><div class="value">${d?Math.round(100*m.recommendations/d)+'%':n?(m.informationalCount===n?'Not measured':'Unavailable'):(a.measurementCoverage?.planned?'Unavailable':'Not measured')}</div><p>${d?m.recommendations+' of '+d+' customer '+(d===1?'search':'searches')+' recommended '+esc(a.business)+'.':n?'No customer searches could be evaluated for recommendations.':'AI search visibility has not been measured.'}</p></div>${!d?paragraph('Complete the customer-search assessment before drawing conclusions about AI recommendations.'):''}${reportPlatformResults(a)}${representativeSearches(a)}<h2>Competitor comparison</h2>${comparison(a)}</section><section class="page">${competitiveInsights(a)}<h2>Prioritized recommendations</h2>${evidenceCards(a)}${maintenance(a)}${customSummary(a)}${proposedNextSteps()}${method(a)}${contact(a,s)}</section>`;
}
function proposal(a:Assessment,s:ReportSettings){const priorities=reportPriorities(a);return `<section class="page"><header><span class="eyebrow">AI Search Visibility Assessment</span><h1>${esc(a.business)}</h1>${link(a.website)}<p class="caption">Prepared ${esc(a.date.slice(0,10))}</p></header><div class="hero"><div class="value">${money(s.initialPrice)}</div><p>One-time project fee | USD</p></div><h2>Proposed website improvements</h2>${priorities.length?priorities.map((p,i)=>`<article><h3>${i+1}. ${esc(p.title)}</h3>${paragraph(p.work)}<p class="source">Affected pages: ${p.urls.map(u=>link(u)).join(' · ')}</p><p><b>Completion:</b> Owner-approved changes published on the listed pages, checked against the agreed facts and saved with before-and-after evidence.</p></article>`).join(''):paragraph('No supported implementation scope is established. This fee is a configurable project estimate; do not begin or bill implementation until a specific scope is agreed.')}</section><section class="page"><span class="eyebrow">Delivery agreement</span><h2>Owner requirements</h2>${bullets(unique(priorities.flatMap(p=>p.required)))}<h2>Implementation scope</h2>${paragraph(`The proposed project covers the deliverables above on their listed existing pages, one consolidated owner review and one revision round. The consultant prepares copy, applies approved edits with supplied publishing access, and verifies the published result. Confirm scope, access and a completion date before work begins.`)}<h2>Exclusions</h2>${paragraph('New website builds, additional pages, paid advertising, third-party listing changes beyond explicitly approved corrections above, custom integrations, legal review and ongoing monitoring are excluded unless separately agreed. Unverified service, credential, safety or performance claims will require owner confirmation before publication.')}<h2>Acceptance & expected benefit</h2>${paragraph('Completion means the agreed changes are published, factual approvals are recorded, affected links and page content are checked, and the owner receives a completion record. Clearer information may help customers and search systems understand the business. AI recommendations, rankings, traffic and revenue are not guaranteed outcomes.')}${customSummary(a)}${contact(a,s)}</section>`;}
const dateRange=(samples:Assessment['samples'])=>{const dates=unique(samples.map(s=>s.date.slice(0,10))).sort();return dates.length?dates[0]+(dates.length>1?' to '+dates.at(-1):''):'unavailable';};
function monthly(a:Assessment,s:ReportSettings){
  const matches=matchedMeasurements(a.baseline?.samples??[],a.samples);
  const before=sampleMetrics(matches.flatMap(m=>m.samplesBefore)),after=sampleMetrics(matches.flatMap(m=>m.samplesAfter));
  // Peer totals are comparable only when the whole baseline/current sample is matched.
  const whole=before.recommendationDenominator>0&&after.recommendationDenominator>0&&matches.flatMap(m=>m.samplesBefore).length===a.baseline?.samples.length&&matches.flatMap(m=>m.samplesAfter).length===a.samples.length&&matches.length>0;
  const peers=whole?(a.competitorMetrics??[]).flatMap(c=>{const b=a.baseline?.competitorMetrics?.find(b=>b.name===c.name);return b&&b.comparableRecommendations===true&&c.comparableRecommendations===true&&b.count===before.count&&c.count===after.count&&b.recommendationDenominator===before.recommendationDenominator&&c.recommendationDenominator===after.recommendationDenominator?[{name:c.name,before:b,after:c}]:[];}):[];
  return `<section class="page"><header><span class="eyebrow">AI Search Visibility Assessment</span><h1>${esc(a.business)}</h1><p>${esc(a.period??'Reporting period not supplied')}</p><p class="caption">Baseline ${esc(a.baseline?.date.slice(0,10)??'unavailable')} | Current ${esc(a.date.slice(0,10))}</p></header><h2>Recommendation trends</h2><p class="caption">Measurement dates: baseline ${esc(dateRange(matches.flatMap(m=>m.samplesBefore)))} | current ${esc(dateRange(matches.flatMap(m=>m.samplesAfter)))}</p>${matches.length?`<table><thead><tr><th>Measure</th><th>Baseline</th><th>Current</th></tr></thead><tbody>${[['Recommendations',ratio(before.recommendations,before.recommendationDenominator),ratio(after.recommendations,after.recommendationDenominator)],['Business mentions',ratio(before.mentions,before.count),ratio(after.mentions,after.count)],['Website citations',ratio(before.citations,before.count),ratio(after.citations,after.count)]].map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')}</tbody></table>`:paragraph('No comparable follow-up searches are available. No measured trend can be reported.')}${reportPlatformResults(a)}<h2>Competitor changes</h2>${peers.length?bullets(peers.sort((x,y)=>Math.abs(y.after.recommendations/y.after.recommendationDenominator!-y.before.recommendations/y.before.recommendationDenominator!)-Math.abs(x.after.recommendations/x.after.recommendationDenominator!-x.before.recommendations/x.before.recommendationDenominator!)).slice(0,3).map(p=>`${p.name}: ${ratio(p.before.recommendations,p.before.recommendationDenominator!)} to ${ratio(p.after.recommendations,p.after.recommendationDenominator!)} recommendations.`)):paragraph('Comparable historical competitor results are unavailable.')}</section><section class="page"><h2>Completed work</h2>${a.delivered.length?bullets(a.delivered):paragraph('No completed optimization work was recorded for this period.')}<h2>Next steps</h2>${a.delivered.some(d=>/^\d{4}-\d{2}-\d{2}/.test(d)&&(!a.auditDate||d.slice(0,10)>a.auditDate.slice(0,10)))?paragraph('The website review predates completed work. Review the updated pages before recommending further edits.'):''}${evidenceCards(a)}${customSummary(a)}${method(a)}${contact(a,s)}</section>`;
}
export function clientReportHtml(a:Assessment){a=validatedAssessment(a);const s={...defaultReportSettings,...a.settings};const supported=reportPriorities(a).length>0;
  const body=a.format==='proposal'?(qualifiedProposal(a)?proposal(a,s):`<section class="page"><h1>${esc(a.business)}</h1><h2>No qualified implementation offer</h2><p>No commercially supported scope is established. Review the evidence before agreeing a project.</p></section>`):a.format==='monthly'?monthly(a,s):executive(a,s);
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>AI Search Visibility Assessment</title><style>${styles}</style><body${!supported&&!a.consultantSummary&&!a.consultantPlan?' class="compact"':''}>${body}${opportunitiesHtml(a.optimizationPlan?.competitiveIntelligence)}${diagnosisHtml(a.optimizationPlan?.discoveryDiagnosis)}</body></html>`;}
