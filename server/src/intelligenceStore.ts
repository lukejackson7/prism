import type {ComparisonObservation} from './competitorComparison.js';
import {retrievalTrace,inlineReferences,referencePages} from './retrievalEvidence.js';
import {measurementCoverage,type MeasurementPlan} from './measurementPlan.js';
import {visibilityPresets} from './visibilityPresets.js';
import {extractCompetitors as observedCompetitors} from './competitorIdentity.js';
import {classifyAnswer} from './answerClassification.js';
import {recommendationIntent} from '../../src/questionIntent.js';
import {offeringMatches} from './customerQuestions.js';
import {matchOffering} from './serviceMatching.js';
import {purchasingEligibility} from './purchasingIntelligence.js';
import {createHash} from 'node:crypto';
import {db} from './db.js';
import {keyNames, publicUrl} from './intelligenceProviders.js';
import {openaiPreset} from './openaiPreset.js';
import {timedDiagnostic,recordDiagnostic,currentResearchId,researchRevision} from './runtimeDiagnostics.js';
import {normalizeScope,sameArea} from './scope.js';
import {researchVerification} from './verification.js';
export const rows = (sql:string,...args:unknown[]) => db.prepare(sql).all(...args) as Record<string,any>[];
export const one = (sql:string,...args:unknown[]) => db.prepare(sql).get(...args) as Record<string,any> | undefined;
export const write = (sql:string,...args:unknown[]) => db.prepare(sql).run(...args);
export function initIntelligence(recover=true) {
  db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS market_prompts(id INTEGER PRIMARY KEY,market_id INTEGER NOT NULL REFERENCES markets(id));
      CREATE TABLE IF NOT EXISTS prompt_versions(id INTEGER PRIMARY KEY,prompt_id INTEGER NOT NULL REFERENCES market_prompts(id),query TEXT NOT NULL,service TEXT NOT NULL,location TEXT NOT NULL,intent TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP);
      CREATE INDEX IF NOT EXISTS prompt_history ON prompt_versions(prompt_id,id);
      CREATE TABLE IF NOT EXISTS market_runs(id INTEGER PRIMARY KEY,market_id INTEGER NOT NULL REFERENCES markets(id),version_id INTEGER NOT NULL REFERENCES prompt_versions(id),provider TEXT NOT NULL,channel TEXT NOT NULL,requested_model TEXT NOT NULL,requested_at TEXT NOT NULL,cache_key TEXT UNIQUE);
      CREATE TABLE IF NOT EXISTS provider_responses(id INTEGER PRIMARY KEY REFERENCES market_runs(id),model TEXT NOT NULL,status TEXT NOT NULL,answer TEXT NOT NULL DEFAULT '',searches INTEGER,error TEXT);
      CREATE TABLE IF NOT EXISTS response_citations(response_id INTEGER NOT NULL REFERENCES provider_responses(id),url TEXT NOT NULL,PRIMARY KEY(response_id,url));
      CREATE TABLE IF NOT EXISTS observed_competitors(response_id INTEGER NOT NULL REFERENCES provider_responses(id),name TEXT NOT NULL,url TEXT NOT NULL DEFAULT '',excerpt TEXT NOT NULL,PRIMARY KEY(response_id,name));
      CREATE TABLE IF NOT EXISTS business_mentions(response_id INTEGER REFERENCES provider_responses(id),prospect_id INTEGER REFERENCES prospects(id),mentioned INTEGER NOT NULL,excerpt TEXT NOT NULL,PRIMARY KEY(response_id,prospect_id));
      CREATE TABLE IF NOT EXISTS recommendation_classifications(response_id INTEGER REFERENCES provider_responses(id),prospect_id INTEGER REFERENCES prospects(id),recommended INTEGER NOT NULL,corrected INTEGER NOT NULL,PRIMARY KEY(response_id,prospect_id));
      CREATE TABLE IF NOT EXISTS provider_usage(run_id INTEGER PRIMARY KEY REFERENCES market_runs(id),reserved REAL NOT NULL,input_tokens INTEGER,output_tokens INTEGER,estimated REAL,reported REAL);
      CREATE TABLE IF NOT EXISTS intelligence_limits(id INTEGER PRIMARY KEY CHECK(id=1),daily REAL NOT NULL,per_run REAL NOT NULL);
      INSERT OR IGNORE INTO intelligence_limits VALUES(1,2,1);
      CREATE TABLE IF NOT EXISTS intelligence_providers(provider TEXT PRIMARY KEY,enabled INTEGER DEFAULT 0,model TEXT DEFAULT '',budget REAL DEFAULT 2,tokens INTEGER DEFAULT 1024,input_rate REAL DEFAULT 0,output_rate REAL DEFAULT 0,search_rate REAL DEFAULT 0);
    `);
    for (const provider of Object.keys(keyNames)) write('INSERT OR IGNORE INTO intelligence_providers(provider) VALUES(?)',provider);
    db.exec(`CREATE TABLE IF NOT EXISTS measurement_campaigns(id INTEGER PRIMARY KEY,market_id INTEGER NOT NULL REFERENCES markets(id),name TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
      CREATE TABLE IF NOT EXISTS campaign_prompts(campaign_id INTEGER REFERENCES measurement_campaigns(id),version_id INTEGER REFERENCES prompt_versions(id),PRIMARY KEY(campaign_id,version_id));`);
    db.exec(`CREATE TABLE IF NOT EXISTS prospect_market_scopes(prospect_id INTEGER REFERENCES prospects(id),market_id INTEGER REFERENCES markets(id),location TEXT NOT NULL,services TEXT NOT NULL,PRIMARY KEY(prospect_id,market_id));`);
    if(rows('PRAGMA table_info(prospects)').some(c=>c.name==='service_categories'))db.exec("INSERT OR IGNORE INTO prospect_market_scopes SELECT id,market_id,coalesce(location,''),coalesce(service_categories,'[]') FROM prospects WHERE market_id IS NOT NULL");
    const add = (table:string,column:string,spec:string) => {
      if (!rows('PRAGMA table_info('+table+')').some(c=>c.name===column)) db.exec('ALTER TABLE '+table+' ADD COLUMN '+column+' '+spec);
    };
    add('provider_responses','native_response','TEXT');
    add('provider_responses','request_id','TEXT');
    add('market_runs','campaign_id','INTEGER REFERENCES measurement_campaigns(id)');
    add('market_runs','configuration',"TEXT NOT NULL DEFAULT ''");
    add('prompt_versions','purchasing',"TEXT NOT NULL DEFAULT ''");
    add('intelligence_providers','pricing_confirmed','INTEGER NOT NULL DEFAULT 0');
    add('intelligence_providers','pricing_source',"TEXT NOT NULL DEFAULT ''");
    add('intelligence_providers','verified_at',"TEXT NOT NULL DEFAULT ''");
    db.exec(`CREATE INDEX IF NOT EXISTS runs_campaign_version_provider ON market_runs(campaign_id,version_id,provider,id);
      CREATE INDEX IF NOT EXISTS runs_market_campaign ON market_runs(market_id,campaign_id,id);
      CREATE INDEX IF NOT EXISTS scopes_market ON prospect_market_scopes(market_id,prospect_id);
      CREATE TABLE IF NOT EXISTS visibility_revision(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL);
      INSERT OR IGNORE INTO visibility_revision VALUES(1,0);`);
    for(const table of ['market_runs','provider_responses','response_citations','prompt_versions','prospect_market_scopes','measurement_campaigns'])
      for(const action of ['INSERT','UPDATE','DELETE'])db.exec(`CREATE TRIGGER IF NOT EXISTS visibility_${table}_${action} AFTER ${action} ON ${table} BEGIN UPDATE visibility_revision SET revision=revision+1 WHERE id=1; END;`);
    for(const action of ['INSERT','DELETE'])db.exec(`CREATE TRIGGER IF NOT EXISTS visibility_prospects_${action} AFTER ${action} ON prospects BEGIN UPDATE visibility_revision SET revision=revision+1 WHERE id=1; END;`);
    db.exec(`CREATE TRIGGER IF NOT EXISTS visibility_prospect_identity AFTER UPDATE OF business_name,aliases,website,location,industry,service_categories,market_id ON prospects BEGIN UPDATE visibility_revision SET revision=revision+1 WHERE id=1; END;
      CREATE TRIGGER IF NOT EXISTS visibility_correction_insert AFTER INSERT ON recommendation_classifications WHEN NEW.corrected=1 BEGIN UPDATE visibility_revision SET revision=revision+1 WHERE id=1; END;
      CREATE TRIGGER IF NOT EXISTS visibility_correction_delete AFTER DELETE ON recommendation_classifications WHEN OLD.corrected=1 BEGIN UPDATE visibility_revision SET revision=revision+1 WHERE id=1; END;
      CREATE TRIGGER IF NOT EXISTS visibility_correction_update AFTER UPDATE ON recommendation_classifications WHEN NEW.corrected=1 OR OLD.corrected=1 BEGIN UPDATE visibility_revision SET revision=revision+1 WHERE id=1; END;`);
    for(const [provider,p] of Object.entries(visibilityPresets))write("UPDATE intelligence_providers SET enabled=1,model=?,tokens=?,input_rate=?,output_rate=?,search_rate=?,pricing_confirmed=1,pricing_source=?,verified_at=? WHERE provider=? AND model=''",p.model,p.tokens,p.input_rate,p.output_rate,p.search_rate,p.pricing_source,'2026-12-17',provider);
    // Pause Gemini once; keep saved measurements and permit a future explicit re-enable.
    if(write("INSERT OR IGNORE INTO settings(key,value) VALUES('migration.gemini-paused.v1','true')").changes)write("UPDATE intelligence_providers SET enabled=0 WHERE provider='gemini'");
    // Preserve advanced configurations, including disabled providers, across restarts.
    write(`UPDATE intelligence_providers SET enabled=1,model=?,tokens=?,input_rate=?,output_rate=?,search_rate=?,
      pricing_confirmed=1,pricing_source=?,verified_at=? WHERE provider='openai' AND model='' AND pricing_confirmed=0
      AND input_rate=0 AND output_rate=0 AND search_rate=0`,openaiPreset.model,openaiPreset.tokens,
      openaiPreset.input_rate,openaiPreset.output_rate,openaiPreset.search_rate,openaiPreset.pricing_source,openaiPreset.verified_at);
    db.exec(`CREATE TABLE IF NOT EXISTS assessment_revision(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL);
      INSERT OR IGNORE INTO assessment_revision VALUES(1,0);`);
    for(const action of ['INSERT','UPDATE','DELETE'])db.exec(`CREATE TRIGGER IF NOT EXISTS assessment_audits_${action} AFTER ${action} ON audits BEGIN UPDATE assessment_revision SET revision=revision+1 WHERE id=1; END;`);
    if(recover)write("UPDATE provider_responses SET status='interrupted',error='Server stopped before completion; uncertain charges remain reserved.' WHERE status='pending'");
  })();
}
export function strings(value:unknown): string[] {
  try {const result = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(result) ? result.filter(v => typeof v === 'string') : [];
  } catch { return []; }
}
const clean = (s:unknown) => String(s ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function domain(url:string) {
  const u = publicUrl(/^https?:\/\//i.test(url) ? url : 'https://'+url);
  return u ? new URL(u).hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,'') : '';
}
const phrase = (text:string, name:string) => !!name && (' '+clean(text)+' ').includes(' '+clean(name)+' ');
export function checkBrand(marketId:number,query:string) {
  for (const p of rows('SELECT * FROM prospects WHERE market_id=?',marketId)) {
    if ([p.business_name,...strings(p.aliases),domain(p.website)].some(n => n && phrase(query,n)))
      throw new Error('Remove the target business name or website from the prompt.');
  }
}
export function evidence(marketId:number) {
  const result = rows(`SELECT r.*,v.query,v.service,v.location,v.intent,v.purchasing,s.status,s.model,s.answer,s.error,s.searches,s.native_response,
    u.reserved,u.estimated,u.reported,u.input_tokens,u.output_tokens FROM market_runs r
    JOIN provider_responses s ON s.id=r.id JOIN prompt_versions v ON v.id=r.version_id
    LEFT JOIN provider_usage u ON u.run_id=r.id WHERE r.market_id=? AND r.channel NOT IN ('Discovery','Analysis') ORDER BY r.id DESC`,marketId);
  const cited = rows('SELECT c.* FROM response_citations c JOIN market_runs r ON r.id=c.response_id WHERE r.market_id=?',marketId);
  const links = new Map<number,string[]>();
  for (const c of cited) { const list = links.get(c.response_id) ?? []; list.push(c.url); links.set(c.response_id,list); }
  return result.map(({native_response,...r}) => ({...r,retrieval:retrievalTrace(r.provider,native_response),citations:referencePages([...(links.get(r.id)??[]).map(url=>({url})),...inlineReferences(r.answer??'')]).map(p=>p.url),referenceProvenance:{native:links.get(r.id)??[],inline:inlineReferences(r.answer??'')}}) as Record<string,any>);
}
export function eligibilityDecision(p:Record<string,any>,r:Record<string,any>,requireSuccess=true) {
  const verification:Record<string,any>|undefined=r.campaign_id?researchVerification(p.id,r.campaign_id):undefined;
  const industry=verification?.requestedIndustry||p.industry||'';
  const managed=r.campaign_id&&one('SELECT value FROM settings WHERE key=?','research.marketCampaign.'+r.campaign_id);
  const scope=managed?one('SELECT * FROM prospect_market_scopes WHERE prospect_id=? AND market_id=?',p.id,r.market_id):undefined;
  const services=strings(scope?.services??p.service_categories);
  const location=scope?.location??p.location??'';
  const match=matchOffering(r.service,industry,verification?.services?[...verification.services,...(verification.capabilityEvidence??[])]:services.map(value=>({value})));
  let purchasing;try{purchasing=JSON.parse(r.purchasing||'null');}catch{}
  const purchase=purchasing?purchasingEligibility(industry,location,verification?.services??services.map(value=>({value})),{service:r.service,location:r.location,purchasing}):undefined;
  let reason=match.reason;
  if(verification?.measurementEligible===false)reason='business_not_verified';
  else if(r.campaign_id&&one('SELECT value FROM settings WHERE key=?','research.marketCampaign.'+r.campaign_id)&&!scope)reason='outside_campaign';
  else if(!sameArea(location,r.location))reason='outside_location_scope';
  else if([p.business_name,...strings(p.aliases),domain(p.website)].some(n=>n&&phrase(r.query,n)))reason='branded_question';
  else if(!services.some(s=>normalizeScope(s)===normalizeScope(industry)||offeringMatches(r.service,industry,[{value:s}])))reason='outside_service_scope';
  else if(match.eligible&&requireSuccess&&r.status!=='confirmed')reason='unsuccessful_response';
  if(purchase&&purchase.state!=='eligible')reason='purchasing_eligibility_'+purchase.state;
  return {businessId:p.id,versionId:r.version_id??r.id,responseId:r.version_id&&r.status&&r.status!=='planned'?r.id:undefined,eligible:reason=== 'supported_industry'||reason==='supported_capability',reason,scope:match.scope,required:match.required,evidence:match.evidence,purchasingEligibility:purchase};
}
function relevant(p:Record<string,any>,r:Record<string,any>){return eligibilityDecision(p,r).eligible;}
// Citation syntax is excluded from prose, but remains independent citation evidence.
export {classifyAnswer} from './answerClassification.js';
function classify(p:Record<string,any>,r:Record<string,any>,peers:Record<string,any>[],cache?:Map<string,any>) {
  const cacheKey=r.id+':'+p.id;
  const existing=r.correctedClassifications?.get(p.id);
  const fingerprint=createHash('sha256').update(JSON.stringify([r.query,r.answer,r.citations,p.business_name,p.aliases,p.website,p.industry,r.location,r.service,peers.map(q=>[q.id,q.business_name,q.aliases]),existing])).digest('hex');
  const saved=cache?.get(cacheKey);if(saved?.fingerprint===fingerprint)return saved.result;
  visibilityWork.classifications++;
  const host = domain(p.website);
  const cited = !!host && r.citations.some((url:string)=>domain(url)===host || domain(url).endsWith('.'+host));
  if(existing){const conclusion=existing.recommended?'direct_recommendation':existing.mentioned?'neutral_mention':'absent';const result={...existing,cited,corrected:true,reviewRequired:false,classification:conclusion,reasoning:{question:r.query,...recommendationIntent(r.query),method:'Saved human correction overrides automatic classification',excerpt:existing.excerpt,conclusion}};cache?.set(cacheKey,{fingerprint,result});return result;}
  const names = [p.business_name,...strings(p.aliases)].filter(n => {
    const words = clean(n).split(' ');
    const generic = new Set(clean([r.location,r.service,p.industry,'the company companies group services local best contractors inc llc'].join(' ')).split(' '));
    return words.some(w=>w.length>=3 && !generic.has(w)) &&
      !peers.some(q=>q.id!==p.id && [q.business_name,...strings(q.aliases)].some(other=>clean(other)===clean(n)));
  });
  const result=classifyAnswer(r.answer,names,host,peers.filter(q=>q.id!==p.id).flatMap(q=>[q.business_name,...strings(q.aliases)]),r.query);
  const shared=[p.business_name,...strings(p.aliases)].filter(n=>peers.some(q=>q.id!==p.id&&[q.business_name,...strings(q.aliases)].some(other=>clean(other)===clean(n))));
  if(!result.mentioned&&shared.some(n=>phrase(r.answer,n))&&!cited){result.reviewRequired=true;result.classification='unresolved_identity';result.reasoning.conclusion='unresolved_identity';result.excerpt='Shared business name without an attributable official domain; manual review required.';}
  saveClassification(r.id,p.id,result.mentioned,result.recommended,result.excerpt,0);
  const classified={...result,cited,corrected:false};cache?.set(cacheKey,{fingerprint,result:classified});return classified;
}
export const saveClassification = db.transaction((response:number,prospect:number,mentioned:number,recommended:number,excerpt:string,corrected:number)=>{
  write('INSERT OR REPLACE INTO business_mentions VALUES(?,?,?,?)',response,prospect,mentioned,excerpt);
  write('INSERT OR REPLACE INTO recommendation_classifications VALUES(?,?,?,?)',response,prospect,recommended,corrected);
});
export {extractCompetitors as observedCompetitors} from './competitorIdentity.js';

type Observation = {classification?:string;recommendationEligible?:boolean;service?:string;location?:string;intent?:string;versionId?:number;configuration?:string;model?:string;channel?:string;answer?:string;citations?:string[];observedAt?:string;id:number;provider:string;query:string;mentioned:number;recommended:number;cited:boolean;excerpt:string;corrected:boolean;reviewRequired:boolean};
export function summarize(obs:Observation[]) {
  const count = obs.length;
  const eligible=obs.filter(o=>o.recommendationEligible!==false),recommendationDenominator=eligible.filter(o=>!o.reviewRequired).length;
  const mentions = obs.filter(o=>o.mentioned).length, recommendations = eligible.filter(o=>o.recommended&&!o.reviewRequired).length, citations = obs.filter(o=>o.cited).length;
  const directRecommendations=obs.filter(o=>o.classification==='direct_recommendation'&&!o.reviewRequired).length,shortlistAppearances=obs.filter(o=>o.classification==='shortlist_inclusion'&&!o.reviewRequired).length,neutralMentions=obs.filter(o=>o.classification==='neutral_mention'&&!o.reviewRequired).length;
  return {count,mentions,recommendations,citations,directRecommendations,shortlistAppearances,neutralMentions,informationalCount:count-eligible.length,recommendationQuestionCount:eligible.length,uncertainRecommendations:eligible.filter(o=>o.reviewRequired).length,recommendationDenominator,mentionDenominator:count,citationDenominator:count,mentionRate:count?mentions/count:null,recommendationRate:recommendationDenominator?recommendations/recommendationDenominator:null,
    citationRate:count?citations/count:null,score:recommendationDenominator?Math.round(50*recommendations/recommendationDenominator+30*mentions/count+20*citations/count):null,preliminary:count>0 && recommendationDenominator<10};
}
function observations(p:Record<string,any>,data:Record<string,any>[],peers:Record<string,any>[],cache?:Map<string,any>):Observation[] {
  return data.filter(r=>relevant(p,r)).map(r=>({id:r.id,service:r.service,location:r.location,intent:r.intent,purchasing:r.purchasing,eligibility:eligibilityDecision(p,r),versionId:r.version_id,configuration:r.configuration,model:r.model,channel:r.channel,provider:r.channel+' / '+r.provider,query:r.query,...recommendationIntent(r.query),answer:r.answer,citations:r.citations,retrieval:r.retrieval,observedAt:r.requested_at,...classify(p,r,peers,cache)}) as Observation);
}
export type Visibility=ReturnType<typeof summarize>&{measurementCoverage?:ReturnType<typeof measurementCoverage>;campaignId:number;mixedChannels:boolean;byChannel:any[];reviewCount:number;observations:Observation[];byProvider:any[];byQuery:any[];competitors:(ReturnType<typeof summarize>&{id:number;name:string;observationIds:number[];comparableRecommendations:boolean;observations:ComparisonObservation[]})[];observedCompetitors:any[];thirdPartySources:{host:string;count:number}[]};
export function emptyVisibility():Visibility{return {...summarize([]),campaignId:0,mixedChannels:false,byChannel:[],reviewCount:0,observations:[],byProvider:[],byQuery:[],competitors:[],observedCompetitors:[],thirdPartySources:[]};}
// Positive exploratory matches have no eligibility denominator and never enter rankings.
export function exploratoryFor(p:Record<string,any>,marketId:number,campaignId:number,eligible:boolean){
  const data=evidence(marketId).filter(r=>r.campaign_id===campaignId&&r.status==='confirmed');
  const peers=rows('SELECT * FROM prospects WHERE archived_at IS NULL');
  const observations=data.flatMap(r=>{
    const names=[p.business_name,...strings(p.aliases)].filter(n=>!peers.some(q=>q.id!==p.id&&[q.business_name,...strings(q.aliases)].some(other=>clean(other)===clean(n))));
    const matched=classifyAnswer(r.answer,names,domain(p.website),peers.filter(q=>q.id!==p.id).flatMap(q=>[q.business_name,...strings(q.aliases)]),r.query);
    const cited=r.citations.some((u:string)=>domain(u)===domain(p.website));
    if(!matched.mentioned&&!cited)return [];
    return [{id:r.id,query:r.query,answer:r.answer,citations:r.citations,...matched,cited,observationClass:eligible?'exploratory':'ineligible',identityMatch:names.length||cited?'supported':'ambiguous'}];
  });
  return {observations,completedSearches:data.length,recommendationRate:null,limitation:'Market relevance remains unresolved. Positive matches are exploratory; absence does not establish poor visibility.'};
}
export const visibilityWork={classifications:0,cohorts:0,aggregations:0,cacheHits:0};
export function visibilityRevision(){return one('SELECT revision FROM visibility_revision WHERE id=1')?.revision??0;}
type Cohort={revision:number;inputSignature:string;data:Record<string,any>[];peers:Record<string,any>[];cache:Map<string,any>;observations:Map<number,Observation[]>;results:Map<number,any>;competitors:Map<number,Record<string,any>[]>};
const cohorts=new Map<string,Cohort>();
function cohort(marketId:number,selected:number):Cohort{
  const key=marketId+':'+selected,revision=visibilityRevision()+researchRevision(),saved=cohorts.get(key);
  if(saved&&saved.revision===revision)return saved;
  return timedDiagnostic(currentResearchId(),'database_processing',()=>{
    visibilityWork.cohorts++;
    let data=marketId?evidence(marketId).filter(r=>(r.campaign_id??0)===selected):[];
    const planned=one('SELECT value FROM settings WHERE key=?','measurement.plan.'+selected);
    if(planned){const plan=JSON.parse(planned.value) as MeasurementPlan;const latest=new Map<string,Record<string,any>>();for(const r of data.filter(r=>r.channel==='API'&&plan.providers.includes(r.provider)))if(!latest.has(r.provider+':'+r.version_id))latest.set(r.provider+':'+r.version_id,r);data=[...latest.values()];}
    const corrected=rows(`SELECT c.response_id,c.prospect_id,c.recommended,m.mentioned,m.excerpt FROM recommendation_classifications c JOIN business_mentions m USING(response_id,prospect_id) JOIN market_runs r ON r.id=c.response_id WHERE c.corrected=1 AND r.market_id=? AND coalesce(r.campaign_id,0)=?`,marketId,selected);
    for(const r of data)r.correctedClassifications=new Map(corrected.filter(c=>c.response_id===r.id).map(c=>[c.prospect_id,{mentioned:c.mentioned,recommended:c.recommended,excerpt:c.excerpt}]));
    const peers=rows('SELECT p.*,s.location,s.services service_categories FROM prospects p JOIN prospect_market_scopes s ON s.prospect_id=p.id WHERE s.market_id=?',marketId).filter(p=>researchVerification(p.id,selected)?.measurementEligible!==false);
    if(!one('SELECT value FROM settings WHERE key=?','research.marketCampaign.'+selected))for(const peer of rows('SELECT * FROM prospects WHERE market_id=?',marketId))if(!peers.some(q=>q.id===peer.id)&&researchVerification(peer.id,selected)?.measurementEligible!==false)peers.push(peer);
    // Task progress, billing and source-research checkpoints change the broad
    // research revision, but do not themselves change an answer or its eligibility.
    // Recheck the actual inputs before throwing away all cohort observations.
    const inputSignature=createHash('sha256').update(JSON.stringify([
      data.map(({reserved,estimated,reported,input_tokens,output_tokens,...r})=>r),corrected,planned?.value,
      one('SELECT value FROM settings WHERE key=?','research.marketCampaign.'+selected)?.value,
      // Legacy campaigns can use the prospect's editable scope instead of its
      // joined market-scope projection. Both are eligibility inputs.
      peers.map(p=>[p.id,p.business_name,p.aliases,p.website,p.industry,p.location,p.service_categories,p.market_id,
        one('SELECT location,service_categories FROM prospects WHERE id=?',p.id),researchVerification(p.id,selected)])
    ])).digest('hex');
    if(saved?.inputSignature===inputSignature){
      const refreshed={...saved,revision,data,peers};cohorts.set(key,refreshed);return refreshed;
    }
    const competitors=new Map<number,Record<string,any>[]>();
    for(const r of data.filter(r=>r.status==='confirmed')){
      const found=observedCompetitors(r.answer,r.citations,r.query).map(c=>({...c,responseId:r.id}));competitors.set(r.id,found);
      db.transaction(()=>{
        write('DELETE FROM observed_competitors WHERE response_id=?',r.id);
        for(const c of found)write('INSERT OR REPLACE INTO observed_competitors(response_id,name,url,excerpt) VALUES(?,?,?,?)',r.id,c.name,c.url,c.excerpt);
      })();
    }
    const result:Cohort={revision,inputSignature,data,peers,cache:saved?.cache??new Map(),observations:new Map(),results:new Map(),competitors};
    if(cohorts.size>=24)cohorts.delete(cohorts.keys().next().value!);cohorts.set(key,result);return result;
  },{campaignId:selected,marketId});
}
export function visibilityFor(prospectId:number,campaignId?:number,_cache?:Map<string,any>):Visibility {
  let p=one('SELECT * FROM prospects WHERE id=?',prospectId);if(!p)throw new Error('Unknown prospect');
  const selected=campaignId??(p.market_id?one('SELECT id FROM measurement_campaigns WHERE market_id=? ORDER BY id DESC LIMIT 1',p.market_id)?.id:0)??0;
  if(selected&&researchVerification(prospectId,selected)?.measurementEligible===false){if(campaignId===undefined)write('UPDATE prospects SET ai_visibility_score=NULL WHERE id=? AND ai_visibility_score IS NOT NULL',prospectId);return emptyVisibility();}
  if(selected){const campaign=one('SELECT market_id FROM measurement_campaigns WHERE id=?',selected);
    const scope=one('SELECT * FROM prospect_market_scopes WHERE prospect_id=? AND market_id=?',prospectId,campaign?.market_id??0);
    if(one('SELECT value FROM settings WHERE key=?','research.marketCampaign.'+selected)&&!scope)return emptyVisibility();
    if(scope&&(campaign?.market_id!==p.market_id||one('SELECT value FROM settings WHERE key=?','research.marketCampaign.'+selected)))p={...p,market_id:scope.market_id,location:scope.location,service_categories:scope.services};
    else if(campaign?.market_id!==p.market_id)throw new Error('Campaign does not belong to this business market.');
  }
  const ctx=cohort(p.market_id??0,selected),saved=ctx.results.get(prospectId);
  if(saved){if(campaignId===undefined)write('UPDATE prospects SET ai_visibility_score=? WHERE id=? AND ai_visibility_score IS NOT ?',saved.score,p.id,saved.score);visibilityWork.cacheHits++;recordDiagnostic(currentResearchId(),'cache_hit',{stage:'visibility_aggregation',businessId:prospectId,campaignId:selected,cached:true});return saved;}
  return timedDiagnostic(currentResearchId(),'visibility_aggregation',()=>{
    visibilityWork.aggregations++;
    const getObs=(business:Record<string,any>)=>{
      const cached=ctx.observations.get(business.id);if(cached)return cached;
      const value=timedDiagnostic(currentResearchId(),'response_classification',()=>observations(business,ctx.data,ctx.peers,ctx.cache),{businessId:business.id,campaignId:selected});
      ctx.observations.set(business.id,value);return value;
    };
    const obs=getObs(p!),ids=new Set(obs.map(o=>o.id)),comparable=ctx.data.filter(r=>ids.has(r.id));
    const groups=(key:'provider'|'query')=>[...new Set(obs.map(o=>o[key]))].map(label=>({label,...summarize(obs.filter(o=>o[key]===label))}));
    const competitors=ctx.peers.filter(q=>q.id!==p!.id).flatMap(q=>{
      try{const peerObs=getObs(q).filter(o=>ids.has(o.id));return peerObs.length?[{id:q.id,name:q.business_name,observations:peerObs.map(({id,recommended,reviewRequired,recommendationEligible})=>({id,recommended,reviewRequired,recommendationEligible})),observationIds:peerObs.map(o=>o.id),comparableRecommendations:JSON.stringify(peerObs.filter(o=>o.recommendationEligible!==false&&!o.reviewRequired).map(o=>o.id).sort((a,b)=>a-b))===JSON.stringify(obs.filter(o=>o.recommendationEligible!==false&&!o.reviewRequired).map(o=>o.id).sort((a,b)=>a-b)),...summarize(peerObs)}]:[];}
      catch{recordDiagnostic(currentResearchId(),'business_failure',{businessId:q.id,campaignId:selected,category:'classification_failure'});return [];}
    });
    const observed=comparable.flatMap(r=>ctx.competitors.get(r.id)??[]).filter(c=>![p!.business_name,...strings(p!.aliases)].some(n=>clean(n)===clean(c.name)));
    const sources=new Map<string,number>(),businesses=ctx.peers.map(q=>domain(q.website)).filter(Boolean);
    for(const r of comparable)for(const host of new Set<string>(r.citations.map(domain)))if(!businesses.some(b=>host===b||host.endsWith('.'+b)))sources.set(host,(sources.get(host)??0)+1);
    const metrics=summarize(obs),channels=[...new Set(obs.map(o=>o.provider.split(' / ')[0]))].map(label=>({label,...summarize(obs.filter(o=>o.provider.startsWith(label+' / ')))}));
    if(campaignId===undefined)write('UPDATE prospects SET ai_visibility_score=? WHERE id=? AND ai_visibility_score IS NOT ?',metrics.score,p!.id,metrics.score);
    const savedPlan=one('SELECT value FROM settings WHERE key=?','measurement.plan.'+selected);
    const coverage=measurementCoverage(obs,savedPlan?JSON.parse(savedPlan.value) as MeasurementPlan:undefined);
    const result={...metrics,measurementCoverage:coverage,campaignId:selected,mixedChannels:channels.length>1,byChannel:channels,reviewCount:metrics.uncertainRecommendations,observations:obs,byProvider:groups('provider'),byQuery:groups('query'),competitors,
      observedCompetitors:observed.map(c=>({...c,verifiedProspect:false})),thirdPartySources:[...sources].sort((a,b)=>b[1]-a[1]).map(([host,count])=>({host,count}))};
    ctx.results.set(prospectId,result);return result;
  },{businessId:prospectId,campaignId:selected});
}
