// Derived claims must survive original-evidence review; saved records stay intact.
type Row=Record<string,any>;
export function evidenceAdmission(o:Row,context:Row={}){
 const problem=String(o.problem??o.detail??o.finding??'');
 const key=o.key??'';
 const evidence=o.evidence??o.excerpts?.map((excerpt:string)=>({excerpt}))??[];
 const text=evidence.map((e:Row)=>e.excerpt??'').join(' ');
 if(/structured.data|schema|catalog|areaServed/i.test(problem)&&/empty|only \d+|\d+.?(?:versus|vs|city|cities)|lists? (?:only |a different)|do not (?:fully )?align/i.test(problem))
   return 'Structured-data claim requires adjudication against original saved nodes; filtered projections cannot establish a defect';
 if(key==='locations'&&/broad|\bdiffer(?:s|ent|ences)?\b|enumerat|additional|also names|not (?:listed|mention)|inconsisten/i.test(problem)&&
   !/\b(?:do not serve|does not serve|outside (?:our|the) service area|not available in|cannot (?:book|request)|wrong address)\b/i.test(text))
   return 'Geographic lists differ without an explicit incompatible coverage commitment; service-specific scope and unsampled coverage remain unresolved';
 if(key==='identity-consistency'){
   if(/secondary inbox|also monitored|phone roles|emergency.*main|main.*emergency/i.test(problem+' '+text)&&/does not establish|consistent as|extraction|concatenat/i.test(problem))
     return 'Distinct labelled contact roles or extraction artifacts do not establish a conflicting public identity';
   const licenses=[...text.matchAll(/\bTACL[A-Z]*\d+[A-Z]*\b/gi)].map(m=>m[0].toUpperCase());
   if(licenses.length>1&&new Set(licenses).size===1&&!/phone|telephone|address|email/i.test(problem))
     return 'Identical license identifier with label or trademark variation does not establish a material identity conflict';
 }
 return '';
}
