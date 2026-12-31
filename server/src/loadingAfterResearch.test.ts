import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../../scripts/research-fixture.js';
import {one,write,visibilityWork} from './intelligenceStore.js';
import {researchWork} from './research.js';
let f:Awaited<ReturnType<typeof fixture>>,transport:typeof fetch;
before(async()=>{transport=globalThis.fetch;f=await fixture();});
after(()=>f?.close());

test('finished research reuses actual visibility inputs across task and billing updates, but rechecks changed questions',async()=>{
  const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:4,approved:true});
  // Observe the worker directly: polling the full API here would warm the view
  // before the test and hide the first-open regression we need to prevent.
  let finished=false;
  for(let n=0;n<200;n++){
    const saved=JSON.parse(one('SELECT value FROM settings WHERE key=?','research.operation.'+start.id)!.value);
    if(['complete','partially_complete'].includes(saved.phase)&&one('SELECT state FROM research_jobs WHERE operation_id=?',start.id)?.state==='idle'){finished=true;break;}
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  assert.ok(finished,'Isolated research must finish');
  const builds=researchWork.snapshots,readyAggregations=visibilityWork.aggregations;
  const root='/research/'+start.id,before=await f.call(root+'?view=summary');
  assert.equal(researchWork.snapshots,builds,'The worker must prepare the table before its first open');
  assert.equal(visibilityWork.aggregations,readyAggregations);
  const aggregations=visibilityWork.aggregations,paid=JSON.stringify(f.calls);
  write('UPDATE research_tasks SET attempts=attempts+1 WHERE operation_id=?',start.id);
  const progress=await f.call(root+'?view=summary');
  assert.equal(visibilityWork.aggregations,aggregations,'Task checkpoints must not rerun unchanged answer eligibility');
  assert.deepEqual(progress.results.map((r:any)=>r.visibility),before.results.map((r:any)=>r.visibility));
  const run=one('SELECT run_id FROM research_request_budgets WHERE operation_id=? LIMIT 1',start.id)!;
  write('UPDATE provider_usage SET reported=coalesce(reported,reserved)+0.001 WHERE run_id=?',run.run_id);
  const billing=await f.call(root+'?view=summary');
  assert.equal(visibilityWork.aggregations,aggregations,'Billing changes must not rerun answer classification');
  assert.notEqual(billing.reportedCharges,progress.reportedCharges,'Financial presentation must still refresh');
  const version=one('SELECT id FROM prompt_versions WHERE id=?',before.groups[0].versionIds[0])!;
  write('UPDATE prompt_versions SET service=? WHERE id=?','Unsupported specialty outside this service',version.id);
  await f.call(root+'?view=summary');
  assert.ok(visibilityWork.aggregations>aggregations,'Changed eligibility inputs must rebuild observations');
  assert.equal(JSON.stringify(f.calls),paid,'Results loading never dispatches research');
});

test('large business assessments negotiate compression without omitting evidence or changing the default response',async()=>{
  const start=await f.call('/research',{kind:'find',industry:'Roofing',location:'Austin',count:10,maxBudget:4,approved:true});
  const full=await f.wait(start.id),business=full.results[0],path=f.root+'/api/research/'+start.id+'?view=summary&businessId='+business.id;
  const plain=await transport(path,{headers:{'Accept-Encoding':'identity'}}),original=await plain.json();
  const zipped=await transport(path,{headers:{'Accept-Encoding':'gzip'}}),decoded=await zipped.json();
  assert.equal(plain.headers.get('content-encoding'),null);
  assert.equal(zipped.headers.get('content-encoding'),'gzip');
  assert.match(zipped.headers.get('vary')??'',/Accept-Encoding/);
  assert.ok(Number(zipped.headers.get('content-length'))<Number(plain.headers.get('content-length'))/2);
  assert.deepEqual(decoded,original,'Compression is a transport change, never an evidence projection');
  const detail=decoded.results.find((r:any)=>r.id===business.id);
  assert.deepEqual(detail.findings,business.findings);assert.deepEqual(detail.optimizationPlan,business.optimizationPlan);
});
