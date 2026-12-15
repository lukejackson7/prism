const clean=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const states:Record<string,string>={alabama:'al',alaska:'ak',arizona:'az',arkansas:'ar',california:'ca',colorado:'co',connecticut:'ct',delaware:'de',florida:'fl',georgia:'ga',hawaii:'hi',idaho:'id',illinois:'il',indiana:'in',iowa:'ia',kansas:'ks',kentucky:'ky',louisiana:'la',maine:'me',maryland:'md',massachusetts:'ma',michigan:'mi',minnesota:'mn',mississippi:'ms',missouri:'mo',montana:'mt',nebraska:'ne',nevada:'nv','new hampshire':'nh','new jersey':'nj','new mexico':'nm','new york':'ny','north carolina':'nc','north dakota':'nd',ohio:'oh',oklahoma:'ok',oregon:'or',pennsylvania:'pa','rhode island':'ri','south carolina':'sc','south dakota':'sd',tennessee:'tn',texas:'tx',utah:'ut',vermont:'vt',virginia:'va',washington:'wa','west virginia':'wv',wisconsin:'wi',wyoming:'wy','district of columbia':'dc'};
const stateNames=new RegExp('\\b('+Object.keys(states).sort((a,b)=>b.length-a.length).join('|')+')$');
const stateSuffix=new RegExp(' ('+Object.values(states).join('|')+')$');
export function normalizeScope(value:string){
  return clean(value).replace(stateNames,name=>states[name]).replace(/\broofing repairs?\b|\broof repairs\b/g,'roof repair')
    .replace(/\broofing replacement\b/g,'roof replacement').replace(/\bhvac\b/g,'heating and cooling')
    .replace(/\b(?:live |audiovisual )event production(?: services)?\b/g,'event production')
    .replace(/\bsaint\b/g,'st').replace(/\btexas\b/g,'tx').replace(/\billinois\b/g,'il').replace(/ services$/,'');
}
export function sameArea(a:string,b:string){
  const x=normalizeScope(a),y=normalizeScope(b);
  if(stateSuffix.test(x)&&stateSuffix.test(y))return x===y;
  return x===y||x.replace(stateSuffix,'')===y.replace(stateSuffix,'');
}
export function relevantService(service:string,industry:string){
  const tokens=(value:string)=>normalizeScope(value).replace(/\broofing\b/g,'roof').replace(/\bav\b|\baudio visual\b|\baudiovisual\b/g,'event production').split(' ').filter(v=>!['and','services','service','company','companies','local','industry'].includes(v));
  const requested=tokens(industry),observed=tokens(service);
  return requested.some(word=>observed.includes(word));
}
