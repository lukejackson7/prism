import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {load} from 'cheerio';
import {reportHtml,type Assessment} from './commercialReport.js';
import {reportPriorities,defaultReportSettings} from './clientReports.js';
import {representativeSearches,competitiveInsights,reportFilename} from './clientEvidence.js';

const base:Assessment=JSON.parse(fs.readFileSync('server/fixtures/one-way-report.json','utf8'));
test('representative searches are verbatim, unique, evaluated purchasing questions from the saved measurement',()=>{
  const before=JSON.stringify(base),$=load(representativeSearches(base));
  const questions=$('li').map((_,e)=>$(e).text()).get();
  assert.equal(questions.length,2);
  assert.equal(new Set(questions).size,2);
  for(const q of questions)assert.ok(base.samples.some(s=>s.prompt===q&&s.recommendationEligible!==false&&!s.reviewRequired));
  assert.match($('.caption').text(),/2 selected examples.*6 distinct.*10 completed AI answers.*not the complete measurement sample/);
  assert.doesNotMatch(representativeSearches({...base,samples:base.samples.map(s=>({...s,reviewRequired:true}))}),/<li>/);
  assert.equal(JSON.stringify(base),before);
});

test('client assessment follows the requested section order, hides model IDs and fees, and retains internal evidence',()=>{
  const $=load(reportHtml(base));
  assert.deepEqual($('.page').first().find('h2').map((_,e)=>$(e).text()).get(),['Current AI visibility','Results by AI platform','Representative customer searches','Competitor comparison']);
  assert.deepEqual($('.page').last().find('h2').map((_,e)=>$(e).text()).get(),['Competitive insights','Prioritized recommendations','Proposed next steps','About this assessment']);
  assert.equal($('.next-steps li').length,4);
  for(const sample of base.samples)assert.ok(!$.text().includes(sample.model));
  assert.doesNotMatch($.text(),/\$\d|fee|payment|same-day repair|parts availability/i);
  for(const p of reportPriorities(base)){
    assert.ok(base.findings.some(f=>f.detail===p.finding));
    assert.ok(base.optimizationPlan?.businessOpportunities?.some(o=>o.work===p.work&&o.why===p.why));
    assert.ok($.text().includes(p.why));
  }
  const contact=load(reportHtml({...base,settings:{...defaultReportSettings,consultant:'Jane Smith',contact:'jane@example.org'}}));
  assert.match(contact('.contact').text(),/Jane Smith.*jane@example.org/);
  assert.equal($('.contact').length,0);
  assert.match(JSON.stringify(base),/gpt-6-luna/);
});

test('comparative claims require saved passages on both sides and matching measured competitors',()=>{
  const peer=base.competitorMetrics!.find(c=>c.recommendations>0)!;
  const comparison={problem:'Illustrative service page explains the scope but omits the quote requirements.',targetEvidence:[{url:base.website,excerpt:'Illustrative target service scope.'}],competitorEvidence:[{url:'https://peer.example/quotes',excerpt:'Send your event brief to request a quote.'}],work:'Confirm and publish the required quote information.'};
  const a:Assessment={...base,optimizationPlan:{...base.optimizationPlan!,competitors:[{name:peer.name,comparisons:[comparison]}]}};
  const html=competitiveInsights(a);
  assert.match(html,/The competitor documents/);
  assert.doesNotMatch(html,/Illustrative target service scope|Illustrative peer quote requirements/);assert.match(html,/Business source 1/);assert.match(html,/Competitor source 2/);
  assert.match(html,/not proof.*reasons for AI recommendations/);
  const comparativeScope:Assessment={...a,findings:[],optimizationPlan:{...a.optimizationPlan!,businessOpportunities:[{key:'services',comparativeFeature:'estimate',problem:comparison.problem,work:comparison.work}],competitors:[{name:peer.name,comparisons:[{...comparison,feature:'estimate'}]}]}};
  assert.equal(reportPriorities(comparativeScope).length,0,'A benchmark remains in competitive insights until agreed as implementation scope');
  assert.equal(reportPriorities({...comparativeScope,competitorMetrics:[]}).length,0);
  for(const altered of [{...a,competitorMetrics:[]},{...a,optimizationPlan:{...a.optimizationPlan!,competitors:[{name:peer.name,comparisons:[{...comparison,targetEvidence:[]}]}]}},{...a,optimizationPlan:{...a.optimizationPlan!,competitors:[{name:peer.name,comparisons:[{...comparison,competitorEvidence:[{url:'javascript:alert(1)',excerpt:'Unsafe link'}]}]}]}}]){
    assert.match(competitiveInsights(altered),/insufficient/);
    assert.doesNotMatch(competitiveInsights(altered),/The competitor documents|javascript:/);
  }
});

test('maintenance and partially verified claims cannot become major implementation priorities',()=>{
  const f={key:'spelling',label:'Spelling',detail:'A spelling mistake in the footer.',recommendation:'Correct the spelling.',status:'Improvement opportunity',severity:'medium',urls:[base.website],excerpts:['Footer spelling']};
  const a={...base,findings:[f],optimizationPlan:undefined};
  assert.equal(reportPriorities(a).length,0);
  assert.match(reportHtml(a),/Minor maintenance/);
  assert.match(reportHtml(a),/Correct the spelling/);
  const partial={...base,optimizationPlan:{...base.optimizationPlan!,businessOpportunities:base.optimizationPlan!.businessOpportunities!.map(o=>({...o,evidenceStatus:'Plausible hypothesis with partially verified support'}))}};
  assert.equal(reportPriorities(partial).length,0);
});

test('download names include business and assessment date, distinguish drafts and proposals, and prevent unsafe paths',()=>{
  assert.equal(reportFilename(base,true),'One-Way-Pest-Control-AI-Search-Visibility-Assessment-2026-12-17-Draft.pdf');
  assert.equal(reportFilename({...base,format:'proposal'}),'One-Way-Pest-Control-Implementation-Proposal-2026-12-17.pdf');
  assert.doesNotMatch(reportFilename({...base,business:'../../Café / Company\r\n"'}),/[\/\\\r\n"]/);
});
