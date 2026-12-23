// Names alone cannot establish that two domains belong to the same business.
// Keep unresolved aliases diagnostic; only suppress independently linked domains.
export function normalizeTrademark(value:string){return value.replace(/[\u2122\u00ae\u00a9]/g,'').normalize('NFKC');}
export function businessNameKey(value:string){return normalizeTrademark(value).toLowerCase().replace(/\b(?:llc|inc|ltd)\b/g,'').replace(/[^\p{L}\p{N}]/gu,'');}
const host=(url:string)=>{try{return new URL(url).hostname.replace(/^www\./,'').toLowerCase();}catch{return '';}};
export function identityRelationships(businesses:{id:number;name:string;website:string;pages?:any[]}[]){
  return businesses.flatMap((b,index)=>businesses.slice(0,index).flatMap(a=>{
    const sameName=businessNameKey(a.name)===businessNameKey(b.name),sameDomain=!!host(a.website)&&host(a.website)===host(b.website);
    const linked=sameName&&[a,b].some((from)=>from.pages?.some(p=>host(p.canonical||p.url)===host((from===a?b:a).website)));
    return sameDomain||sameName?[{businessId:b.id,canonicalBusinessId:a.id,status:sameDomain||linked?'confirmed_duplicate':'possible_duplicate',reason:sameDomain?'Same canonical domain':linked?'Same brand with saved canonical or redirected page on the other domain':'Same normalized name on different domains; ownership unverified'}]:[];
  }));
}
