// Bound repeated normalization of saved pages and answers by total input size.
// A changed string is a different key; values are immutable strings.
export function cachedTextTransform(transform:(text:string)=>string,maxCharacters=2_000_000){
 const cache=new Map<string,string>();let characters=0;
 return (text:string)=>{
  const saved=cache.get(text);if(saved!==undefined)return saved;
  const value=transform(text);if(text.length>maxCharacters)return value;
  while(characters+text.length>maxCharacters||cache.size>=1000){const first=cache.keys().next().value;if(first===undefined)break;characters-=first.length;cache.delete(first);}
  cache.set(text,value);characters+=text.length;return value;
 };
}
