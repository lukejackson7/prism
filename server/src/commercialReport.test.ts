import test from 'node:test';
import assert from 'node:assert/strict';
import {reportHtml,priorityFindings,type Assessment,type Observation} from './commercialReport.js';
const finding=(label:string,status:string,severity:string,urls=['https://fixture.example/services']):Observation=>({label,status,severity,urls,detail:'Observed evidence',recommendation:'Improve the service page',excerpts:[]});
const assessment:Assessment={format:'executive',business:'Fixture Business',website:'https://fixture.example/services?long=address',date:'2026-12-14',title:'Assessment',summary:'A complete executive summary without truncation. '.repeat(14),plan:'Agree implementation scope and verify completed work.',technical:72,pages:4,auditDate:'2026-12-14',visibility:null,count:0,samples:[],findings:[finding('Uncertain critical','Needs review','critical'),finding('Low priority','Confirmed issue','low'),finding('High priority','Confirmed issue','high'),finding('Medium priority','Confirmed issue','medium'),finding('Unsupported critical','Confirmed issue','critical',[])],limitations:[],delivered:[],competitors:[],consultant:'Consultant / hello@fixture.example'};
test('executive website-only assessment excludes charts, unverified priorities and invented visibility',()=>{
  const html=reportHtml(assessment);
  assert.match(html,/Website assessment - visibility not measured/);
  assert.match(html,/AI search visibility has not been measured/);
  assert.doesNotMatch(html,/class="bar-row"|Uncertain critical|Unsupported critical/);
  assert.ok(html.includes(assessment.summary));
  assert.match(html,/hello@fixture.example/);
  assert.deepEqual(priorityFindings(assessment.findings).map(f=>f.label),['High priority','Medium priority','Low priority']);
});
test('executive measured assessment reports zero recommendations with sample and compares only equal eligible samples',()=>{
  const samples=Array.from({length:4},()=>({provider:'openai',model:'fixture',prompt:'Who provides repairs locally?',configuration:'fixture',mentioned:false,recommended:false,cited:false,excerpt:'',urls:[],source:'API',date:'2026-12-14'}));
  const html=reportHtml({...assessment,samples,count:4,visibility:0,competitorMetrics:[{name:'Comparable Peer',count:4,recommendations:2,comparableRecommendations:true},{name:'Incomparable Peer',count:2,recommendations:2}]});
  assert.match(html,/0 recommendations \/ 4 classifiable searches/);
  assert.match(html,/0%/);assert.match(html,/50% \(2\/4\)/);assert.match(html,/Comparable Peer/);
  assert.doesNotMatch(html,/Incomparable Peer|visibility not measured|AI search visibility has not been measured/);
});
