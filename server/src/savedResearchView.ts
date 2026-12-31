import {db,parse} from './db.js';
type Row=Record<string,any>;

// Read table-sized fields in SQLite. Loading a saved list must not deserialize
// or rebuild every full strategy, source corpus and implementation dossier.
export function savedPlanSummary(operationId:string,businessId:number):Row{
 const row=db.prepare(`SELECT json_object(
  'opportunities',json((SELECT json_group_array(json_object('key',json_extract(value,'$.key'))) FROM json_each(s.value,'$.opportunities') WHERE type='object')),
  'businessOpportunities',json((SELECT json_group_array(json_object('key',json_extract(value,'$.key'))) FROM json_each(s.value,CASE WHEN json_type(s.value,'$.businessOpportunities')='array' THEN '$.businessOpportunities' ELSE '$.opportunities' END) WHERE type='object')),
  'priorities',json(CASE WHEN json_type(s.value,'$.priorities[0]')='object' THEN json_array(json_object('problem',json_extract(s.value,'$.priorities[0].problem'),'work',json_extract(s.value,'$.priorities[0].work'))) ELSE '[]' END),
  'prospectAssessment',json_object('decision',json_extract(s.value,'$.prospectAssessment.decision')),
  'nextAction',json_extract(s.value,'$.nextAction'),
  'holisticStrategy',json_object('ecosystemResearch',json_object('expiresAt',json_extract(s.value,'$.holisticStrategy.ecosystemResearch.expiresAt'),
   'dispatchCoverage',json((SELECT json_group_array(json_object('status',json_extract(value,'$.status'))) FROM json_each(s.value,'$.holisticStrategy.ecosystemResearch.dispatchCoverage') WHERE type='object'))))
 ) payload FROM settings s WHERE s.key=? AND json_valid(s.value) AND json_type(s.value,'$.opportunities')='array'`).get('research.plan.'+operationId+'.'+businessId) as Row|undefined;
 if(row)return {...parse<Row>(row.payload,{}),assessmentState:'saved'};
 return {assessmentState:'unavailable',opportunities:[],businessOpportunities:[],priorities:[],prospectAssessment:{decision:'Open business assessment'},
  nextAction:'Open this business to load its saved evidence and assess implementation scope.',holisticStrategy:{ecosystemResearch:{dispatchCoverage:[]}}};
}

let initialized=false;
function cacheTable(){
 if(initialized)return;
 db.exec(`CREATE TABLE IF NOT EXISTS research_summary_cache(operation_id TEXT PRIMARY KEY,signature TEXT NOT NULL,payload TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS research_saved_plan_revision(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL);
  INSERT OR IGNORE INTO research_saved_plan_revision VALUES(1,0);`);
 for(const action of ['INSERT','UPDATE','DELETE']){
  const condition=action==='UPDATE'?"(NEW.key LIKE 'research.plan.%' OR OLD.key LIKE 'research.plan.%') AND (OLD.key IS NOT NEW.key OR OLD.value IS NOT NEW.value)":(action==='DELETE'?'OLD':'NEW')+".key LIKE 'research.plan.%'";
  db.exec(`CREATE TRIGGER IF NOT EXISTS saved_plan_view_${action} AFTER ${action} ON settings WHEN ${condition} BEGIN UPDATE research_saved_plan_revision SET revision=revision+1 WHERE id=1; END;`);
 }
 initialized=true;
}
// Derived plan writes invalidate views without invalidating visibility aggregation.
export function savedPlanRevision(){try{cacheTable();return (db.prepare('SELECT revision FROM research_saved_plan_revision WHERE id=1').get() as Row).revision;}catch{return 0;}}
export function savedSummary(operationId:string,signature:string):Row|undefined{
 try{cacheTable();const row=db.prepare('SELECT payload FROM research_summary_cache WHERE operation_id=? AND signature=?').get(operationId,signature) as Row|undefined;
  const value=row?JSON.parse(row.payload):undefined;
  return value?.id===operationId&&Array.isArray(value.results)&&value.results.every((r:Row)=>r&&r.optimizationPlan&&r.visibility)&&typeof value.counts?.verified==='number'&&Array.isArray(value.searches?.requests)&&Array.isArray(value.tasks)?value:undefined;
 }catch{return undefined;}
}
export function saveSummary(operationId:string,signature:string,data:unknown){
 try{cacheTable();db.prepare('INSERT OR REPLACE INTO research_summary_cache VALUES(?,?,?)').run(operationId,signature,JSON.stringify(data));
  db.exec(`DELETE FROM research_summary_cache WHERE rowid IN (SELECT rowid FROM (SELECT rowid,row_number() OVER (ORDER BY rowid DESC) n,sum(length(CAST(payload AS BLOB))) OVER (ORDER BY rowid DESC) bytes FROM research_summary_cache) WHERE n>24 OR bytes>33554432)`);
 }catch{/* An optional view cache never prevents opening the original saved research. */}
}
