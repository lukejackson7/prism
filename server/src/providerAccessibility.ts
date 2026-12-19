import robotsParser from 'robots-parser';
import {providerRegistry,providerRegistryReviewedAt,providerRegistryVersion} from './providerRegistry.js';
import type {Page,Status} from './crawlEvidence.js';

export type ProviderAccessibility = ReturnType<typeof inspectProviderAccessibility>[number];
type Policy = {url:string;status:number;lines:string[];rules:ReturnType<typeof robotsParser>};

// A header's agent scope persists across comma-separated directives until another
// agent prefix. Parameterized directives (max-snippet, ai-training...) aren't agents.
export function applicableHeaderDirectives(header:string,agent:string):string{
  if(header.includes('\n'))return header.split('\n').map(line=>applicableHeaderDirectives(line,agent)).filter(Boolean).join(', ');
  let scope='';
  return header.split(',').flatMap(part=>{
    let value=part.trim();
    const prefix=value.match(/^([\w-]+):\s*(.*)$/);
    if(prefix&&!/^(?:max-|ai-)|^(?:unavailable_after)$/i.test(prefix[1])){scope=prefix[1];value=prefix[2];}
    return !scope||scope.toLowerCase()===agent.toLowerCase()?[value]:[];
  }).join(', ');
}
// Declared policy and auditor HTTP observations never establish genuine provider access.
export function inspectProviderAccessibility(url:string,policy:Policy|undefined,page?:Page,failure?:string,observedAt=new Date().toISOString()){
  return providerRegistry.map(control=>{
    // The draft usage token does not inherit User-agent: * crawl permissions.
    const sharedPreferencePresent=policy?.lines.some(line=>/^\s*user-agent\s*:\s*__usage_ai-training\s*(?:#.*)?$/i.test(line));
    const evaluatesRobots=control.kind!=='publishing-control'&&(control.token!=='__usage_ai-training'||sharedPreferencePresent);
    const allowed=policy&&evaluatesRobots?policy.rules.isAllowed(url,control.token)!==false:undefined;
    const line=policy&&evaluatesRobots?policy.rules.getMatchingLineNumber(url,control.token):undefined;
    const policyOnly=control.kind!=='crawler'||control.purposes.every(p=>p==='training');
    const supportsIndexDirectives=control.token==='Googlebot'||control.token==='Bingbot';
    const sources=page?[page,...(page.sourceIndexDirectives?[page.sourceIndexDirectives]:[])]:[];
    const directives=sources.map((source,index)=>`${index?'Source':'Inspected'}: `+[source.robots,control.token==='Googlebot'?source.googlebot:control.provider==='Microsoft'?source.bingbot:'',source.xRobotsTag].filter(Boolean).join(' | ')).join('; ');
    const applicable=supportsIndexDirectives?sources.flatMap(source=>[source.robots,control.token==='Googlebot'?source.googlebot:source.bingbot,applicableHeaderDirectives(source.xRobotsTag,control.token)]).filter(Boolean).join(', '):'';
    const noindex=/(?:^|[\s,])(noindex|none)(?:$|[\s,])/i.test(applicable);
    const canonicalConflict=sources.some(source=>!!source.canonical&&source.canonical!==url);
    const status:Status=control.kind==='publishing-control'?'Not tested':policyOnly?'Not applicable':!policy||!page?'Not tested':allowed===false||noindex||canonicalConflict||!page.text||page.renderingValidation?.status==='failed'?'Needs review':'Pass';
    return {
      provider:control.provider,control:control.token,purposes:control.purposes,url,observedAt,
      registryVersion:providerRegistryVersion,documentationReviewedAt:providerRegistryReviewedAt,
      declaredRobots:allowed===undefined?'unknown':allowed?'allowed':'disallowed',
      robotsEvidence:policy&&evaluatesRobots?{url:policy.url,status:policy.status,line:line||null,rule:line?policy.lines[line-1]?.trim():undefined}:undefined,
      robotsBehavior:control.robotsBehavior,directives,sourceIndexDirectives:page?.sourceIndexDirectives,applicableIndexDirectives:applicable,canonical:page?.canonical||null,
      indexingEligibility:policyOnly?'not-applicable':!page?'unknown':supportsIndexDirectives&&noindex?'restricted-by-directive':canonicalConflict?'canonical-review':supportsIndexDirectives?'no-observed-indexing-directive-restriction':'requires-provider-review',
      auditorHttp:page?{status:page.status,sourceCharacters:page.sourceCharacters,rendered:page.rendered,renderingStatus:page.renderingValidation?.status||'not-tested'}:{status:null,error:failure||'Not fetched'},
      simulatedHttp:'not-tested',genuineCrawlerTraffic:'not-verified',confirmedIndexing:'not-verified',status,
      limitations:'Declared robots permission only; HTTP evidence uses PrismAuditor, not this provider. No simulated user-agent probe, genuine crawler verification, account setting verification or index confirmation. Raw directives require provider-specific interpretation; preserve publication intent.',
    };
  });
}
