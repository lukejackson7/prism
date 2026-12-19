import test from 'node:test';
import assert from 'node:assert/strict';
import robotsParser from 'robots-parser';
import {providerRegistry} from './providerRegistry.js';
import {applicableHeaderDirectives,inspectProviderAccessibility} from './providerAccessibility.js';
import {inspectPage,refreshedFindings} from './crawlEvidence.js';
import {crawl} from './audit.js';

const url='https://example.org/services';
const policy=(text:string)=>({url:'https://example.org/robots.txt',status:200,lines:text.split('\n'),rules:robotsParser('https://example.org/robots.txt',text)});
const html='<title>Repairs</title><h1>Roof repair services</h1><p>Contact our roof repair team for service in the local area and estimates.</p>';
const page=(body=html,header:string|string[]='')=>inspectPage(url,{status:200,body,headers:{'x-robots-tag':header}},body,false);
const row=(token:string,rules='',p=page())=>inspectProviderAccessibility(url,policy(rules),p).find(r=>r.control===token)!;

test('central registry explicitly covers required providers, controls and official verification sources',()=>{
  const expected=['OAI-SearchBot','ChatGPT-User','GPTBot','Claude-SearchBot','Claude-User','ClaudeBot','Googlebot','Google-Extended','Search generative AI control','Bingbot','Bing/Copilot publishing controls','PerplexityBot','Perplexity-User'];
  for(const token of expected){
    const control=providerRegistry.find(c=>c.token===token);
    assert.ok(control,token);assert.ok(control.documentation.startsWith('https://'));assert.ok(control.verification);
  }
  assert.equal(new Set(providerRegistry.map(c=>c.token)).size,providerRegistry.length);
  assert.equal(providerRegistry.find(c=>c.token==='Google-Extended')?.kind,'robots-control');
  assert.deepEqual(providerRegistry.find(c=>c.token==='Claude-User')?.purposes,['user-retrieval']);
  assert.match(providerRegistry.find(c=>c.token==='ChatGPT-User')!.robotsBehavior,/may not apply/);
});

test('wildcard fallback, provider groups, merged rules and longest path preserve training intent',()=>{
  const rules='User-agent: *\nDisallow: /serv*\nUser-agent: Claude-SearchBot\nDisallow: /\nUser-agent: Claude-SearchBot\nAllow: /services$\nUser-agent: GPTBot\nDisallow: /\nUser-agent: ClaudeBot\nDisallow: /\nUser-agent: Google-Extended\nDisallow: /';
  assert.equal(row('Bingbot',rules).declaredRobots,'disallowed');
  assert.equal(row('Claude-SearchBot',rules).declaredRobots,'allowed');
  for(const token of ['GPTBot','ClaudeBot','Google-Extended']){
    assert.equal(row(token,rules).declaredRobots,'disallowed');assert.equal(row(token,rules).status,'Not applicable');
  }
  assert.equal(row('Googlebot','User-agent: *\nDisallow: /services\nAllow: /services').declaredRobots,'allowed');
  assert.equal(row('Googlebot','User-agent: *\nDisallow: /services?private=*',page()).declaredRobots,'allowed');
  assert.equal(row('__usage_ai-training','User-agent: *\nDisallow: /').declaredRobots,'unknown','Draft usage preference cannot inherit wildcard crawl restrictions');
  assert.equal(row('__usage_ai-training','User-agent: __usage_ai-training\nDisallow: /').declaredRobots,'disallowed');
});

test('provider-specific and generic conflicting directives remain scoped and restrictive',()=>{
  const p=page(html+'<meta name="robots" content="index"><meta name="googlebot" content="noindex">','bingbot: noindex, nofollow');
  assert.equal(row('Googlebot','',p).indexingEligibility,'restricted-by-directive');
  assert.equal(row('Bingbot','',p).indexingEligibility,'restricted-by-directive');
  assert.equal(row('Googlebot','',page(html,'gptbot: noindex')).indexingEligibility,'no-observed-indexing-directive-restriction');
  assert.equal(row('Googlebot','',page(html,['bingbot: noindex','noindex'])).indexingEligibility,'restricted-by-directive');
  assert.equal(applicableHeaderDirectives('googlebot: max-snippet:0, noindex, bingbot: index','Googlebot'),'max-snippet:0, noindex');
  assert.equal(row('Googlebot','',page(html+'<meta name="robots" content="noindex"><meta name="googlebot" content="index">')).status,'Needs review');
  assert.equal(row('Googlebot','',page(html+'<link rel="canonical" href="/other">')).indexingEligibility,'canonical-review');
});

