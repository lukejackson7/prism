// Offline saved-evidence index. No application initialization or network calls.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const ledger=JSON.parse(readFileSync('output/visibility-strategy-audit/answer-ledger.json','utf8'));
const fixture=JSON.parse(gunzipSync(readFileSync('server/src/fixtures/integrity-replay.json.gz')).toString());
const targets=[["Resilience", "resiliencehvac.com"], ["Alamo", "alamoaustinair.com"], ["Blue Premier", "bluepremierpools.com"], ["Strategic", "strategicairservices.com"], ["ATX Clima", "atxclima.com"], ["Stan's", "stansac.com"], ["Air Conditioning Specialists", "aircondspecialists.com"], ["ABA", "abaaustin.com"], ["Service Wizard", "servicewizardac.com"], ["Precision", "precisionheatac.com"], ["Houk", "houkac.com"], ["Efficient", "efficienttexas.com"], ["Air Majic", "airmajicservices.com"], ["City Wide", "citywideaustin.com"], ["ABC Home & Commercial", "abchomeandcommercial.com"], ["ABC Austin Service Express", "abcaustinacandheating.com"], ["Elite", "eliteaustinac.com"], ["Gold Eagle", "goldeagleservices.com"], ["Alpine", "austinalpine.com"], ["Bluebonnet", "bluebonnetac.com"], ["Wansley", "wansleyref.com"], ["Austral", "australhvac.com"], ["CG Service Pros", "cgservicepros.com"], ["TCH Mechanical", "tchmechanical.com"], ["Fox Service", "foxservice.com"]];
const result=targets.map(([name,host])=>{
 const matches=ledger.filter(r=>r.status==='confirmed'&&r.answer.toLowerCase().includes(host));
 return {name,host,confirmedAnswerReferenceCount:matches.length,responseIds:matches.map(r=>r.id),
 passages:matches.map(r=>({responseId:r.id,query:r.query,passages:r.answer.split(/\r?\n/).filter(line=>line.toLowerCase().includes(host))})),
 originalPages:fixture.businesses.flatMap(b=>b.raw.pages.filter(p=>p.url.includes(host)).map(p=>({auditId:b.auditId,url:p.url,title:p.title,description:p.description})))};
});
writeFileSync('docs/visibility-interventions/business-evidence.json',JSON.stringify(result,null,2)+'\n');
console.log(`Indexed ${result.length} businesses from saved evidence; reference counts are not recommendation counts.`);
