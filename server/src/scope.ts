const clean=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function normalizeScope(value:string){
  return clean(value).replace(/\broofing repairs?\b|\broof repairs\b/g,'roof repair')
    .replace(/\broofing replacement\b/g,'roof replacement').replace(/\bhvac\b/g,'heating and cooling')
    .replace(/\b(?:live |audiovisual )event production(?: services)?\b/g,'event production')
    .replace(/\bsaint\b/g,'st').replace(/\btexas\b/g,'tx').replace(/\billinois\b/g,'il').replace(/ services$/,'');
}
export function sameArea(a:string,b:string){
  const x=normalizeScope(a),y=normalizeScope(b);
  if(/ (tx|il)$/.test(x)&&/ (tx|il)$/.test(y))return x===y;
  return x===y||x.replace(/ (tx|il)$/,'')===y.replace(/ (tx|il)$/,'');
}
export function relevantService(service:string,industry:string){
  const tokens=(value:string)=>normalizeScope(value).replace(/\broofing\b/g,'roof').replace(/\bav\b|\baudio visual\b|\baudiovisual\b/g,'event production').split(' ').filter(v=>!['and','services','service','company','companies','local','industry'].includes(v));
  const requested=tokens(industry),observed=tokens(service);
  return requested.some(word=>observed.includes(word));
}
