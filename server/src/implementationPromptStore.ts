import {implementationTemplateVersion} from './implementationPlaybook.js';
import {Router} from 'express';
import {z} from 'zod';
import {db,parse} from './db.js';
import {generateImplementationPrompt} from './implementationPrompt.js';
import {implementationModules,servicePackages,limitLabels,supportsContentDevelopment} from '../../src/implementationConfiguration.js';
import type {Assessment} from './commercialReport.js';

export function initImplementationPrompts(){
  db.exec(`CREATE TABLE IF NOT EXISTS implementation_prompts (
    id INTEGER PRIMARY KEY, report_id INTEGER NOT NULL REFERENCES reports(id),
    report_revision INTEGER NOT NULL, audit_id INTEGER REFERENCES audits(id),
    template_version TEXT NOT NULL, source_hash TEXT NOT NULL, markdown TEXT NOT NULL,
    configuration TEXT, testing_markdown TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(report_id,template_version,source_hash));
    CREATE INDEX IF NOT EXISTS implementation_prompt_history ON implementation_prompts(report_id,id DESC);`);
  const columns=db.prepare('PRAGMA table_info(implementation_prompts)').all() as {name:string}[];
  for(const column of ['configuration','testing_markdown'])if(!columns.some(c=>c.name===column))
    db.exec(`ALTER TABLE implementation_prompts ADD COLUMN ${column} TEXT`);
}
const modulesSchema=z.array(z.enum(implementationModules.map(m=>m.id) as [typeof implementationModules[number]['id'],...typeof implementationModules[number]['id'][]])).max(13);
const limitsSchema=z.object({existingPages:z.number().int().nonnegative().nullable().optional(),contentAssets:z.number().int().nonnegative().optional(),outreachPitches:z.number().int().nonnegative().optional(),quarterlyResearchAssets:z.number().int().nonnegative().optional()}).strict();
const recurringSchema=z.object({
  reportingPeriod:z.string().max(6000).optional(),previousResults:z.string().max(6000).optional(),completedOptimizations:z.string().max(6000).optional(),
  newFindings:z.string().max(6000).optional(),competitorChanges:z.string().max(6000).optional(),visibilityTrends:z.string().max(6000).optional(),outstandingOpportunities:z.string().max(6000).optional(),
  remainingAllowances:limitsSchema.optional(),
}).strict();
const packageSchema=z.object({packageId:z.enum(['initial','foundation','growth','leadership']),modules:modulesSchema,contentDevelopment:z.boolean().optional(),limits:limitsSchema.optional(),recurring:recurringSchema.optional()}).strict().superRefine((c,ctx)=>{
  if(c.contentDevelopment&&!supportsContentDevelopment(c.packageId))ctx.addIssue({code:'custom',path:['contentDevelopment'],message:'Content Development is available in Initial Optimization, Growth and Category Leadership.'});
  const definition=servicePackages.find(p=>p.id===c.packageId)!;
  for(const key of Object.keys(limitLabels) as (keyof typeof limitLabels)[]){
    const ceiling=definition.limits[key],value=c.limits?.[key];
    if(value!==undefined&&ceiling!==null&&(value===null||value>ceiling))ctx.addIssue({code:'custom',path:['limits',key],message:'A customization cannot expand the service package allowance.'});
    const remaining=c.recurring?.remainingAllowances?.[key],effective=value??ceiling;
    if(remaining!==undefined&&effective!==null&&(remaining===null||remaining>effective))ctx.addIssue({code:'custom',path:['recurring','remainingAllowances',key],message:'Remaining allowance cannot exceed the configured allowance.'});
  }
  if(c.packageId==='initial'&&c.recurring)ctx.addIssue({code:'custom',path:['recurring'],message:'Recurring context applies only to monthly packages.'});
});
// Keep legacy API callers working without modifying their saved historical rows.
const configurationSchema=z.union([packageSchema,z.object({preset:z.enum(['standard','comprehensive','custom']),modules:modulesSchema}).strict()]);
const serialize=(row:any)=>({...row,historical:row.template_version!==implementationTemplateVersion,executionStatus:row.template_version!==implementationTemplateVersion?'Historical evidence interpretation; regenerate before implementation or testing':'Current evidence projection; factual and publishing approval still required',configuration:parse(row.configuration,null)});
const id=z.coerce.number().int().positive();
function fail(status:number,message:string):never{throw Object.assign(new Error(message),{status});}
function report(key:unknown){return db.prepare('SELECT * FROM reports WHERE id=?').get(id.parse(key)) as any??fail(404,'Assessment not found.');}
export const implementationPromptRouter=Router();
implementationPromptRouter.get('/reports/:id/implementation-prompts',(req,res)=>{
  const r=report(req.params.id);
  res.json(db.prepare(`SELECT id,report_id,report_revision,audit_id,template_version,source_hash,created_at,configuration
    FROM implementation_prompts WHERE report_id=? ORDER BY id DESC`).all(r.id).map(serialize));
});
implementationPromptRouter.post('/reports/:id/implementation-prompts',(req,res)=>{
  const body=z.object({revision:id,configuration:configurationSchema.optional()}).strict().parse(req.body);
  const result=db.transaction(()=>{
    const r=report(req.params.id);
    if(body.revision!==r.revision)fail(409,'Assessment changed. Reload it before generating a prompt.');
    const assessment=parse<Assessment|null>(r.snapshot,null);
    if(!assessment?.business||!assessment.website)fail(422,'This saved assessment is missing business information.');
    const audit=r.audit_id?db.prepare('SELECT findings FROM audits WHERE id=? AND prospect_id=?').get(r.audit_id,r.prospect_id) as any:undefined;
    const raw=parse<Record<string,any>>(audit?.findings??'{}',{});
    const prompt=generateImplementationPrompt({assessment,analysis:raw.analysis,pages:raw.pages,reportId:r.id,revision:r.revision,auditId:r.audit_id,configuration:body.configuration});
    db.prepare(`INSERT OR IGNORE INTO implementation_prompts(report_id,report_revision,audit_id,template_version,source_hash,markdown,configuration,testing_markdown)
      VALUES(?,?,?,?,?,?,?,?)`).run(r.id,r.revision,r.audit_id,prompt.templateVersion,prompt.sourceHash,prompt.markdown,JSON.stringify(prompt.configuration),prompt.testingMarkdown);
    return db.prepare('SELECT * FROM implementation_prompts WHERE report_id=? AND template_version=? AND source_hash=?').get(r.id,prompt.templateVersion,prompt.sourceHash);
  })();
  res.json(serialize(result));
});
implementationPromptRouter.get('/reports/:id/implementation-prompts/:promptId',(req,res)=>{
  const r=report(req.params.id);
  const prompt=db.prepare('SELECT * FROM implementation_prompts WHERE report_id=? AND id=?').get(r.id,id.parse(req.params.promptId)) as any;
  if(!prompt)fail(404,'Saved implementation prompt not found for this assessment.');
  const testing=req.query.kind==='testing';
  if(testing&&!prompt.testing_markdown)fail(422,'This historical version has no testing prompt. Generate a new version from the saved assessment.');
  if(req.query.format==='markdown'){
    res.set('Content-Disposition',`attachment; filename="prism-assessment-${r.id}-${testing?'testing':'implementation'}-${prompt.id}.md"`)
      .type('text/markdown; charset=utf-8').send(testing?prompt.testing_markdown:prompt.markdown);
  }else res.json(serialize(prompt));
});
