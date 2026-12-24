import {opportunityLines,type competitiveOpportunities} from './competitiveOpportunities.js';
type Engine=ReturnType<typeof competitiveOpportunities>;
const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function opportunitiesHtml(engine:Engine|undefined){
  if(!engine)return '';
  return '<section class="page"><h2>Competitive purchasing opportunities</h2>'+
    (engine.topThree.length?engine.topThree.map(o=>'<article><h3>'+esc(o.question)+'</h3><p>'+esc(o.state+' | '+o.lane)+'</p><p>'+esc(o.disadvantage)+'</p><p>'+esc(o.implementation)+'</p><details open><summary>Sources, counterevidence and independent testing</summary>'+opportunityLines({...engine,topThree:[o]}).map(s=>'<p>'+esc(s)+'</p>').join('')+'</details></article>').join(''):'<p>No supported competitive intervention is established from the available eligible purchasing answers.</p>')+
    engine.researchGaps.map(g=>'<p>'+esc('Research sampling gap: '+g.question+' '+g.nextStep+' '+g.candidateUrls.join(', '))+'</p>').join('')+
    '<p>'+esc(engine.limitation)+'</p></section>';
}
