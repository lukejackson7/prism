// Use the question itself rather than a broad tag such as "Pricing" or "Hiring".
// Informational provider discovery remains useful visibility evidence.
export function recommendationIntent(query:string){
  const q=query.toLowerCase().replace(/[’‘]/g,"'");
  if(/\b(?:recommend(?:ation)?s?|suggest(?:ions?)?|shortlist|who should|whom should|why consider|worth (?:considering|contacting)|best (?:providers?|companies|firms|clinics|agencies|restaurants?|hotels?))\b/.test(q)||
    /\bbest\s+(?!(?:way|time|season|practice|method|material|product|approach|type|plan|price)\b).+\b(?:in|near|serving)\b/.test(q)||
    /\bwhich\b.+\bshould (?:i|we|you|customers|homeowners) (?:compare|choose|hire|contact|see|book|use|shortlist|ask for|request)\b/.test(q)||
    /\bwho\s+(?:(?:can i|should i)\s+(?:hire|contact|choose|ask for|request)|(?:offers?|installs?|provides?|repairs?|serves?)\b|can help)/.test(q)||
    /\bwhere should i\s+(?:go|book|stay|eat)\b/.test(q)||
    /\bfind\b.+\b(?:providers?|companies|firms|contractors|specialists)\b/.test(q)&&!/\b(?:public contact|phone|email|contact details|contact options|list of services)\b/.test(q))return {recommendationEligible:true,questionPurpose:'provider_selection',questionReason:'The question explicitly invites provider selection or a shortlist.'};
  return {recommendationEligible:false,questionPurpose:'informational',questionReason:'The question asks for facts, service details or decision criteria without explicitly inviting provider recommendations.'};
}
