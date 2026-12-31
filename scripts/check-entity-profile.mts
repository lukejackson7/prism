// Independent read-only verification: no planner, implementer or shared checks.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
export function checkProfile(folder:string){
 const read=(file:string)=>JSON.parse(readFileSync(folder+'/'+file,'utf8'));
 const approval=read('approval.json'),baseline=read('baseline.json'),current=read('profile.json'),official=read('official.json');
 assert.equal(approval.environment,'synthetic-isolated-profile');
 assert.equal(approval.field,'phone');assert.equal(approval.targetId,baseline.id);
 assert.equal(approval.before,baseline.phone);assert.equal(approval.after,official.phone);
 assert.equal(current.phone,official.phone);assert.notEqual(current.phone,baseline.phone);
 assert.deepEqual({...current,phone:baseline.phone},baseline,'Only the exact approved field may change');
 assert.deepEqual(read('other-profile.json'),read('other-baseline.json'),'Other businesses remain unchanged');
 assert.ok(!('rating' in current)&&!('certification' in current),'No authority is manufactured');
 return {status:'PASSED',checks:['specific approved profile field','current fact against separate official fixture','substantive before/after change','unrelated fields and business preserved','no fabricated reputation or credentials'],
  limitations:['Synthetic local profile, no real account or production authorization','No live publisher, crawler, indexing or visibility result tested']};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(checkProfile(process.argv[2]),null,2));
