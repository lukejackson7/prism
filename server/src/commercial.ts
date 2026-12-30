import {evidenceAdmission} from './evidenceAdmission.js';
import {sharedComparison} from './competitorComparison.js';
import {validatedAssessment} from './assessmentAccuracy.js';
import {reportFilename} from './clientEvidence.js';
import {matchedMeasurements} from './reportComparisons.js';
import {assessmentCoverage} from './assessmentCoverage.js';
import {defaultReportSettings} from './clientReports.js';
import {qualifiedProposal} from './clientReports.js';
import {metricText,observationText} from '../../src/visibilityMetrics.js';
import { Router } from 'express';
import { z } from 'zod';
import { db, parse } from './db.js';
import { visibilityFor } from './intelligence.js';
import {optimizationPlan} from './optimization.js';
import {refreshedFindings} from './crawlEvidence.js';
import {currentVerification,researchVerification} from './verification.js';
import { publicUrl, renderPdf, reportHtml, sampleMetrics, type ReportSettings, type Assessment, type Observation, type Sample } from './commercialReport.js';

export function initCommercial() {
  db.transaction(() => db.exec(`
    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY, prospect_id INTEGER NOT NULL REFERENCES prospects(id),
      audit_id INTEGER REFERENCES audits(id), status TEXT NOT NULL DEFAULT 'Draft',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, approved_at TEXT,
      revision INTEGER NOT NULL DEFAULT 1, snapshot TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS reports_prospect ON reports(prospect_id,id DESC);
    CREATE TABLE IF NOT EXISTS commercial_sales (
      prospect_id INTEGER PRIMARY KEY REFERENCES prospects(id), draft TEXT NOT NULL,
      implementation_fee REAL, monthly_fee REAL, follow_up TEXT, opted_out INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS outreach_history (
      id INTEGER PRIMARY KEY, prospect_id INTEGER NOT NULL REFERENCES prospects(id),
      recorded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, detail TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY, prospect_id INTEGER NOT NULL UNIQUE REFERENCES prospects(id),
      services TEXT NOT NULL, implementation_fee REAL, monthly_fee REAL,
      start_date TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Active',
      baseline_report_id INTEGER REFERENCES reports(id), next_reporting_date TEXT, notes TEXT NOT NULL DEFAULT '');
    CREATE TABLE IF NOT EXISTS commercial_activity (
      id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients(id),
      kind TEXT NOT NULL, detail TEXT NOT NULL, date TEXT NOT NULL, amount REAL, payment_url TEXT,
      completed_at TEXT);
  `))();
  db.transaction(()=>{
    const columns=new Set((db.prepare('PRAGMA table_info(clients)').all() as any[]).map(c=>c.name));
    for(const [name,spec] of Object.entries({next_monitoring_date:'TEXT',current_report_id:'INTEGER REFERENCES reports(id)',payment_status:"TEXT NOT NULL DEFAULT 'Not recorded'",external_payment_url:"TEXT NOT NULL DEFAULT ''"}))
      if(!columns.has(name))db.exec('ALTER TABLE clients ADD COLUMN '+name+' '+spec);
  })();
}

const key = z.coerce.number().int().positive();
const note = z.string().trim().max(10000);
const date = z.string().date();
const fee = z.number().finite().nonnegative().max(1e10).nullable();
const optionalDate = date.nullable().default(null);
const formClient = z.object({services:note.min(1), implementation_fee:fee, monthly_fee:fee,
  start_date:date, status:z.enum(['Active','Paused','Ended']).default('Active'),
  next_reporting_date:optionalDate,next_monitoring_date:optionalDate,current_report_id:key.nullable().default(null),payment_status:z.enum(['Not recorded','Pending','Paid','Overdue']).default('Not recorded'),external_payment_url:z.string().max(2000).default(''), notes:note.default(''), baseline_report_id:key.nullable().default(null)});
