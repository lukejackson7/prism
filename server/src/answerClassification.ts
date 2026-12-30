import {cachedTextTransform} from './textCache.js';
import {recommendationIntent} from '../../src/questionIntent.js';
import {normalizeTrademark} from './businessIdentity.js';
const clean=cachedTextTransform((s:string)=>normalizeTrademark(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim());
const phrase=(s:string,n:string)=>!!clean(n)&&(' '+clean(s)+' ').includes(' '+clean(n)+' ');
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
// A caveat about a quote or appointment does not withdraw provider selection.
// Retain uncertainty when the endorsement or identity itself is conditional.
function selectionUncertain(text:string){
  // Clarifying the customer's job does not qualify the provider endorsement.
  text=text.replace(/\bif you (?:mean|need|are looking for|are seeking)\b[^,;.!?]*(?:[,;]|$)/gi,'');
  if(/\b(?:might|may|could|possibly)\s+(?:recommend|suggest|choose|hire)|\b(?:unsure|unclear|not sure)\b[^.!?;]{0,40}\b(?:recommend|choose|hire)\b/i.test(text))return true;
  const clauses=text.split(/[.!?;]|,\s*(?:but |and )?|\b(?:but|however)\b/i);
  return clauses.some(c=>/\b(?:if|unless|provided|assuming|might|may|could|possibly|unsure|unclear|not sure)\b/i.test(c)&&
    !/\b(?:prices?|pricing|costs?|fees?|quotes?|estimates?|availability|available|appointments?|scheduling|same.day|parts|call.out|charges?)\b/i.test(c));
}
// Attribute selection language to its object, never every name in a sentence.
function selection(text:string,names:string[]){
  let s=normalizeTrademark(text).toLowerCase().replace(/[’‘]/g,"'").replace(/\b(?:don't|doesn't|didn't)\b/g,'do not').replace(/\b(?:wouldn't|couldn't|can't|cannot)\b/g,'cannot').replace(/\b(?:isn't|wasn't|aren't)\b/g,'is not');
  for(const n of [...names].sort((a,b)=>b.length-a.length))s=s.replace(new RegExp('\\b'+escape(n)+'(?=$|[^\\p{L}\\p{N}])','giu'),' TARGET ');
  s=s.replace(/\bcannot recommend\s+TARGET\s+(?:highly\s+)?enough\b/gi,'recommend TARGET');
  const verbs='(?:recommend|suggest|consider|hire|choose|contact|start with)';
  const object='(?:\\s+(?:also|either|trying|contacting|using|hiring|the|provider|company))*\\s+TARGET\\b';
  const neg=new RegExp('\\b(?:avoid|stay away from)\\s+TARGET|\\b(?:not|never)\\s+'+verbs+object+'|\\bcannot\\s+'+verbs+object+'|TARGET\\s+(?:(?:is|was|would be)\\s+)?(?:not recommended|not suitable|not a good|a poor choice)','i');
  const pos=new RegExp('\\b'+verbs+object+'|(?:suggested|recommended) (?:providers?|companies|businesses|options?)\\s*(?:include|are|:)\\s*TARGET\\b|(?:businesses|providers?|companies) worth contacting\\s*[:,-]\\s*TARGET\\b|TARGET\\s+(?:(?:is|would be|could be|may be|might be|remains)\\s+)(?:recommended|(?:a |the )?(?:good (?:choice|option)|best (?:choice|option|match)|top pick|strong candidate)|worth (?:considering|contacting))','i');
  const clauses=s.split(/\b(?:but|whereas|while|although)\b|;/);
  let positive=false,negative=false,uncertain=false,compared=false,unrelated=false;
  for(const clause of clauses){
    if(!clause.includes('TARGET'))continue;
    if(/TARGET\s+(?:(?:is|was|remains)\s+)?(?:unrelated|not affiliated)|(?:historical example|example only)\s*[:,-]?\s*TARGET/i.test(clause)){unrelated=true;continue;}
    const coordinatedNegative=!/TARGET\s+(?:is|are|offers?|provides?|has|lists?|was|does|can|will)\b/i.test(clause)&&/\b(?:not|never|cannot)\s+(?:recommend|suggest|consider|choose|hire)\s+[^.!?;:]+(?:,| and | or )\s*TARGET\b|\bneither\s+TARGET\b|\bneither\s+[^.!?;:]+\s+nor\s+TARGET\b/i.test(clause);
    const deniedOpinion=/\b(?:not|cannot)\s+(?:think|believe|say)\s+(?:that\s+)?TARGET\s+(?:is|would be)\b/i.test(clause);
    const rejected=neg.test(clause)||coordinatedNegative||deniedOpinion||/\bnot\s+TARGET\b|\bnot recommended\s*[:—-]?\s+TARGET\b/i.test(clause);
    negative ||= rejected;
    // Alternatives after "over" or "instead of" are not endorsed.
    const subject=clause.split(/\b(?:over|rather than|instead of)\b/)[0];
    compared ||= /\bcompare\s+TARGET\b|\bcompare\s+[^.!?;:]+(?:,| and | or )\s*TARGET\b/i.test(subject)&&!/\b(?:not|cannot|never|offers?|lists?|provides?)\b/i.test(subject);
    const selected=(pos.test(subject)||/TARGET\s*[:|–—-]\s*recommended\b|\brecommended\s*[:—-]\s*TARGET\b/i.test(subject))&&!rejected;
    positive ||= selected;
    uncertain ||= selected&&selectionUncertain(clause);
    // A coordinated object: recommend A and B. Stop at a new predicate.
    if(!selected&&!/TARGET\s+(?:is|are|offers?|provides?|has|lists?|was|does|can|will)\b/i.test(subject)&&/\b(?:recommend|suggest|consider|choose|start with)\s+[^.!?;:]+(?:,| and | or )\s*TARGET\b/i.test(subject)&&
      !/\b(?:not|never|cannot|offers?|lists?|provides?|says?|mentions?|unrelated)\b/i.test(subject)){positive=true;uncertain ||= selectionUncertain(subject);}
  }
  return {positive,negative,uncertain,compared,unrelated:unrelated&&!positive&&!compared};
}
// Resolve each passage, not the whole answer: a response may discuss two similarly
// named businesses. Official links and the longest known identity disambiguate it.
export function classifyAnswer(answer:string,names:string[],host='',otherNames:string[]=[],question=''){
  const intent=recommendationIntent(question);
  names=names.map(normalizeTrademark);otherNames=otherNames.map(normalizeTrademark);
  names=[...new Set(names.flatMap(n=>[n,n.replace(/,?\s+(?:LLC|Inc\.?|Ltd\.?)$/i,'')]))];
  const fullNames=[...names];
  names=[...new Set(names.flatMap(n=>{
    const short=n.split(/\s+/).slice(0,2).join(' ');
    const joined=short.replace(/\s+/g,'');
    return n.split(/\s+/).length>=3&&clean(short).length>=6&&!otherNames.some(other=>phrase(other,short)||clean(other).replace(/ /g,'').startsWith(clean(joined)))?[n,short,joined]:[n];
  }))];
  const shortlist=/\b(?:shortlist|starting list|who to contact)\b|providers? (?:to (?:consider|compare|check|contact)|worth comparing)|(?:businesses|providers?|companies) worth contacting|options? to (?:compare|check|contact|consider)/i;
  // A shortened brand is resolved only inside a block with its official domain.
  const localAliases=new Map<string,string[]>();
  for(const block of answer.split(/\n(?=\s*(?:[-*+]\s|\d+[.)]\s|#{1,6}\s|\*\*))/)){
    const official=!!host&&[...block.matchAll(/https?:\/\/([^/\s)]+)/g)].some(m=>m[1].replace(/^www\./,'').toLowerCase()===host);
    if(!official)continue;
    const aliases=names.map(n=>n.split(/\s+/)[0]).filter(n=>clean(n).length>=4&&phrase(block.replace(/https?:\/\/\S+/g,''),n)&&!otherNames.some(other=>phrase(other,n)));
    for(const line of block.split(/\r?\n/))localAliases.set(line,aliases);
  }
  const distinct=[...otherNames,...names.flatMap(n=>[n+' Co.',n+' Company'])];
  const masks=distinct.filter(n=>!names.some(own=>phrase(own,n))).sort((a,b)=>b.length-a.length).map(n=>new RegExp('\\b'+escape(n)+'(?=$|[^\\p{L}\\p{N}])','giu'));
  const lines=answer.split(/\r?\n/);let context='',section='',excerpt='',kind='absent',uncertain=false;
  const hits:{text:string;kind:string;reason:string}[]=[];
  for(let i=0;i<lines.length;i++){
    const original=lines[i];
    const passageNames=[...names,...(localAliases.get(original)??[])];
    const line=original.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g,'$1').replace(/https?:\/\/[^\s)\]>]+/g,'').replace(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/gi,'').replace(/\*\*/g,'');
    if(!line.trim())continue;
    const heading=/^\s*#{1,6}\s/.test(line)||/^\s*\*\*[^*]+\*\*\s*$/.test(original);
    if(heading)section=line;
    const table=/^\s*\|/.test(line),list=/^\s*(?:\d+[.)]|[-*+•])\s/.test(line);
    const parts=table||list||heading?[line]:line.split(/(?<=[.!?])\s+(?=[A-Z])/);
    for(const part of parts){
      // Suppress a shorter name only where a longer distinct identity occurs.
      const masked=masks.reduce((s,pattern)=>s.replace(pattern,' OTHER '),part);
      const officialLink=!!host&&[...original.matchAll(/https?:\/\/([^/\s)]+)/g)].some(m=>m[1].replace(/^www\./,'').toLowerCase()===host);
      const foreignCandidateLink=table&&!!host&&!officialLink&&/https?:\/\//.test(original);
      // An abbreviated table entry linked to another site cannot establish
      // this business's identity (e.g. similarly named contractors).
      const nameHit=passageNames.some(n=>phrase(masked,n))&&(!foreignCandidateLink||fullNames.some(n=>phrase(masked,n)));
      if(!nameHit&&!officialLink)continue;
      // A bare URL is citation evidence, not a prose mention.
      const label=table?part.split('|')[1]?.trim():original.match(/\*\*([^*]+)\*\*/)?.[1];
      const linkedIdentity=table&&officialLink&&!!label&&!distinct.some(n=>phrase(label,n)&&!names.some(own=>clean(own)===clean(n)))&&!/\.[a-z]{2,}(?:\/|$)/i.test(label)&&/[a-z]{2}/i.test(label)&&!/^(?:official|website|company website|source|contact)$/i.test(label);
      if(!nameHit&&!linkedIdentity)continue;
      const source=/^\s*(?:\[\d+\]|sources?\s*:|references?\s*:)/i.test(part)||/^(?:#{1,6}\s*)?(?:sources?|references?|citations?)\s*:?$/i.test((section||context).trim());
      if(source){if(kind==='absent')kind='citation';hits.push({text:part.trim(),kind:'citation',reason:'Business appears in the sources or references section'});continue;}
      const scope=part+(heading?' '+(lines[i+1]??''):'');
      const sentiment=selection(masked,nameHit?passageNames:[label!]);
      const unrelated=sentiment.unrelated;
      const candidateEntry=!!localAliases.get(original)?.length&&nameHit|| (list&&!!label&&passageNames.some(n=>phrase(label,n)))|| (table?names.some(n=>phrase(part.split('|')[1]||'',n))||linkedIdentity:
        (list||heading)&&names.some(n=>clean(part.replace(/^\s*(?:#{1,6}|\d+[.)]|[-*+•])\s*/,'' )).startsWith(clean(n))));
      const selectionContext=context+' '+section;
      const endorsementDisclaimer=/\bnot an? endorsement\b/i.test(selectionContext);
      // A current shortlist can disclaim endorsement while selecting candidates.
      // Explicitly rejected or historical lists still remain neutral.
      const rejectedList=/\b(?:not recommendations?|aren['’]t recommendations?|not recommended|not (?:a )?shortlist|historical|examples? only|informational (?:list|table)|public contact (?:options|details))\b/i.test(selectionContext);
      const unmetCriterion=/\b(?:experience|scope|eligibility|qualification|coverage)\b.{0,35}\b(?:not documented|unverified|not established|not confirmed)\b/i.test(section);
      const blocked=rejectedList||unmetCriterion||endorsementDisclaimer&&!shortlist.test(selectionContext);
      const requestedSelection=intent.recommendationEligible&&candidateEntry&&
        !/\b(?:example|illustration|historical|citation)\b/i.test(part+' '+context+' '+section);
      let classification=sentiment.negative?'negative_recommendation':
        !unrelated&&!blocked&&!endorsementDisclaimer&&sentiment.positive?'direct_recommendation':
        !unrelated&&!blocked&&(sentiment.compared||requestedSelection||candidateEntry&&(shortlist.test(context+' '+section)||/\b(?:recommended|suggested) (?:company|providers?|contractors|companies|options?)\b|businesses worth contacting|^\s*(?:#{1,6}\s*)?(?:recommendations|my picks)\s*:/i.test(context+' '+section)))?'shortlist_inclusion':
        'neutral_mention';
      if(sentiment.uncertain||sentiment.negative&&sentiment.positive)uncertain=true;
      if(classification==='shortlist_inclusion'&&selectionUncertain(candidateEntry?context:part))uncertain=true;
      hits.push({text:part.trim(),kind:classification,reason:sentiment.negative?'Selection explicitly rejected':unrelated?'Unrelated example or business':blocked?'Informational or non-endorsement context':sentiment.positive?'Selection language attributed to this identity':classification==='shortlist_inclusion'?requestedSelection?'Candidate entry answers the original provider-selection question':'Candidate included in an explicitly suggested comparison or starting list':'Identity mentioned without attributable provider selection'});
      if(/\b(?:also listed|has a listing)\b/i.test(scope)&&classification==='neutral_mention')uncertain=true;
    }
    if((!table&&!list||table&&/\b(?:recommended|suggested) (?:company|providers?|contractors|companies|options?)\b/i.test(line))&&!names.some(n=>phrase(line,n)))context=line;
  }
  const ranked=['direct_recommendation','shortlist_inclusion','negative_recommendation','neutral_mention','citation'];
  const selected=ranked.map(k=>hits.find(h=>h.kind===k)).find(Boolean);
  if(selected){kind=selected.kind;excerpt=selected.text;}
  const contradictory=hits.some(h=>h.kind==='negative_recommendation')&&hits.some(h=>['direct_recommendation','shortlist_inclusion'].includes(h.kind));
  return {mentioned:Number(hits.some(h=>h.kind!=='citation')),recommended:Number(['direct_recommendation','shortlist_inclusion'].includes(kind)),classification:kind,
    excerpt:excerpt.slice(0,2000),reviewRequired:contradictory||uncertain,
    reasoning:{question,questionPurpose:intent.questionPurpose,questionReason:intent.questionReason,matchedIdentities:names,passages:hits,contradictory,uncertain,conclusion:kind}};
}
