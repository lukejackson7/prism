import {Router} from 'express';
import {z} from 'zod';
import {db,parse} from './db.js';
import {optimizationPlan} from './optimization.js';
import {visibilityFor,eligibilityDecision,evidence} from './intelligenceStore.js';
import type {OpportunityReview} from './competitiveOpportunities.js';
import {freezeMeasurement,compareFrozenMeasurement} from './matchedResearch.js';
import {researchForCampaign} from './researchBudget.js';
import {independentCompletion} from './completionIdentity.js';

type Row=Record<string,any>;
export function initPhase2(){
  db.exec(`CREATE TABLE IF NOT EXISTS competitive_opportunity_reviews(id INTEGER PRIMARY KEY,audit_id INTEGER NOT NULL REFERENCES audits(id),record TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS matched_research_plans(id INTEGER PRIMARY KEY,prospect_id INTEGER NOT NULL REFERENCES prospects(id),report_id INTEGER NOT NULL REFERENCES reports(id),snapshot TEXT NOT NULL,repeat_campaign_id INTEGER REFERENCES measurement_campaigns(id),created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS matched_research_reviews(id INTEGER PRIMARY KEY,plan_id INTEGER NOT NULL REFERENCES matched_research_plans(id),kind TEXT NOT NULL,record TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);`);
}
export function savedOpportunityReviews(website:string):OpportunityReview[]{
  try{return (db.prepare('SELECT r.record FROM competitive_opportunity_reviews r JOIN audits a ON a.id=r.audit_id WHERE a.url=? ORDER BY r.id DESC').all(website) as Row[]).map(r=>JSON.parse(r.record));}catch{return [];}
}
const positive=z.coerce.number().int().positive();
const text=z.string().trim().min(1).max(16000);
const artifact=z.string().trim().min(12).max(2000);
const reviewSchema=z.object({opportunityId:z.string().length(24),revision:z.string().length(64),reviewer:text,independentReviewer:text,
  customerImpact:z.object({url:z.string().url(),excerpt:text.min(40),detail:text.min(40)}),ownerApprovalArtifact:artifact,accessArtifact:artifact,
  approvedFactsArtifact:artifact,independentReviewArtifact:artifact,comparatorEligibilityArtifact:artifact,scope:z.enum(['existing_page','new_content','external'])}).strict();