const fail = (code:number, message:string):never => {throw Object.assign(new Error(message),{status:code});};
function row(sql:string,...args:(string|number)[]):any {
  return db.prepare(sql).get(...args) ?? fail(404,'Record not found.');
}
const prospect = (id:number) => row('SELECT * FROM prospects WHERE id=?',id);
const report = (id:number) => {
  const r=row('SELECT * FROM reports WHERE id=?',id);
  const raw=parse<any>(db.prepare('SELECT findings FROM audits WHERE id=?').pluck().get(r.audit_id) as string??'{}',{});
  return {...r,snapshot:JSON.stringify(validatedAssessment(JSON.parse(r.snapshot),raw.pages??[]))};
};
function reportVerification(r:any){
  const doc=JSON.parse(r.snapshot);let campaign=doc.campaignId;
  if(campaign===undefined&&doc.samples?.length){
    const sample=doc.samples[0],configuration=parse<any[]>(sample.configuration,[]);
    campaign=(db.prepare('SELECT campaign_id FROM market_runs WHERE market_id=? AND version_id=? AND provider=? AND requested_at=? LIMIT 1').get(configuration[0]??0,configuration[1]??0,sample.provider,sample.date) as any)?.campaign_id;
  }
  const current=campaign?researchVerification(r.prospect_id,campaign):undefined;
  return {currentVerification:current,verificationReviewRequired:!!doc.count&&current?.commercialEligible===false};
}
function requireCurrentVerification(r:any){if(reportVerification(r).verificationReviewRequired)fail(409,'Business verification changed. Create a new report from current evidence before approving or sharing this saved assessment. The historical report is preserved.');}
const strings = (a:unknown):string[] => Array.isArray(a) ? a.filter((v):v is string=>typeof v==='string') : [];
const rows = (a:unknown):Record<string,any>[] => Array.isArray(a) ? a.filter(v=>v && typeof v==='object') : [];
function observations(raw:any):Observation[] {
  return rows(refreshedFindings(raw)).map(f=>{
    const evidence = rows(f.evidence);
    return {key:f.key,details:f.details,label:String(f.label ?? f.title ?? f.key ?? ''), detail:String(f.detail ?? f.description ?? ''),
      severity:String(f.severity ?? 'info'), status:String(f.status ?? 'Needs review'),
      urls:[...new Set([...strings(f.urls),f.url,...evidence.map(e=>e.url)].map(publicUrl).filter(Boolean))],
      excerpts:[...new Set(strings([f.excerpt,...evidence.map(e=>e.excerpt)]))],
      recommendation:/^(confirmed|confirmed issue|improvement opportunity|needs review|observation)$/i.test(f.status) ? String(f.recommendation ?? '') : ''};
  });
}
function auditData(id:number,auditId?:number) {
  const audit = auditId ? row('SELECT * FROM audits WHERE prospect_id=? AND id=?',id,auditId)
    : db.prepare("SELECT * FROM audits WHERE prospect_id=? AND status='complete' ORDER BY id DESC LIMIT 1").get(id) as any;
  const raw = parse<any>(audit?.findings ?? '{}',{});
  if (auditId && (audit.status!=='complete' || !raw.pages?.length)) fail(422,'Choose a completed audit with observed pages.');
  return {audit,raw,pages:rows(raw.pages).length};
}
function sampleDetails(v:ReturnType<typeof visibilityFor>):Sample[] {
  const config=db.prepare(`SELECT r.provider,r.channel,r.version_id,r.market_id,r.requested_model,r.requested_at,r.configuration,s.model
    FROM market_runs r JOIN provider_responses s ON s.id=r.id WHERE r.id=?`);
  const links=db.prepare('SELECT url FROM response_citations WHERE response_id=?');
  return v.observations.map(o=>{
    const r=config.get(o.id) as Record<string,string>;
    return {responseId:o.id,provider:r.provider,model:r.model,source:r.channel,prompt:o.query,
      configuration:JSON.stringify([r.market_id,r.version_id,r.configuration||r.requested_model]),date:r.requested_at,
      eligibility:(o as any).eligibility,service:o.service,location:o.location,intent:o.intent,versionId:o.versionId,
      mentioned:Boolean(o.mentioned),recommended:Boolean(o.recommended),cited:Boolean(o.cited),reviewRequired:Boolean(o.reviewRequired),classification:o.classification,recommendationEligible:o.recommendationEligible,
      excerpt:o.excerpt,urls:(links.pluck().all(o.id) as string[]).map(publicUrl).filter(Boolean)};
  });
}
export function assessment(id:number,auditId?:number,campaignId?:number) {
  const p = prospect(id);
  const {audit,raw,pages} = auditData(id,auditId);
  const v = visibilityFor(id,campaignId);
  const verification=researchVerification(id,v.campaignId||campaignId||0)??currentVerification(raw,p,p.industry||'',p.location||'');
  const optimization=optimizationPlan({...raw,verification,industry:p.industry},v,raw);
  if (!pages && !v.count) fail(422,'Complete a website audit or an eligible visibility test first.');
  const findings = pages ? observations(raw) : [];
  const actions = optimization.initialProject.oneDayScope.recommended;
  const delivered = db.prepare(`SELECT a.detail,coalesce(a.completed_at,a.date) AS date FROM commercial_activity a
    JOIN clients c ON c.id=a.client_id WHERE c.prospect_id=? AND (a.kind='Deliverable' OR a.completed_at IS NOT NULL)
    ORDER BY date DESC,a.id DESC`).all(id) as {detail:string;date:string}[];
  const doc:Assessment = {industry:p.industry,services:(raw.analysis?.services??[]).map((s:any)=>s.value),business:p.business_name, website:p.website,date:new Date().toISOString(),
    title:v.count ? 'AI Search Visibility Assessment' : 'Website Readiness Assessment',
    summary:v.count?`${p.business_name}: ${metricText(v)}. ${observationText(v)} ${metricText(v,'mention')}. ${metricText(v,'citation')}. ${pages} website pages were assessed. ${actions.length} evidence-supported improvement priorities support the proposed work. Results describe this sample and may vary in future searches.`:`This website assessment covers ${pages} sampled pages for ${p.business_name}. ${actions.length} evidence-supported improvement priorities support the proposed work. AI recommendation visibility has not been measured.`,
    plan:actions.length ? actions.map(o=>o.work).join('\n')+' Confirm required business facts and publishing access before implementation. Record completed work and compare separately authorized follow-up measurements.' : 'No commercially meaningful AEO implementation proposal is supported yet. Review uncertainty and any website maintenance separately before agreeing a project.',
    auditDate:pages ? audit.finished_at ?? audit.started_at : '', technical:pages ? audit.score : null,
    coverage:assessmentCoverage(raw),
    pages,measurementCoverage:v.measurementCoverage,visibility:v.recommendationRate==null?null:100*v.recommendationRate,count:v.count,samples:sampleDetails(v),findings,
    comparisonSample:sharedComparison(v.observations,v.competitors),
    competitorMetrics:v.competitors.map(c=>({name:c.name,count:c.count,recommendations:c.recommendations,recommendationDenominator:c.recommendationDenominator,comparableRecommendations:c.comparableRecommendations})),
    competitors:v.competitors.map(c=>c.name+' / '+metricText(c)+' / '+observationText(c)+' / '+metricText(c,'mention')+' / '+metricText(c,'citation')),
    verification,campaignId:v.campaignId||campaignId||0,
    limitations:[...strings(raw.limitations),...(!v.count ? ['AI search visibility has not been measured for this assessment.'] : []),...(!verification.commercialEligible?['Commercial verification remains unresolved. Website findings are retained; saved exploratory matches do not establish a verified recommendation rate.']:[])],
    delivered:delivered.map(d=>d.date+' · '+d.detail),optimizationPlan:optimization};
  doc.competitorDiagnostics={
    observed:new Set(v.observedCompetitors.map(c=>c.name)).size,resolved:optimization.competitors.length,verifiedRelevant:v.competitors.length,
    withClassifiableObservations:v.competitors.filter(c=>c.recommendationDenominator>0).length,
    commonObservationIds:doc.comparisonSample!.observationIds,
    chartSelection:v.competitors.map(c=>({name:c.name,exclusion:!doc.comparisonSample!.denominator?'no_common_classifiable_observations':doc.comparisonSample!.peers.slice().sort((a,b)=>b.recommendations-a.recommendations||a.name.localeCompare(b.name)).slice(0,3).some(p=>p.name===c.name)?'':'outside_top_three_display_limit'})),
    withWebsiteEvidence:optimization.competitors.filter(c=>c.identityVerified).length,
    withSupportedInsights:optimization.competitors.filter(c=>c.qualitativeEligible&&c.comparisons.length).length,
    businesses:optimization.competitors.map(c=>({name:c.name,identityVerified:c.identityVerified,marketRelevant:c.marketRelevant,
      websiteEvidence:c.strengths.length,supportedComparisons:c.comparisons.length,
      quantitativeExclusion:v.competitors.some(p=>p.name===c.name)?(doc.comparisonSample!.denominator?'':'no_common_classifiable_observations'):'not_a_verified_eligible_market_peer',
      qualitativeExclusion:!c.identityVerified?'official_identity_or_website_evidence_unverified':!c.marketRelevant?'service_or_market_unverified':!c.comparisons.length?'no_supported_commercial_difference':''})),
    observationExclusions:doc.comparisonSample!.exclusions
  };
  return {doc:validatedAssessment(doc),auditId:pages ? Number(audit.id) : null,uncertainReviewRequired:findings.some(f=>f.status==='Needs review'||f.details?.some((d:any)=>d.status==='Needs review'))||v.reviewCount>0};
}
const router = Router();
export const commercialRouter = router;
router.get('/reports',(req,res)=>{
  const id=req.query.prospectId ? key.parse(req.query.prospectId) : null;
  res.json(db.prepare(`SELECT r.id,r.audit_id,r.prospect_id,r.status,r.revision,r.created_at,r.approved_at,
    json_extract(r.snapshot,'$.business') business_name,json_extract(r.snapshot,'$.title') title
    FROM reports r WHERE (? IS NULL OR r.prospect_id=?) ORDER BY r.id DESC`).all(id,id));
});
router.post('/reports',(req,res)=>{
  const body=z.object({prospectId:key,auditId:key.optional(),campaignId:z.number().int().nonnegative().optional(),format:z.enum(['executive','proposal','monthly','comprehensive']).default('executive'),
    consultant:note.max(500).default(''),settings:reportSettingsSchema.optional(),periodStart:date.optional(),periodEnd:date.optional()}).parse(req.body);
  if(body.format==='monthly'&&(!body.periodStart||!body.periodEnd))fail(422,'Monthly reports require a reporting period.');
  if((body.periodStart||body.periodEnd) && (!body.periodStart||!body.periodEnd||body.periodStart>body.periodEnd)) fail(422,'Choose an ordered reporting period.');
  const id=db.transaction(()=>{
    const data=assessment(body.prospectId,body.auditId,body.campaignId);
    if(body.format==='proposal'&&!qualifiedProposal(data.doc))fail(422,'No commercially qualified implementation scope. Create an assessment and review the supported evidence before preparing an offer.');
    data.doc.format=body.format;data.doc.settings={...savedReportSettings(),...body.settings};
    data.doc.title=body.format==='proposal'?'Initial Optimization Proposal':body.format==='monthly'?'Monthly Performance Report':body.format==='executive'?'Executive AI Visibility Assessment':data.doc.title;data.doc.consultant=body.consultant||data.doc.settings.consultant;
    data.doc.settings.consultant=data.doc.consultant;
    if(body.consultant) db.prepare("INSERT INTO settings(key,value) VALUES('consultant_contact',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(body.consultant);
    if(body.periodStart && body.periodEnd){
      data.doc.period=body.periodStart+' through '+body.periodEnd;
      if(body.format==='monthly'){
        const previousCount=data.doc.samples.length;
        data.doc.samples=data.doc.samples.filter(s=>s.date.slice(0,10)>=body.periodStart!&&s.date.slice(0,10)<=body.periodEnd!);
        data.doc.count=data.doc.samples.length;
        if(data.doc.count!==previousCount){data.doc.competitorMetrics=[];delete data.doc.comparisonSample;}
      }
      data.doc.delivered=data.doc.delivered.filter(d=>d.slice(0,10)>=body.periodStart! && d.slice(0,10)<=body.periodEnd!);
      const c=db.prepare('SELECT baseline_report_id FROM clients WHERE prospect_id=?').get(body.prospectId) as any;
      if(c?.baseline_report_id){const base:Assessment=JSON.parse(report(c.baseline_report_id).snapshot);
        data.doc.baseline={date:base.date,samples:base.samples.filter(s=>s.date.slice(0,10)<body.periodStart!),competitorMetrics:base.competitorMetrics};
        data.doc.history=compareSamples(base.samples,data.doc.samples).map(c=>c.provider+' / '+c.model+' / '+c.prompt+': recommendations '+c.before.recommendations+'/'+c.before.recommendationDenominator+' to '+c.after.recommendations+'/'+c.after.recommendationDenominator+'; mentions '+c.before.mentions+'/'+c.before.total+' to '+c.after.mentions+'/'+c.after.total+'; citations '+c.before.citations+'/'+c.before.total+' to '+c.after.citations+'/'+c.after.total);
        data.doc.history.unshift('Technical readiness: '+(base.technical??'unavailable')+' ('+base.pages+' pages) to '+(data.doc.technical??'unavailable')+' ('+data.doc.pages+' pages). Crawl coverage may differ.');
      }
    }
    return db.prepare('INSERT INTO reports(prospect_id,audit_id,snapshot) VALUES(?,?,?)')
      .run(body.prospectId,data.auditId,JSON.stringify({...data.doc,uncertainReviewRequired:data.uncertainReviewRequired})).lastInsertRowid;
  })();
  res.status(201).json({id});
});
const reportSettingsSchema=z.object({brand:note.max(100).default('PRISM'),consultant:note.max(200).default(''),contact:note.max(500).default(''),website:z.string().max(2000).refine(v=>!v||!!publicUrl(v),'Use a public HTTP(S) URL').default(''),initialPrice:z.number().finite().nonnegative().max(1e7).default(750),monthlyPrice:z.number().finite().nonnegative().max(1e7).default(350)});
function savedReportSettings():ReportSettings{return {...defaultReportSettings,consultant:(db.prepare("SELECT value FROM settings WHERE key='consultant_contact'").get() as any)?.value??'',...parse<Partial<ReportSettings>>((db.prepare("SELECT value FROM settings WHERE key='report_settings'").get() as any)?.value??'{}',{})};}
router.get('/report-settings',(_req,res)=>res.json(savedReportSettings()));
router.put('/report-settings',(req,res)=>{const settings=reportSettingsSchema.parse(req.body);db.prepare("INSERT INTO settings(key,value) VALUES('report_settings',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(JSON.stringify(settings));res.json(settings);});
router.get('/reports/:id',(req,res)=>{
  const r=report(key.parse(req.params.id));
  res.json({...r,...reportVerification(r),snapshot:JSON.parse(r.snapshot)});
});
router.put('/reports/:id',(req,res)=>{
  const body=z.object({summary:note.min(1),plan:note.min(1),revision:key,approve:z.boolean().default(false),reviewedUncertain:z.boolean().default(false)}).parse(req.body);
  const id=key.parse(req.params.id);
  const existing:Assessment=JSON.parse(report(id).snapshot);
  if(body.approve)requireCurrentVerification(report(id));
  if(body.approve&&JSON.parse(report(id).snapshot).uncertainReviewRequired&&!body.reviewedUncertain)
    fail(409,'Review uncertain findings and sample limitations before approving this client report.');
  const updated=db.prepare(`UPDATE reports SET snapshot=json_set(snapshot,'$.summary',?,'$.plan',?,'$.consultantPlan',?,'$.consultantSummary',?),
    revision=revision+1,status=?,approved_at=CASE WHEN ? THEN CURRENT_TIMESTAMP END
    WHERE id=? AND status='Draft' AND revision=?`).run(body.summary,body.plan,body.plan!==existing.plan?body.plan:existing.consultantPlan??'',body.summary!==existing.summary?body.summary:existing.consultantSummary??'',body.approve?'Approved':'Draft',Number(body.approve),id,body.revision);
  if(!updated.changes) fail(409,'The report changed or was already approved. Reopen the latest version.');
  res.json({id});
});
router.get('/reports/:id/preview',(req,res)=>{
  const r=report(key.parse(req.params.id));
  res.set('Content-Security-Policy',"default-src 'none'; img-src data:; style-src 'unsafe-inline'; frame-ancestors 'self'").type('html').send(reportHtml(JSON.parse(r.snapshot)).replace('</header>',r.status==='Approved'?'</header>':'</header><p class="draft-notice">DRAFT - Not approved for client delivery</p>'));
});
router.get('/reports/:id/pdf',async(req,res,next)=>{
  try {
    const r=report(key.parse(req.params.id));
    requireCurrentVerification(r);
    const draft=r.status!=='Approved';
    if(draft&&req.query.draft!=='true') fail(409,'Review and approve this report or save a draft PDF.');
    if(req.query.revision!==undefined&&key.parse(req.query.revision)!==r.revision)fail(409,'The report changed. Reopen the latest version before saving its PDF.');
    const assessment:Assessment=JSON.parse(r.snapshot);
    const pdf=await renderPdf(assessment,{draft});
    res.set('Cache-Control','no-store').attachment(reportFilename(assessment,draft)).type('pdf').send(pdf);
  } catch(e){next(e);}
});
const allowedStages=['Qualified','Report ready','Contacted','Responded','Meeting scheduled','Proposal sent','Won'];
const history=(id:number,detail:string)=>db.prepare('INSERT INTO outreach_history(prospect_id,detail) VALUES(?,?)').run(id,detail);
function sales(id:number) {
  const p=prospect(id);
  const saved=db.prepare('SELECT * FROM commercial_sales WHERE prospect_id=?').get(id) as any;
  const {raw,pages}=auditData(id);
  const points=pages ? observations(raw).filter(f=>!evidenceAdmission({...f,problem:f.detail})&&f.recommendation && f.urls.length) : [];
  const v=visibilityFor(id);
  const peer=v.competitors.find(c=>c.count===v.count && c.comparableRecommendations && c.recommendationDenominator===v.recommendationDenominator && (c.recommendationRate??0)>(v.recommendationRate??0));
  const gap=v.count&&v.byChannel.length===1&&peer ? ` In the shared ${v.byChannel[0].label} sample: ${p.business_name}: ${metricText(v)}. ${peer.name}: ${metricText(peer)}. ${observationText(v)} This comparison uses matching classifiable questions and is limited to the tested prompts and dates.`:'';
  const draft=`Hello ${p.contact_name || p.business_name+' team'},\n\n${points.length ? 'While reviewing '+points[0].urls[0]+', I observed the following: '+points[0].detail : 'I would like to discuss a website readiness assessment for '+p.business_name+'.'}${gap} Would you be open to a short conversation?\n\nIf you prefer no further contact, please let me know.`;
  return {draft,implementation_fee:null,monthly_fee:null,follow_up:p.next_follow_up_date ?? null,...saved,
    followUpSource:p.next_follow_up_date, blocked:Boolean(saved?.opted_out || p.outreach_status==='Do not contact'),
    eligible:allowedStages.includes(p.outreach_status), stage:p.outreach_status,points,
    history:db.prepare('SELECT * FROM outreach_history WHERE prospect_id=? ORDER BY id DESC').all(id)};
}
router.get('/prospects/:id/sales',(req,res)=>res.json(sales(key.parse(req.params.id))));
router.put('/prospects/:id/sales',(req,res)=>{
  const id=key.parse(req.params.id);
  const b=z.object({draft:note,implementation_fee:fee,monthly_fee:fee,follow_up:optionalDate,
    opt_out:z.boolean().default(false),event:note.optional()}).parse(req.body);
  db.transaction(()=>{
    const s=sales(id);
    if((s.blocked || !s.eligible) && !b.opt_out) fail(409,'Outreach requires a qualified, contactable prospect.');
    const follow=b.opt_out ? null : b.follow_up;
    db.prepare(`INSERT INTO commercial_sales(prospect_id,draft,implementation_fee,monthly_fee,follow_up,opted_out) VALUES(?,?,?,?,?,?)
      ON CONFLICT(prospect_id) DO UPDATE SET draft=excluded.draft,implementation_fee=excluded.implementation_fee,
      monthly_fee=excluded.monthly_fee,follow_up=excluded.follow_up,opted_out=max(opted_out,excluded.opted_out)`)
      .run(id,b.draft,b.implementation_fee,b.monthly_fee,follow,Number(b.opt_out));
    if('next_follow_up_date' in prospect(id)) db.prepare('UPDATE prospects SET next_follow_up_date=? WHERE id=?').run(follow,id);
    if(b.opt_out) db.prepare("UPDATE prospects SET outreach_status='Do not contact' WHERE id=?").run(id);
    history(id,b.opt_out ? 'Opt-out recorded. Outreach suppressed.' : b.event || 'Outreach details updated.');
  })();
  res.json(sales(id));
});
router.get('/clients',(_,res)=>res.json(db.prepare(`SELECT c.*,p.business_name,p.website,p.location,p.industry FROM clients c
  JOIN prospects p ON p.id=c.prospect_id ORDER BY p.business_name,c.id`).all()));
function checkBaseline(id:number,r:number|null) {
  if(r && !db.prepare("SELECT id FROM reports WHERE id=? AND prospect_id=? AND status='Approved'").get(r,id))
    fail(422,'Select an approved assessment for this business.');
}
function checkClient(id:number,b:z.infer<typeof formClient>){
  checkBaseline(id,b.baseline_report_id);checkBaseline(id,b.current_report_id);
  if(b.external_payment_url&&!publicUrl(b.external_payment_url))fail(422,'Use a public HTTP(S) external payment link.');
}
router.post('/clients',(req,res)=>{
  const b=formClient.extend({prospectId:key}).parse(req.body);
  const id=db.transaction(()=>{
    if(prospect(b.prospectId).outreach_status!=='Won') fail(409,'Mark the prospect Won before conversion.');
    if(db.prepare('SELECT id FROM clients WHERE prospect_id=?').get(b.prospectId)) fail(409,'This prospect is already a client.');
    checkClient(b.prospectId,b);
    return db.prepare(`INSERT INTO clients(prospect_id,services,implementation_fee,monthly_fee,start_date,status,baseline_report_id,next_reporting_date,next_monitoring_date,current_report_id,payment_status,external_payment_url,notes)
      VALUES(@prospectId,@services,@implementation_fee,@monthly_fee,@start_date,@status,@baseline_report_id,@next_reporting_date,@next_monitoring_date,@current_report_id,@payment_status,@external_payment_url,@notes)`).run(b).lastInsertRowid;
  })();
  res.status(201).json({id});
});
router.put('/clients/:id',(req,res)=>{
  const id=key.parse(req.params.id), b=formClient.parse(req.body);
  const c=row('SELECT prospect_id FROM clients WHERE id=?',id);
  checkClient(c.prospect_id,b);
  db.prepare(`UPDATE clients SET services=@services,implementation_fee=@implementation_fee,monthly_fee=@monthly_fee,
    start_date=@start_date,status=@status,baseline_report_id=@baseline_report_id,next_reporting_date=@next_reporting_date,next_monitoring_date=@next_monitoring_date,current_report_id=@current_report_id,payment_status=@payment_status,external_payment_url=@external_payment_url,notes=@notes WHERE id=@id`).run({...b,id});
  res.json({id});
});
router.get('/clients/:id/activity',(req,res)=>res.json(db.prepare('SELECT * FROM commercial_activity WHERE client_id=? ORDER BY date DESC,id DESC').all(key.parse(req.params.id))));
router.post('/clients/:id/activity',(req,res)=>{
  const id=key.parse(req.params.id);
  row('SELECT id FROM clients WHERE id=?',id);
  const b=z.object({kind:z.enum(['Task','Deliverable','Payment']),detail:note.min(1),date,
    amount:fee.optional(), payment_url:z.string().max(2000).optional()}).parse(req.body);
  if(b.kind==='Payment' && (b.amount==null || b.amount<=0 || (b.payment_url && !publicUrl(b.payment_url)))) fail(422,'Provide a positive payment amount and a valid optional HTTP(S) link.');
  const result=db.prepare('INSERT INTO commercial_activity(client_id,kind,detail,date,amount,payment_url) VALUES(?,?,?,?,?,?)')
    .run(id,b.kind,b.detail,b.date,b.kind==='Payment'?b.amount:null,b.kind==='Payment'?b.payment_url||null:null);
  res.status(201).json({id:result.lastInsertRowid});
});
router.post('/clients/:id/activity/:activity/complete',(req,res)=>{
  const r=db.prepare("UPDATE commercial_activity SET completed_at=coalesce(completed_at,date('now')) WHERE client_id=? AND id=? AND kind='Task'")
    .run(key.parse(req.params.id),key.parse(req.params.activity));
  if(!r.changes) fail(404,'Task not found.');
  res.json({ok:true});
});
router.get('/clients/:id/comparison',(req,res)=>{
  const c=row('SELECT * FROM clients WHERE id=?',key.parse(req.params.id));
  const r=report(key.parse(req.query.reportId));
  if(!c.baseline_report_id || r.prospect_id!==c.prospect_id || r.status!=='Approved' || r.id<=c.baseline_report_id)
    fail(422,'Choose an approved assessment created after the client baseline.');
  const base:Assessment=JSON.parse(report(c.baseline_report_id).snapshot), current:Assessment=JSON.parse(r.snapshot);
  const comparisons=compareSamples(base.samples,current.samples);
  res.json({baselineDate:base.date,currentDate:current.date,baselineTechnical:base.technical,currentTechnical:current.technical,
    baselinePages:base.pages,currentPages:current.pages,comparisons});
});
export function compareSamples(base:Sample[],current:Sample[]) {
  return matchedMeasurements(base,current).map(m=>{
    const counts=(v:ReturnType<typeof sampleMetrics>)=>({total:v.count,mentions:v.mentions,recommendations:v.recommendations,recommendationDenominator:v.recommendationDenominator,citations:v.citations});
    const before=counts(m.before),after=counts(m.after);
    return {provider:m.provider,model:m.model,prompt:m.prompt,before,after,
      recommendationChange:before.recommendationDenominator&&after.recommendationDenominator?after.recommendations/after.recommendationDenominator-before.recommendations/before.recommendationDenominator:null,
      interpretation:'Observed change in matched saved samples. Sampling variation, unrecorded model updates and search/source changes remain possible explanations; this does not establish implementation impact.'};
  });
}
router.use(((error:any,_req:any,res:any,next:any)=>{
  if(error instanceof z.ZodError) return res.status(400).json({error:error.issues.map(i=>i.path.join('.')+' '+i.message).join('; ')});
  if(error.status) return res.status(error.status).json({error:error.message});
  next(error);
}) as import('express').ErrorRequestHandler);
