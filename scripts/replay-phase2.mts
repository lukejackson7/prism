import {writeFileSync,mkdirSync} from 'node:fs';
import {replayPhase2} from '../server/src/phase2Replay.js';
const result=replayPhase2();
mkdirSync('tmp/phase2',{recursive:true});
writeFileSync('tmp/phase2/replay.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({repairPattern:result.repairPattern,labelAudit:result.labelAudit,businesses:result.businesses.map((b:any)=>({name:b.name,auditId:b.auditId,opportunities:b.engine.opportunities.length,qualified:b.engine.opportunities.filter((o:any)=>o.state==='qualified').length,specialty:b.researchAfter.allocation.specialty})),output:'tmp/phase2/replay.json'},null,2));