const fail=(message:string):never=>{throw Object.assign(Error(message),{status:409});};
export const phase2Router=Router();
phase2Router.post('/audits/:id/opportunity-reviews',(req,res)=>{
  const audit=db.prepare("SELECT * FROM audits WHERE id=? AND status='complete'").get(positive.parse(req.params.id)) as Row|undefined;
  if(!audit?.prospect_id)fail('Select a completed business audit.');
  const review={...reviewSchema.parse(req.body),reviewedAt:new Date().toISOString()};
  if(review.reviewer===review.independentReviewer)fail('Independent review requires a separate reviewer.');
  const campaignId=req.query.campaignId===undefined?undefined:positive.parse(req.query.campaignId);
  const raw=parse<Row>(audit!.findings,{}),plan=optimizationPlan(raw,visibilityFor(audit!.prospect_id,campaignId));
  const candidate=plan.competitiveIntelligence.opportunities.find(o=>o.id===review.opportunityId&&o.revision===review.revision);
  if(!candidate)fail('Opportunity evidence changed or no attributable opportunity exists. Refresh the assessment.');
  if(!(raw.pages??[]).some((p:Row)=>p.url===review.customerImpact.url&&String(p.text??'').includes(review.customerImpact.excerpt)))fail('Customer impact must reference an exact saved page passage; retain the independent buyer-task artifact in the review.');
  const id=db.prepare('INSERT INTO competitive_opportunity_reviews(audit_id,record) VALUES(?,?)').run(audit!.id,JSON.stringify(review)).lastInsertRowid;
  res.status(201).json({id,review});
});
phase2Router.post('/reports/:id/measurement-plans',(req,res)=>{
  const report=db.prepare('SELECT * FROM reports WHERE id=?').get(positive.parse(req.params.id)) as Row|undefined;
  if(!report)fail('Report not found.');
  const body=z.object({outcomeWindow:text,stopRule:text,implementer:text.optional(),independentReviewer:text.optional(),implementationEvidence:artifact.optional(),independentCompletionEvidence:artifact.optional(),liveAt:z.string().datetime().optional()}).strict().parse(req.body);
  if(body.independentCompletionEvidence&&!independentCompletion(body))fail('Completion requires distinct implementer and independent reviewer identities and complete publication evidence.');
  const doc=JSON.parse(report!.snapshot),p=db.prepare('SELECT * FROM prospects WHERE id=?').get(report!.prospect_id) as Row;
  const runs=evidence(p.market_id).filter(r=>doc.campaignId&&r.campaign_id===doc.campaignId||doc.samples.some((s:Row)=>s.responseId===r.id));
  const snapshot=freezeMeasurement(runs.map(r=>{const saved=doc.samples.find((s:Row)=>s.responseId===r.id);
    if(!saved)return {...r,includeAsBaseline:false,eligibility:eligibilityDecision(p,r)};
    return {...r,
    classification:saved.classification,recommended:saved.recommended,mentioned:saved.mentioned,cited:saved.cited,reviewRequired:saved.reviewRequired,
    eligibility:saved.eligibility??eligibilityDecision(p,r),eligibilitySnapshotBasis:saved.eligibility?'Original report snapshot':'Current evidence checked at freeze; original historical eligibility unavailable'};}),body);
  if(!snapshot.conditions.length)fail('No baseline with complete model, channel, configuration and supported eligibility.');
  const id=Number(db.prepare('INSERT INTO matched_research_plans(prospect_id,report_id,snapshot) VALUES(?,?,?)').run(p.id,report!.id,JSON.stringify(snapshot)).lastInsertRowid);
  res.status(201).json({id,...snapshot});
});
phase2Router.get('/measurement-plans/:id',(req,res)=>{
  const plan=db.prepare('SELECT * FROM matched_research_plans WHERE id=?').get(positive.parse(req.params.id)) as Row|undefined;
  if(!plan)fail('Measurement plan not found.');
  const p=db.prepare('SELECT * FROM prospects WHERE id=?').get(plan!.prospect_id) as Row;
  const snapshot=JSON.parse(plan!.snapshot);
  const reviews=(db.prepare('SELECT kind,record FROM matched_research_reviews WHERE plan_id=? ORDER BY id DESC').all(plan!.id) as Row[]).map(r=>({kind:r.kind,...JSON.parse(r.record)}));
  const completion=reviews.find(r=>r.kind==='completion'&&independentCompletion(r));
  const accuracy=(responseId:number)=>reviews.find(r=>r.kind==='accuracy'&&r.responseId===responseId)?.state;
  const observed=visibilityFor(p.id,plan!.repeat_campaign_id??0).observations.map(o=>({...o,factualAccuracy:accuracy(o.id)??'unreviewed'}));
  const projection={...snapshot,implementationStatus:independentCompletion(snapshot)?'independently_recorded':'not_independently_recorded',conditions:snapshot.conditions.map((c:Row)=>({...c,factualAccuracy:accuracy(c.responseId)??c.factualAccuracy})),...(completion?{...completion,implementationStatus:'independently_recorded'}:{})};
  res.json({id:plan!.id,snapshot,reviews,repeatCampaignId:plan!.repeat_campaign_id,comparison:compareFrozenMeasurement(projection,observed)});
});
phase2Router.post('/measurement-plans/:id/completion',(req,res)=>{
  const id=positive.parse(req.params.id);
  if(!db.prepare('SELECT 1 FROM matched_research_plans WHERE id=?').get(id))fail('Measurement plan not found.');
  const body=z.object({implementer:text,independentReviewer:text,implementationEvidence:artifact,independentCompletionEvidence:artifact,liveAt:z.string().datetime()}).strict().parse(req.body);
  if(!independentCompletion(body))fail('Completion requires a separate independent reviewer.');
  db.prepare("INSERT INTO matched_research_reviews(plan_id,kind,record) VALUES(?,'completion',?)").run(id,JSON.stringify({...body,recordedAt:new Date().toISOString()}));
  res.status(201).json({implementationStatus:'independently_recorded',visibilityImprovement:'unestablished'});
});
phase2Router.post('/measurement-plans/:id/accuracy-reviews',(req,res)=>{
  const id=positive.parse(req.params.id),plan=db.prepare('SELECT * FROM matched_research_plans WHERE id=?').get(id) as Row|undefined;
  if(!plan)fail('Measurement plan not found.');
  const body=z.object({responseId:positive,state:z.enum(['correct','incorrect','partially_correct','unreviewed']),reviewer:text,answerPassage:text,evidenceArtifact:artifact,detail:text}).strict().parse(req.body);
  const baseline=JSON.parse(plan!.snapshot).conditions.some((c:Row)=>c.responseId===body.responseId);
  const response=db.prepare('SELECT r.campaign_id,s.answer FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.id=?').get(body.responseId) as Row|undefined;
  if(!response||!baseline&&(!plan!.repeat_campaign_id||response.campaign_id!==plan!.repeat_campaign_id)||!response.answer.includes(body.answerPassage))fail('Select an exact answer passage from this baseline or repeat campaign.');
  db.prepare("INSERT INTO matched_research_reviews(plan_id,kind,record) VALUES(?,'accuracy',?)").run(id,JSON.stringify({...body,recordedAt:new Date().toISOString()}));
  res.status(201).json({recorded:true});
});
// Preparation is local only. The existing estimate/token/approved-run flow is
// the only way to spend; the linked operation keeps its remaining budget.
phase2Router.post('/measurement-plans/:id/prepare-repeat',(req,res)=>{
  z.object({prepare:z.literal(true)}).strict().parse(req.body);
  const result=db.transaction(()=>{
    const plan=db.prepare('SELECT * FROM matched_research_plans WHERE id=?').get(positive.parse(req.params.id)) as Row|undefined;
    if(!plan)fail('Measurement plan not found.');
    if(plan!.repeat_campaign_id)return {campaignId:plan!.repeat_campaign_id,reused:true};
    const snapshot=JSON.parse(plan!.snapshot),conditions=snapshot.conditions;
    const markets=[...new Set(conditions.map((c:Row)=>c.market_id))];
    if(markets.length!==1)fail('Repeat one market at a time.');
    const id=Number(db.prepare('INSERT INTO measurement_campaigns(market_id,name) VALUES(?,?)').run(markets[0],'Matched repeat of report '+plan!.report_id).lastInsertRowid);
    for(const version of new Set(conditions.map((c:Row)=>c.version_id)))db.prepare('INSERT INTO campaign_prompts VALUES(?,?)').run(id,version);
    db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('phase2.frozenCampaign.'+id,JSON.stringify(conditions));
    const prior=conditions[0].campaign_id;
    const authorization=researchForCampaign(prior);
    if(authorization){
      db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('research.marketCampaign.'+id,authorization);
      db.prepare('INSERT INTO settings(key,value) VALUES(?,?)').run('phase2.parentCampaign.'+id,String(prior));
    }
    db.prepare('UPDATE matched_research_plans SET repeat_campaign_id=? WHERE id=?').run(id,plan!.id);
    return {campaignId:id,marketId:markets[0],questions:conditions.map((c:Row)=>({versionId:c.version_id,provider:c.provider,query:c.query})),paidRequestsStarted:0};
  })();res.status(201).json(result);
});
