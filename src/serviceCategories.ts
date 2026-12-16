// Labels summarize supported claims; original excerpts remain the evidence.
const specialties:[string,RegExp][]=[
  ['Lawn care',/\blawn (?:care|service)\b/i],
  ['Lawn mowing',/\b(?:mowing|mow)\b/i],['Edging',/\bedging\b/i],['Trimming',/\b(?:weedeating|weed[- ]eating|trimming)\b/i],
  ['Fertilization',/\bfertiliz(?:er|ing|ation)\b/i],['Weed control',/\bweed control\b/i],['Lawn aeration',/\baeration\b|soil compaction/i],
  ['Landscape maintenance',/\blandscap(?:e|ing) maintenance\b/i],['Landscape design and installation',/\b(?:landscap(?:e|ing) (?:design|installation)|re-design|mulch installation)\b/i],
  ['Leaf and yard cleanup',/\b(?:leaf (?:pickup|removal|cleanup|blowing)|yard cleanup|cleanups?|lawn debris hauling)\b/i],['Pet waste removal',/\b(?:pet waste|pooper scooper)\b/i],
  ['Sod installation',/\bsod\b/i],['Irrigation services',/\b(?:irrigation|sprinkler repair)\b/i],['Tree care',/\btree (?:and shrub )?(?:care|trimming|removal|service)\b/i],
  ['Fence construction',/\b(?:build fences|fencing|fence (?:construction|installation))\b/i],
  ['Holiday lighting',/\bholiday lights?\b/i]
];
export function serviceCategories(claims:{value:string;excerpt?:string;url?:string}[]){
  return [...new Set(claims.flatMap(c=>{
    const matched=specialties.filter(([,re])=>re.test(c.value));
    if(matched.length)return matched.map(([label])=>label==='Fence construction'&&/only in January/i.test(c.excerpt||c.value)?'Fence construction (January only)':label);
    // An unknown industry keeps short literal labels; prose is never displayed
    // as an invented service category.
    if(c.value.length<=65&&!/[.!?]|\b(?:our|we|each|provides?|includes?)\b/i.test(c.value))return [c.value];
    return [];
  }))];
}
