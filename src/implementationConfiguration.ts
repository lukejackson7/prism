// Shared deterministic configuration contract for the editor and local generator.
export const implementationModules = [
  {id:'technical',label:'Technical accessibility and indexing',category:'Website'},
  {id:'performance',label:'Performance and rendering',category:'Website'},
  {id:'entity',label:'Entity optimization',category:'Website'},
  {id:'structured-data',label:'Structured data',category:'Website'},
  {id:'commercial',label:'Commercial content optimization',category:'Website'},
  {id:'extractability',label:'Content extractability',category:'Website'},
  {id:'findings',label:'Business-specific assessment findings',category:'Research and growth'},
  {id:'competitive',label:'Competitive differentiation',category:'Research and growth'},
  {id:'topical',label:'Topical authority',category:'Research and growth'},
  {id:'external',label:'External authority planning',category:'Research and growth'},
  {id:'experimental',label:'Experimental AEO techniques',category:'Research and growth'},
  {id:'environment',label:'Development environment configuration',category:'Agent tooling'},
  {id:'testing-tools',label:'Automated testing tool configuration',category:'Agent tooling'},
] as const;
export type ImplementationModule = typeof implementationModules[number]['id'];
export type LegacyConfiguration = {preset:'standard'|'comprehensive'|'custom';modules:ImplementationModule[]};
// Increment when publishing changed prices, limits or package capabilities. Saved snapshots remain immutable.
export const packageDefinitionVersion = '2.1.0';
export const packageAccess = {
  mandatory:'Authorized website CMS or repository access sufficient for the approved changes, and relevant search performance data (read-only access or supplied exports). Missing access or data is a stated limitation; request only what the specific implementation requires.',
  optional:'Hosting, DNS, CDN, analytics and official business profiles only when necessary for a specific approved implementation. Use existing website access, publicly available verified information and authorized client materials first. Do not automatically request unrelated business accounts, operational systems or private business information.',
} as const;
export const supportsContentDevelopment = (packageId:ServicePackageId) => packageId==='initial'||packageId==='growth'||packageId==='leadership';
export const contentDevelopmentPolicy = 'Content Development is an optional implementation capability, never a monthly production quota. Prioritize service page expansions, customer FAQs, purchasing and quote guides, service comparisons, decision frameworks and interactive tools, case studies based on verified client-supplied information, and original research based on available, authorized business data. Generate content only when a meaningful opportunity is supported by research, customer intent and verified business information. Do not manufacture content to satisfy a monthly quota. Require minimal client coordination; prioritize existing website access, publicly available verified information and authorized client materials. Defer opportunities needing unavailable evidence rather than inventing facts or routinely requesting more materials.';
export type DeliverableLimits = {existingPages:number|null;contentAssets:number;outreachPitches:number;quarterlyResearchAssets:number};
export const servicePackages = [
  {id:'initial',name:'Initial Optimization',price:750,priceSuffix:'',billing:'one-time',cadence:'One working day',
    modules:['technical','performance','entity','structured-data','commercial','extractability','findings','competitive','environment','testing-tools'],
    limits:{existingPages:null,contentAssets:0,outreachPitches:0,quarterlyResearchAssets:0},
    capabilities:['All applicable standardized technical implementation strategies','Business-specific assessment recommendations and competitive differentiation','Development and testing setup; comprehensive implementation validation'],
    activities:'Inspect all selected methodology areas and execute justified improvements without requiring a deficiency in every category. Target one working day including inspection, validation and handoff. Explicitly enabled Content Development permits proportionate evidence-backed strategic assets within this same time budget, with commercial justification, available authorized sources and exact draft approval. Private source preparation is competitive differentiation, not recurring content production. Initial asset scope is effort-bounded; recurring production ceilings do not apply and no output is promised. Extensive ongoing content production, external outreach campaigns and recurring authority development require separate approval.'},
  {id:'foundation',name:'Foundation',price:350,priceSuffix:'',billing:'monthly',cadence:'Monthly visibility assessment',
    modules:['technical','performance','entity','structured-data','commercial','extractability','findings','competitive','environment','testing-tools'],
    limits:{existingPages:2,contentAssets:0,outreachPitches:0,quarterlyResearchAssets:0},
    capabilities:['Monthly visibility assessment and competitive monitoring','Technical health monitoring and necessary minor remediation','Entity and structured-data maintenance; validation and monthly performance reporting'],
    activities:'Maintain and improve the existing implementation rather than repeat baseline work. Plan monthly visibility assessment, technical health monitoring and necessary minor remediation, entity and structured-data maintenance, competitive monitoring, validation and monthly performance reporting.'},
  {id:'growth',name:'Growth',price:750,priceSuffix:'',billing:'monthly',cadence:'Biweekly visibility monitoring',
    modules:['technical','performance','entity','structured-data','commercial','extractability','findings','competitive','topical','external','environment','testing-tools'],
    limits:{existingPages:4,contentAssets:2,outreachPitches:10,quarterlyResearchAssets:1},
    capabilities:['Foundation capabilities with biweekly visibility monitoring','Competitive citation analysis and topical authority development','Technical and entity expansion; monthly strategic recommendations','Optional Content Development for research-supported website opportunities; no production quota'],
    activities:'Include Foundation maintenance, validation and monthly performance reporting, with biweekly visibility monitoring, competitive citation analysis, topical authority development through existing content optimization, technical and entity expansion, and monthly strategic recommendations. New content development requires the Content Development option. Targeted editorial outreach pitches or draft pitches share one allowance; external outreach and publication require appropriate authorization.'},
  {id:'leadership',name:'Category Leadership',price:2000,priceSuffix:'+',billing:'monthly',cadence:'Weekly visibility monitoring',
    modules:implementationModules.map(m=>m.id),
    limits:{existingPages:8,contentAssets:4,outreachPitches:25,quarterlyResearchAssets:1},
    capabilities:['Growth capabilities with weekly visibility monitoring','Advanced competitive intelligence; optional original research when evidence supports it','External authority development; controlled AEO experiments','Advanced technical optimization and monitoring'],
    activities:'Include Growth capabilities, validation, monthly performance reporting and strategic recommendations, with weekly visibility monitoring, advanced competitive intelligence, external authority development, controlled AEO experiments, and advanced technical optimization and monitoring. Original research is optional with Content Development enabled and available authorized data; the quarterly research allowance is a ceiling, never a required deliverable. Distinguish established practices from experimental techniques; experiments require explicit approval and bounded hypotheses. Check the quarterly research ledger across all three monthly periods.'},
] as const;
export type ServicePackageId = typeof servicePackages[number]['id'];
export const recurringContextFields = [
  ['reportingPeriod','Current reporting period'],['previousResults','Previous implementation results'],
  ['completedOptimizations','Previously completed optimizations'],['newFindings','New assessment findings'],
  ['competitorChanges','Changed competitor behavior'],['visibilityTrends','Visibility trends'],
  ['outstandingOpportunities','Outstanding opportunities'],
] as const;
export type RecurringContext = Partial<Record<typeof recurringContextFields[number][0],string>> & {remainingAllowances?:Partial<DeliverableLimits>};
export type PackageConfiguration = {packageId:ServicePackageId;modules:ImplementationModule[];contentDevelopment?:boolean;limits?:Partial<DeliverableLimits>;recurring?:RecurringContext};
export type ImplementationConfiguration = PackageConfiguration | LegacyConfiguration;
export type NormalizedConfiguration = PackageConfiguration & {limits:DeliverableLimits;packageDefinitionVersion:string;packageSnapshot:typeof servicePackages[number]};
export const limitLabels:Record<keyof DeliverableLimits,string> = {existingPages:'Existing-page optimizations',contentAssets:'Substantial content assets',outreachPitches:'Targeted editorial pitches or draft pitches',quarterlyResearchAssets:'Proprietary research assets per quarter'};
export function packageConfiguration(packageId:ServicePackageId='initial'):NormalizedConfiguration {
  const definition=servicePackages.find(p=>p.id===packageId)??servicePackages[0];
  return {packageId:definition.id,modules:implementationModules.filter(m=>(definition.modules as readonly string[]).includes(m.id)).map(m=>m.id),contentDevelopment:false,limits:{...definition.limits},packageDefinitionVersion,packageSnapshot:definition};
}
// Compatibility for callers using old configurations. Stored historical rows are never rewritten.
export function presetConfiguration(preset:LegacyConfiguration['preset']):LegacyConfiguration {
  return {preset,modules:implementationModules.filter(m=>preset==='comprehensive'||m.id!=='experimental').map(m=>m.id)};
}
export function normalizeConfiguration(configuration?:ImplementationConfiguration):NormalizedConfiguration {
  if(!configuration)return packageConfiguration();
  const current='packageId' in configuration?configuration:{...packageConfiguration(),modules:configuration.modules};
  const result=packageConfiguration(current.packageId);
  result.contentDevelopment=supportsContentDevelopment(result.packageId)&&current.contentDevelopment===true;
  result.modules=implementationModules.filter(m=>current.modules.includes(m.id)).map(m=>m.id);
  const bounded=(value:unknown,max:number|null):number|null=>typeof value==='number'&&Number.isInteger(value)&&value>=0?(max===null?value:Math.min(value,max)):max;
  for(const key of Object.keys(limitLabels) as (keyof DeliverableLimits)[]){
    const value=bounded(current.limits?.[key],result.limits[key]);
    (result.limits as Record<string,number|null>)[key]=value;
  }
  if(result.packageId!=='initial'){
    result.recurring={};
    for(const [key] of recurringContextFields)if(current.recurring?.[key]?.trim())result.recurring[key]=current.recurring[key]!.trim().slice(0,6000);
    if(current.recurring?.remainingAllowances){
      result.recurring.remainingAllowances={};
      for(const key of Object.keys(limitLabels) as (keyof DeliverableLimits)[])
        if(current.recurring.remainingAllowances[key]!==undefined)(result.recurring.remainingAllowances as Record<string,number|null>)[key]=bounded(current.recurring.remainingAllowances[key],result.limits[key]);
    }
  }
  return result;
}
