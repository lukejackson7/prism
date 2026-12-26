// Labels summarize supported claims; original excerpts remain the evidence.
const specialties:[string,RegExp][]=[
  ['Kitchen remodeling',/\bkitchen(?:s)?(?: (?:and|&) (?:bath|bathroom)s?)? remodel(?:ing|s)?\b|\b(?:bath|bathroom)(?:s)? (?:and|&) kitchen remodel(?:ing|s)?\b/i],
  ['Bathroom remodeling',/\b(?:bath|bathroom)(?:s)?(?: (?:and|&) kitchen)? remodel(?:ing|s)?\b|\bkitchen & bathroom remodel(?:ing|s)?\b/i],
  ['Kitchen remodeling',/\bkitchen & bathroom remodel(?:ing|s)?\b/i],
  ['Interior painting',/\binterior(?: & exterior| and exterior)? painting\b/i],
  ['Exterior painting',/\bexterior painting\b/i],
  ['Drywall installation',/\bdrywall installation\b/i],['Drywall repair',/\bdrywall repair\b/i],
  ['Drywall replacement',/\bdrywall replacement\b/i],['Finish carpentry',/\bfinish carpentry\b/i],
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
    const value=c.value.replace(/\s+/g,' ').trim();
    if(value.split(/\s+/).length<=7&&value.length<=65&&!/[.!?]|\b(?:our|we|each|provides?|includes?|team|highly|proud|surrounding|trusted|best|premier|expert|solutions|comfort|high[- ]quality)\b|^quality\b/i.test(value)&&
      !/^(?:(?:general|professional|residential|commercial|home|full|complete|comprehensive|affordable)\s+)*(?:services?|repairs?|installation|maintenance|care|work)$/i.test(value))return [value];
    return [];
  }))];
}

// Used only for new purchasing questions; saved questions remain verbatim.
export function purchasingServiceLabel(value:string){
  if(/\b(?:our|we|team|highly|proud|surrounding|trusted|best|premier|expert|solutions|comfort|high[- ]quality)\b|^\s*quality\b|[.!?]/i.test(value))return undefined;
  const labels=serviceCategories([{value}]);
  if(labels.length===1)return labels[0];
  // A qualified multi-part scope can be specific without being a short category.
  // Keep its requirements together rather than silently dropping a subtype.
  const literal=value.replace(/\s+/g,' ').trim();
  return !labels.length&&(literal.length>65||literal.split(' ').length>7)&&literal.length<=150&&literal.split(' ').length<=18&&
    /\b(?:repair|replacement|installation|assessment|coordination|troubleshooting|rewiring|upgrades?|protection|safety response)\b/i.test(literal)&&
    !/\b(?:you|your|they|their|offers?|provides?|includes?|can|will|should)\b/i.test(literal)?literal:undefined;
}
