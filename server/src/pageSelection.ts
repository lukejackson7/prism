export function commercialPageCategory(url:string){
  const path=new URL(url).pathname;
  if(path==='/'||/^\/home\/?$/i.test(path))return 'home';
  if(/contact|book|request|appointment/i.test(path))return 'contact';
  if(/service.area|areas.we.serve|location|coverage/i.test(path))return 'coverage';
  if(/pric|estimate|financ|warranty/i.test(path))return 'purchasing';
  if(/about|credential|licens|team|certificat/i.test(path))return 'credentials';
  if(/repair|diagnos|troubleshoot/i.test(path))return 'repair';
  if(/brand|equipment|manufacturer|carrier|trane|lennox|goodman|rheem|daikin/i.test(path))return 'equipment';
  if(/service|solution|portfolio|project|case.stud|faq|our.work|expertise|roof.replacement|metal.roofing|commercial.roofing|roof.inspection/i.test(path))return 'service';
  return 'other';
}
export function commercialPageScore(url:string,visited:{url:string}[]){
  const category=commercialPageCategory(url),count=visited.filter(p=>commercialPageCategory(p.url)===category).length;
  const path=new URL(url).pathname;
  if(/\/(?:cart|checkout|login|account)(?:\/|$)/i.test(path))return 100;
  if(category==='home'&&visited.length)return 50;
  if(/\/roof-(?:replacement|repair)(?:-|\/)/i.test(path))return -2+count*4;
  return (category==='equipment'?20:category==='other'?10:0)+count*4;
}
