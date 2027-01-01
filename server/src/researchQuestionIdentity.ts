type Row=Record<string,any>;
const words=(s:unknown)=>new Set(String(s??'').toLowerCase().replace(/\bsite:[^\s]+/g,' ').replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w.length>2&&!['the','and','for','with','official','verify','verification','current','status','issuer','directory','credential','credentials'].includes(w)));
/** Query paraphrases are not new research. Retain distinct years, people and
 * designations, even when they share a research family. No factual admission. */
export function sameResearchQuestion(a:Row,b:Row){
 const x=words(a.query),y=words(b.query);
 if(!x.size||!y.size)return false;
 const years=(s:Set<string>)=>[...s].filter(w=>/^(19|20)\d{2}$/.test(w)).sort().join(',');
 if(years(x)!==years(y))return false;
 const overlap=[...x].filter(w=>y.has(w)).length;
 return overlap===Math.min(x.size,y.size)&&overlap/Math.max(x.size,y.size)>=0.78;
}
export function distinctResearchQuestions<T extends Row>(questions:T[],completed:Row[]=[]):T[]{
 const selected:T[]=[];
 for(const q of questions)if(![...completed,...selected].some(old=>sameResearchQuestion(old,q)))selected.push(q);
 return selected;
}
