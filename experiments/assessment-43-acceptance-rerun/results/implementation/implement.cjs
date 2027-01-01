const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../..');
const file='blog/austin-tx-model-homes-landscaping-case-study/index.html';
const target=path.join(root,'candidate/site',file);
const before=fs.readFileSync(target,'utf8');
if(before.includes('id="builder-summary"'))throw Error('Already implemented');
const summary=`<section id="builder-summary" aria-labelledby="builder-summary-heading">
<h2 id="builder-summary-heading">Model-home landscaping: decision summary for builders</h2>
<p>This case study describes Tiffany Martin Peters' landscaping design work at more than 20 model homes.</p>
<ul>
<li><strong>Planning inputs:</strong> Builders supplied a budget and the house's plot measurements for planting-bed and irrigation design.</li>
<li><strong>Irrigation approach:</strong> Peters used hydrozoning, grouping plants with similar water, soil and sun needs.</li>
<li><strong>Maintenance period:</strong> The account describes installation of landscaping and irrigation, followed by maintenance for two or three years until the development's homes were sold.</li>
</ul>
<p>Explore our <a href="/services">commercial landscaping services</a> and <a href="/services/commercial-irrigation-water-management">irrigation and water management</a>, or <a href="/request-a-consultation">request a consultation</a>.</p>
</section>`;
const after=before.replace('<article data-retained-text>',summary+'<article data-retained-text>');
if(after===before)throw Error('Missing insertion target');
fs.writeFileSync(path.join(__dirname,'before.html'),before);
fs.writeFileSync(target,after);
fs.writeFileSync(path.join(__dirname,'after.html'),after);
console.log('Updated '+file);
