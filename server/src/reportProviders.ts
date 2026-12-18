import {readFileSync} from 'node:fs';
type Report={measurementCoverage?:{byProvider:{provider:string}[]};samples:{provider:string;source:string}[]};
const assets={
  openai:{name:'OpenAI',width:112,height:50,data:readFileSync(new URL('../assets/providers/openai-wordmark.svg',import.meta.url)).toString('base64')},
  claude:{name:'Claude',width:96,height:28,data:readFileSync(new URL('../assets/providers/claude-wordmark.svg',import.meta.url)).toString('base64')}
};
export function reportProviderLogos(report:Report){
  const planned=report.measurementCoverage?.byProvider.map(p=>p.provider);
  const providers=new Set(planned??report.samples.filter(s=>s.source==='API').map(s=>s.provider));
  const logos=(Object.keys(assets) as (keyof typeof assets)[]).filter(p=>providers.has(p));
  if(!logos.length)return '';
  return `<div aria-label="Measurement providers" style="margin:12px 0 4px;break-inside:avoid"><div style="font:8pt Arial,sans-serif;color:#60605b;margin-bottom:4px">Measurement providers · search-enabled API testing</div><div style="display:flex;align-items:center;gap:24px">${logos.map(p=>`<img alt="${assets[p].name}" width="${assets[p].width}" height="${assets[p].height}" style="object-fit:contain;object-position:left center" src="data:image/svg+xml;base64,${assets[p].data}">`).join('')}</div></div>`;
}
