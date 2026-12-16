const clean=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const phrase=(s:string,n:string)=>!!clean(n)&&(' '+clean(s)+' ').includes(' '+clean(n)+' ');
// Resolve each passage, not the whole answer: a response may discuss two similarly
// named businesses. Official links and the longest known identity disambiguate it.
export function classifyAnswer(answer:string,names:string[],host='',otherNames:string[]=[]){
  names=[...new Set(names.flatMap(n=>[n,n.replace(/,?\s+(?:LLC|Inc\.?|Ltd\.?)$/i,'')]))];
  names=[...new Set(names.flatMap(n=>/ lawn care$/i.test(n)&&phrase(answer,n)?[n,n.replace(/ lawn care$/i,'')]:[n]))];
  const positive=/\b(?:recommend(?:ed|ations?)?|suggest(?:ed)?|consider|hire|choose|start with|top pick|best (?:choice|option|match|for)|good (?:choice|option)|worth (?:comparing|considering|contacting)|strong candidate|practical shortlist)\b/i;
  const shortlist=/\b(?:shortlist|starting list)\b|providers? (?:to consider|worth comparing)|options? (?:to compare|for)|potential fit/i;
  const negative=/\b(?:avoid|not recommended|do not recommend|would not recommend|cannot recommend|don't recommend|not a good|poor choice|stay away|not suitable|never recommend)\b/i;
  const lines=answer.split(/\r?\n/);let context='',section='',excerpt='',kind='absent',uncertain=false;
  const hits:{text:string;kind:string}[]=[];
  for(let i=0;i<lines.length;i++){
    const original=lines[i];
    const line=original.replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g,'$1').replace(/https?:\/\/[^\s)\]>]+/g,'').replace(/\*\*/g,'');
    if(!line.trim())continue;
    const heading=/^\s*#{1,6}\s/.test(line);
    if(heading)section=line;
    const table=/^\s*\|/.test(line),list=/^\s*(?:\d+[.)]|[-*+])\s/.test(line);
    const parts=table||list||heading?[line]:line.split(/(?<=[.!?])\s+(?=[A-Z])/);
    for(const part of parts){
      // Suppress a shorter name only where a longer distinct identity occurs.
      const distinct=[...otherNames,...names.flatMap(n=>[n+' Co.',n+' Company'])];
      const masked=distinct.filter(n=>!names.some(own=>clean(own)===clean(n))).sort((a,b)=>b.length-a.length).reduce((s,n)=>s.replace(new RegExp('\\b'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[^\\p{L}\\p{N}])','giu'),' '),part);
      const nameHit=names.some(n=>phrase(masked,n));
      const officialLink=!!host&&[...original.matchAll(/https?:\/\/([^/\s)]+)/g)].some(m=>m[1].replace(/^www\./,'').toLowerCase()===host);
      if(!nameHit&&!officialLink)continue;
      // A bare URL is citation evidence, not a prose mention.
      const label=table?part.split('|')[1]?.trim():original.match(/\*\*([^*]+)\*\*/)?.[1];
      const linkedIdentity=officialLink&&!!label&&!/\.[a-z]{2,}(?:\/|$)/i.test(label)&&/[a-z]{2}/i.test(label);
      if(!nameHit&&!linkedIdentity)continue;
      const source=/^\s*(?:\[\d+\]|sources?\s*:|references?\s*:)/i.test(part)||/^(?:#{1,6}\s*)?(?:sources?|references?|citations?)\s*:?$/i.test((section||context).trim());
      if(source){if(kind==='absent')kind='citation';continue;}
      const scope=part+(heading?' '+(lines[i+1]??''):'');
      const unrelated=/\b(?:unrelated|historical example|example only|not affiliated)\b/i.test(scope);
      const blocked=/\b(?:not recommendations?|not an? endorsement)\b/i.test(context)&&!shortlist.test(context);
      let classification=negative.test(scope)?'negative_recommendation':
        !unrelated&&!blocked&&positive.test(scope)?'direct_recommendation':
        !unrelated&&!blocked&&(table||list||heading)&&(shortlist.test(context+' '+section)||positive.test(context))?'shortlist_inclusion':
        !unrelated&&!blocked&&list&&names.some(n=>clean(part.replace(/^\s*(?:\d+[.)]|[-*+])\s*/,'' )).startsWith(clean(n)))?'shortlist_inclusion':'neutral_mention';
      hits.push({text:part.trim(),kind:classification});
      if(/\b(?:also listed|has a listing)\b/i.test(scope)&&classification==='neutral_mention')uncertain=true;
    }
    if((!table&&!list||table&&positive.test(line))&&!names.some(n=>phrase(line,n)))context=line;
  }
  const ranked=['direct_recommendation','shortlist_inclusion','negative_recommendation','neutral_mention'];
  const selected=ranked.map(k=>hits.find(h=>h.kind===k)).find(Boolean);
  if(selected){kind=selected.kind;excerpt=selected.text;}
  const contradictory=hits.some(h=>h.kind==='negative_recommendation')&&hits.some(h=>['direct_recommendation','shortlist_inclusion'].includes(h.kind));
  return {mentioned:Number(hits.length>0),recommended:Number(['direct_recommendation','shortlist_inclusion'].includes(kind)),classification:kind,
    excerpt:excerpt.slice(0,2000),reviewRequired:contradictory||uncertain&&kind==='neutral_mention'};
}
