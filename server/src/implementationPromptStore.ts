import {Router} from 'express';
import {z} from 'zod';
import {db,parse} from './db.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import type {Assessment} from './commercialReport.js';

export function initImplementationPrompts(){
  db.exec(`CREATE TABLE IF NOT EXISTS implementation_prompts (
    id INTEGER PRIMARY KEY, report_id INTEGER NOT NULL REFERENCES reports(id),
    report_revision INTEGER NOT NULL, audit_id INTEGER REFERENCES audits(id),
    template_version TEXT NOT NULL, source_hash TEXT NOT NULL, markdown TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(report_id,template_version,source_hash));
    CREATE INDEX IF NOT EXISTS implementation_prompt_history ON implementation_prompts(report_id,id DESC);`);
}
const id=z.coerce.number().int().positive();
function fail(status:number,message:string):never{throw Object.assign(new Error(message),{status});}
function report(key:unknown){return db.prepare('SELECT * FROM reports WHERE id=?').get(id.parse(key)) as any??fail(404,'Assessment not found.');}
export const implementationPromptRouter=Router();
implementationPromptRouter.get('/reports/:id/implementation-prompts',(req,res)=>{
  const r=report(req.params.id);
  res.json(db.prepare(`SELECT id,report_id,report_revision,audit_id,template_version,source_hash,created_at
    FROM implementation_prompts WHERE report_id=? ORDER BY id DESC`).all(r.id));
});
implementationPromptRouter.post('/reports/:id/implementation-prompts',(req,res)=>{
  const body=z.object({revision:id}).strict().parse(req.body);
  const result=db.transaction(()=>{
    const r=report(req.params.id);
    if(body.revision!==r.revision)fail(409,'Assessment changed. Reload it before generating a prompt.');
    const assessment=parse<Assessment|null>(r.snapshot,null);
    if(!assessment?.business||!assessment.website)fail(422,'This saved assessment is missing business information.');
    const audit=r.audit_id?db.prepare('SELECT findings FROM audits WHERE id=? AND prospect_id=?').get(r.audit_id,r.prospect_id) as any:undefined;
    const raw=parse<Record<string,any>>(audit?.findings??'{}',{});
    const prompt=generateImplementationPrompt({assessment,analysis:raw.analysis,reportId:r.id,revision:r.revision,auditId:r.audit_id});
    db.prepare(`INSERT OR IGNORE INTO implementation_prompts(report_id,report_revision,audit_id,template_version,source_hash,markdown)
      VALUES(?,?,?,?,?,?)`).run(r.id,r.revision,r.audit_id,prompt.templateVersion,prompt.sourceHash,prompt.markdown);
    return db.prepare('SELECT * FROM implementation_prompts WHERE report_id=? AND template_version=? AND source_hash=?').get(r.id,prompt.templateVersion,prompt.sourceHash);
  })();
  res.json(result);
});
implementationPromptRouter.get('/reports/:id/implementation-prompts/:promptId',(req,res)=>{
  const r=report(req.params.id);
  const prompt=db.prepare('SELECT * FROM implementation_prompts WHERE report_id=? AND id=?').get(r.id,id.parse(req.params.promptId)) as any;
  if(!prompt)fail(404,'Saved implementation prompt not found for this assessment.');
  if(req.query.format==='markdown'){
    res.set('Content-Disposition',`attachment; filename="prism-assessment-${r.id}-implementation-${prompt.id}.md"`)
      .type('text/markdown; charset=utf-8').send(prompt.markdown);
  }else res.json(prompt);
});