test('unknown permissions, inaccessible content and auditor observations never verify provider access or indexing',()=>{
  assert.equal(inspectProviderAccessibility(url,undefined)[0].declaredRobots,'unknown');
  assert.equal(inspectProviderAccessibility(url,undefined)[0].status,'Not tested');
  assert.equal(row('Googlebot','',page('')).status,'Needs review');
  for(const record of inspectProviderAccessibility(url,policy(''),page())){
    assert.equal(record.simulatedHttp,'not-tested');assert.equal(record.genuineCrawlerTraffic,'not-verified');assert.equal(record.confirmedIndexing,'not-verified');
  }
  assert.equal(row('Search generative AI control').status,'Not tested');
});

test('crawl retains provider evidence for HTTP failures, CAPTCHA, rate limiting, robots blocks and sitemap conflicts without extra probes',async()=>{
  const calls:string[]=[];
  const rules='User-agent: *\nDisallow: /blocked\nUser-agent: GPTBot\nDisallow: /\nUser-agent: ClaudeBot\nDisallow: /';
  const result=await crawl('https://example.org/',{maxPages:8,delay:0},async target=>{
    calls.push(target);const path=new URL(target).pathname;
    if(path==='/robots.txt')return {status:200,headers:{},body:rules};
    if(path==='/sitemap.xml')return {status:200,headers:{},body:'<urlset><url><loc>https://example.org/</loc></url></urlset>'};
    const status=path==='/forbidden'?403:path==='/rate'?429:200;
    const body=path==='/captcha'?'<title>Verify you are human</title>captcha':path==='/'?html+'<link rel="canonical" href="/services"><a href="/forbidden">Restricted</a><a href="/rate">Limited</a><a href="/captcha">Challenge</a><a href="/blocked">Robots</a>':html;
    return {status,headers:{'content-type':'text/html'},body};
  });
  for(const path of ['/','/forbidden','/rate','/captcha','/blocked']){
    const records=result.providerAccessibility.filter(r=>r.url===new URL(path,'https://example.org').href);
    assert.equal(records.length,providerRegistry.length);
    assert.ok(records.every(r=>r.confirmedIndexing==='not-verified'));
    if(path!=='/')assert.ok(records.filter(r=>r.control==='Bingbot').every(r=>r.status==='Not tested'));
  }
  assert.ok(!calls.some(u=>u.endsWith('/blocked')));
  assert.equal(calls.filter(u=>u.endsWith('/robots.txt')).length,1);
  assert.ok(result.findings.some(f=>f.key==='sitemap-accuracy'&&f.status==='Needs review'));
  const unrestricted=await crawl('https://example.org/',{maxPages:1,delay:0},async target=>({status:200,headers:{'content-type':'text/html'},body:target.endsWith('/robots.txt')?'':html}));
  assert.equal(unrestricted.score,result.score,'Training policy never affects readiness score');
});

test('historical evidence without registry observations stays readable and does not acquire invented provider coverage',()=>{
  const legacy={pages:[page()],findings:[],score:80};
  const before=JSON.stringify(legacy);const refreshed=refreshedFindings(legacy);
  assert.equal(JSON.stringify(legacy),before);assert.ok(refreshed.length);assert.ok(!refreshed.some(f=>f.key.startsWith('robots-')));
});

test('rendering cannot erase an observed source indexing restriction',async()=>{
  const raw='<meta name="robots" content="noindex"><div id="app">Loading</div><script src="/app.js"></script>';
  const result=await crawl('https://example.org/',{maxPages:1,delay:0},async target=>({status:200,headers:{'content-type':'text/html'},body:target.endsWith('/robots.txt')?'':raw}),async()=>html);
  const google=result.providerAccessibility.find(r=>r.control==='Googlebot')!;
  assert.equal(google.indexingEligibility,'restricted-by-directive');
  assert.equal(google.status,'Needs review');
  assert.equal(result.pages[0].sourceIndexDirectives?.robots,'noindex');
  assert.ok(result.pages[0].sourceCharacters<result.pages[0].text.length);
});
