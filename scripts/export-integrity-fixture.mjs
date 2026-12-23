import Database from 'better-sqlite3';
import {writeFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const db=new Database('data/aeo.db',{readonly:true});
const businesses=db.prepare("select id,business_name,website,industry,aliases from prospects where business_name like '%Strategic Air%' or business_name like '%ATX Clima%' or business_name like '%Resilience%' or business_name like '%Blue Premier%' or business_name like '%Alamo Austin%'").all().map(p=>{
 const audit=db.prepare("select id,findings from audits where prospect_id=? and status='complete' order by id desc limit 1").get(p.id);
 const report=db.prepare('select snapshot from reports where prospect_id=? order by id desc limit 1').get(p.id);
 return {...p,auditId:audit.id,raw:JSON.parse(audit.findings),assessment:report?JSON.parse(report.snapshot):null};
});
const responses=db.prepare('select r.*,v.query,v.service,v.location,v.intent,m.market_id,m.provider from provider_responses r join market_runs m on m.id=r.id join prompt_versions v on v.id=m.version_id where r.id between 681 and 692').all().map(r=>({...r,citations:db.prepare('select url from response_citations where response_id=?').all(r.id).map(c=>c.url)}));
const peers=db.prepare('select id,business_name,website,aliases from prospects where market_id=?').all(responses[0].market_id);
const fixture={sourceCommit:'b41e475',method:'Read-only saved evidence export. No provider calls. Historical source rows preserved.',businesses,responses,peers};
const bytes=Buffer.from(JSON.stringify(fixture));writeFileSync('server/src/fixtures/integrity-replay.json.gz',gzipSync(bytes));
writeFileSync('server/src/fixtures/integrity-replay.manifest.json',JSON.stringify({sourceCommit:fixture.sourceCommit,sha256:createHash('sha256').update(bytes).digest('hex'),audits:businesses.map(b=>({name:b.business_name,id:b.auditId})),responses:responses.map(r=>r.id),peers},null,2));
console.log(JSON.stringify({audits:businesses.map(b=>({id:b.auditId,name:b.business_name,report:!!b.assessment})),peers},null,2));db.close();
