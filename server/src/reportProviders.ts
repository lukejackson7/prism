import {readFileSync} from 'node:fs';
type Report={measurementCoverage?:{byProvider:{provider:string}[]};samples:{provider:string;source:string}[]};
const assets={
  openai:{name:'OpenAI',width:32,height:32,data:readFileSync(new URL('../assets/providers/openai-blossom.svg',import.meta.url)).toString('base64')},
  claude:{name:'Claude',width:32,height:32,data:readFileSync(new URL('../assets/providers/claude-starburst.svg',import.meta.url)).toString('base64')},
  gemini:{name:'Gemini',width:32,height:32,data:readFileSync(new URL('../assets/providers/gemini-spark.svg',import.meta.url)).toString('base64')}
};
export function reportProviderLogo(provider:string){
  if(!Object.hasOwn(assets,provider))return '';
  const asset=assets[provider as keyof typeof assets];
  return `<img alt="${asset.name}" width="24" height="24" style="object-fit:contain;flex-shrink:0" src="data:image/svg+xml;base64,${asset.data}">`;
}
export function reportProviderLogos(report:Report){
  const planned=report.measurementCoverage?.byProvider.map(p=>p.provider);
  const providers=new Set(planned??report.samples.filter(s=>s.source==='API').map(s=>s.provider));
  const logos=(Object.keys(assets) as (keyof typeof assets)[]).filter(p=>providers.has(p));
  if(!logos.length)return '';
  return `<div aria-label="AI platforms" style="margin:12px 0 4px;break-inside:avoid"><div style="font:8pt Arial,sans-serif;color:#60605b;margin-bottom:4px">AI platforms</div><div style="display:flex;align-items:center;gap:24px">${logos.map(p=>`<img alt="${assets[p].name}" width="${assets[p].width}" height="${assets[p].height}" style="object-fit:contain;object-position:left center" src="data:image/svg+xml;base64,${assets[p].data}">`).join('')}</div></div>`;
}
