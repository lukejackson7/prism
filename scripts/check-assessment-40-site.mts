// Independent, read-only checker. It shares no implementation helper or claimed result.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
import {pathToFileURL} from 'node:url';
export function checkSite(folder:string){
 const approval=JSON.parse(fs.readFileSync(folder+'/approval.json','utf8'));
 assert.equal(approval.environment,'local-test-only');
 const html=fs.readFileSync(folder+'/index.html','utf8'),$=load(html);
 const decision=$('main section#custom-home-planning');assert.equal(decision.length,1);
 assert.equal(decision.find('h2').text(),'Planning your custom home');
 for(const fact of approval.facts){
  const original=fs.readFileSync(folder+'/'+fact.sourceFile,'utf8');
  assert.ok(original.includes(fact.statement),'Original saved record supports every approved statement');
  assert.ok(decision.text().includes(fact.statement),'Decision point contains each approved fact');
 }
 assert.equal(decision.find('a[href="/about/#process"]').length,1);
 assert.equal(decision.find('a[href="/contact/"]').length,1);
 assert.ok(!/guarantee|three star|five.star|certified|\$\d|1-2-10/i.test(decision.text()),'No unapproved rating, warranty or price expansion');
 const schema=JSON.parse($('script[type="application/ld+json"]').text());
 assert.equal(schema.name,'Bill Taute Homes');assert.equal(schema['@id'],'/#business');
 assert.equal($('link[rel="canonical"]').attr('href'),'/');
 assert.equal($('meta[name="robots"]').attr('content'),'noindex, nofollow');
 assert.equal(fs.readFileSync(folder+'/robots.txt','utf8'),'User-agent: *\nDisallow: /\n');
 for(const file of ['about/index.html','contact/index.html'])assert.ok(fs.existsSync(folder+'/'+file));
 assert.ok(load(fs.readFileSync(folder+'/about/index.html','utf8'))('#process').length);
 assert.equal(load(fs.readFileSync(folder+'/contact/index.html','utf8'))('form').attr('action'),'/test-sink');
 return {status:'PASSED',checks:['approved facts against original records','custom-home decision route','working local destinations','no unsupported claims','stable entity and canonical','intentional crawl restrictions preserved','safe form sink'],limitations:['Reconstructed local fixture, not a production CMS replica','Owner factual approval, live integrations, provider traffic and indexing unavailable']};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(checkSite(process.argv[2]),null,2));
