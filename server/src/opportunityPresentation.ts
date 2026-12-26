import type {competitiveOpportunities} from './competitiveOpportunities.js';
type Engine=ReturnType<typeof competitiveOpportunities>;
const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const businessFocus=(o:Record<string,any>)=>o.targetingEvidence?.[0]?.intent==='coverage'?'Help customers confirm whether their neighborhood is served and how to enquire.':o.targetingEvidence?.[0]?.intent==='experience'?'Help customers compare documented experience and credentials before hiring.':/equipment repair/i.test(o.question)?'Help customers find supported equipment repairs, published service-call terms and the repair enquiry route.':'Help customers compare the published service scope and find the right enquiry route.';
const outcomesHtml=(o:Record<string,any>)=>'<p>The identified saved responses did not recommend your business while suggesting peers. This does not establish a website fault.</p>'+
  ((o.outcomes??[]).length?'<ul>'+o.outcomes.map((r:Record<string,any>)=>'<li>'+esc(`${r.provider}, response ${r.responseId}: ${r.reviewRequired?'recommendation uncertain':!r.recommendationEligible?'informational; recommendation not scored':r.recommended?'recommended':'not recommended'}; ${r.mentioned?'mentioned':'not mentioned'}; ${r.cited?'website cited':'website not cited'}.` )+'</li>').join('')+'</ul>':'');
// Client projection only. Full evidence remains in the engine and internal prompts.
export function opportunitiesHtml(engine:Engine|undefined){
  if(!engine)return '';
  return '<section class="page"><h2>Competitive purchasing opportunities</h2>'+
    (engine.topThree.length?engine.topThree.map(o=>'<article><h3>'+esc(o.question)+'</h3>'+outcomesHtml(o)+'<p>'+esc(o.state==='qualified'?'A reviewed improvement to existing pages is ready for scope agreement.':'A possible improvement to existing pages needs further evidence before a paid project can be recommended.')+'</p><p>'+esc(businessFocus(o))+'</p><p>Affected pages: '+o.affectedPages.map((u:string)=>'<a href="'+esc(u)+'">'+esc(u)+'</a>').join('; ')+'</p><p>Keep existing service facts and limits. Clearer information may help customers compare providers; improved AI visibility is unproven.</p></article>').join(''):'<p>No supported competitive intervention is established from the available eligible purchasing answers.</p>')+
    (engine.researchGaps.length?'<p>Some relevant website content was not included in the saved review. Its absence from the sample does not establish a problem.</p>':'')+'</section>';
}
