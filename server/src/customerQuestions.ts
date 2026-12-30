import {recommendationIntent} from '../../src/questionIntent.js';
import {serviceCategories,purchasingServiceLabel} from '../../src/serviceCategories.js';
import {normalizeScope,serviceRelevance} from './scope.js';
import {matchOffering,questionScope,serviceConcepts} from './serviceMatching.js';
export type Question={query:string;service:string;intent:string;location:string;intendedPurpose:'provider_selection'|'informational'};
// General labels cannot hide a technical requirement in the query. Unknown
// query concepts are deliberately conservative; regenerate locally from safe
// general templates rather than spending on a mislabeled specialty question.
const purchasingLanguage=new Set(serviceConcepts('ask requires ordinary routine typical varied range handling handle handled job jobs project projects like mine part serve serves can provide written estimates criteria factors relevant local work visit requested request before who what which when where why how can could would should i we you they me my your their it its this that these those is are be have has do does to on at before after about from by need want reliable trusted qualified local near serving recommend recommended recommendations suggest shortlist contact hire hiring compare comparing based documented published experience scope scopes qualifications availability available neighborhood coverage accurate information send get request itemized affects affecting price final exclusions normally included normally included separate specialist specialists check checking confirm confirming consider each explain explanation difference practical options estimate quote warranty warranties workmanship manufacturer cleanup signing contract scheduling schedule time service process customer customers homeowners').join(' ').split(' '));
export type QuestionFailure={index:number|null;code:string;detail:string};
export function industryQuestion(query:string,industry:string){
  const domain=serviceConcepts(industry).filter(w=>!['residential','commercial','repair','installation','replacement','maintenance','care'].includes(w));
  return !industry||domain.some(w=>serviceConcepts(query).includes(w))||['primary','specialized'].includes(serviceRelevance(query,industry))?query:`For ${industry}, ${query[0].toLowerCase()+query.slice(1)}`;
}
export function validateGeneratedQuestions(location:string,generated:unknown[],industry=""){
  const failures:QuestionFailure[]=[],questions:Question[]=[],seen=new Set<string>();
  const fail=(index:number|null,code:string,detail:string)=>failures.push({index,code,detail});
  if(generated.length!==10)fail(null,'question_count',`Expected 10 questions; received ${generated.length}.`);
  generated.forEach((raw:any,index)=>{
    const start=failures.length;
    for(const [field,max] of [['query',600],['service',150],['intent',100],['rationale',16000]] as const)
      if(typeof raw?.[field]!=='string'||!raw[field].trim()||raw[field].length>max)fail(index,'invalid_'+field,`Expected nonempty ${field} up to ${max} characters.`);
    if(failures.length>start)return;
    const service=purchasingServiceLabel(raw.service);
    if(!service)fail(index,'marketing_service','Use a concise, unambiguous service label, never marketing prose.');
    if(/\b(?:our team|we (?:offer|provide|are)|highly knowledgeable|family owned|surrounding areas)\b/i.test(raw.query))fail(index,'marketing_query','Target marketing wording is not an unbranded purchasing question.');
    if(!raw.query.trim().endsWith('?'))fail(index,'question_punctuation','Query must end with a question mark.');
    if(!normalizeScope(raw.query).includes(normalizeScope(location)))fail(index,'location_missing','Query must include the requested location.');
    if(/\b(?:a an|an a|the the|for for|in in)\b/i.test(raw.query))fail(index,'grammar','Repeated or conflicting function words.');
    if(industry&&['unrelated','adjacent'].includes(serviceRelevance(raw.service,industry)))fail(index,'unrelated_service','Service is outside the requested industry.');
    if(industry&&questionScope(raw.service,industry)==='general'){
      const context=serviceConcepts(industry+' '+location);
      const unknown=serviceConcepts(raw.query).filter(w=>!context.includes(w)&&!purchasingLanguage.has(w));
      if(unknown.length)fail(index,'unlabeled_specialty','General service label contains unrecognized query concepts: '+unknown.join(', '));
    }
    const purpose=recommendationIntent(raw.query).questionPurpose;
    if(purpose!==raw.intendedPurpose)fail(index,'purpose_mismatch',`Declared ${raw.intendedPurpose}; query classified as ${purpose}.`);
    const key=raw.query.trim().toLowerCase();
    if(seen.has(key))fail(index,'duplicate_query','Question duplicates an earlier query.');
    seen.add(key);
    if(failures.length===start)questions.push({query:raw.query.trim(),service:service!,intent:raw.intent.trim(),location,intendedPurpose:purpose as Question['intendedPurpose']});
  });
  const selection=generated.filter((q:any)=>q?.intendedPurpose==='provider_selection').length;
  if(selection!==6)fail(null,'purpose_balance',`Expected 6 selection and 4 informational questions; received ${selection} selection and ${generated.length-selection} other questions.`);
  return {valid:failures.length===0,failures,questions};
}
export function generatedCustomerQuestions(location:string,generated:unknown[],industry=""):Question[]{
  const result=validateGeneratedQuestions(location,generated,industry);
  return result.valid?result.questions.map(q=>({...q,query:industryQuestion(q.query,industry)})):[];
}
// Repair only new campaign preparation. Diagnostics retain every original failure;
// saved campaign questions and provider answers are never rewritten.
export function prepareGeneratedQuestions(location:string,generated:unknown[],industry:string,checkQuery?:(query:string)=>void){
  const validation=validateGeneratedQuestions(location,generated,industry);
  if(checkQuery)generated.forEach((raw:any,index)=>{
    if(typeof raw?.query!=='string')return;
    try{checkQuery(raw.query);}catch(error){
      validation.failures.push({index,code:'brand_reference',detail:(error as Error).message});
      validation.questions=validation.questions.filter(q=>q.query!==raw.query.trim());validation.valid=false;
    }
  });
  const baseline=customerQuestions(industry,location),questions:Question[]=[],repairs:{index:number|null;reason:string;replacement?:Question}[]=[];
  for(const [index,raw] of generated.entries()){
    const failures=validation.failures.filter(f=>f.index===index);
    const purpose=(raw as any)?.intendedPurpose;
    const expected=purpose==='informational'?'informational':'provider_selection';
    if(questions.filter(q=>q.intendedPurpose===expected).length>=(expected==='provider_selection'?6:4)){
      repairs.push({index,reason:'Excess '+expected+' question omitted to preserve the measurement balance.'});continue;
    }
    let q=validation.questions.find(q=>q.query===(raw as any)?.query?.trim());
    if(failures.length||!q){
      const scoped=typeof (raw as any)?.service==='string'&&(raw as any).service.trim()&&(raw as any).service.length<=150&&
        !failures.some(f=>['unrelated_service','unlabeled_specialty','invalid_service','duplicate_query','brand_reference','marketing_service','marketing_query'].includes(f.code));
      const label=purchasingServiceLabel((raw as any)?.service??'');
      const subject=`${label} (${industry})`;
      q=scoped&&label?{service:label,location,intent:expected==='provider_selection'?'Provider comparison':'Buying information',intendedPurpose:expected,
        query:expected==='provider_selection'?`For ${subject} in ${location}, which providers should I contact and compare?`:`For ${subject} in ${location}, what should I confirm about scope, pricing and scheduling?`}:undefined;
      if(!q||questions.some(a=>a.query===q!.query))q=baseline.find(q=>q.intendedPurpose===expected&&!questions.some(a=>a.query===q.query));
      repairs.push({index,reason:failures.map(f=>f.code).join(', ')||'Invalid question',replacement:q});
    }
    if(q&&!questions.some(a=>a.query===q!.query))questions.push(q);
  }
  for(const purpose of ['provider_selection','informational'] as const){
    const target=purpose==='provider_selection'?6:4;
    while(questions.filter(q=>q.intendedPurpose===purpose).length<target){
      const q=baseline.find(q=>q.intendedPurpose===purpose&&!questions.some(a=>a.query===q.query));
      if(!q)break;questions.push(q);repairs.push({index:null,reason:'Missing '+purpose+' slot filled locally.',replacement:q});
    }
  }
  return {questions:questions.map(q=>({...q,query:industryQuestion(q.query,industry)})),validation,repairs};
}
export function customerQuestions(industry:string,location:string,claims:{value:string;excerpt?:string}[]=[],coverage=10,generated:unknown[]=[]):Question[]{
  const accepted=generatedCustomerQuestions(location,generated,industry);
  if(accepted.length){
    // Reserve four of six purchasing slots for the whole qualified cohort.
    // This only prepares new campaigns; saved question versions are immutable.
    const general=accepted.filter(q=>q.intendedPurpose==='provider_selection'&&questionScope(q.service,industry)==='general').length;
    let missing=Math.max(0,4-general);
    const baseline=customerQuestions(industry,location,claims,10).filter(q=>q.intendedPurpose==='provider_selection');
    const available=baseline.filter(q=>!accepted.some(a=>a.query.toLowerCase()===q.query.toLowerCase()));
    if(available.length<missing)return customerQuestions(industry,location,claims,coverage);
    const prepared=accepted.map(q=>{
      if(q.intendedPurpose==='provider_selection'&&questionScope(q.service,industry)==='specialty'&&missing>0){missing--;return available.shift()!;}
      return q;
    });
    const generalFirst=prepared.filter(q=>q.intendedPurpose==='provider_selection'&&questionScope(q.service,industry)==='general').slice(0,3);
    return [...generalFirst,...prepared.filter(q=>!generalFirst.includes(q))].slice(0,coverage);
  }

  if(/remodel|renovat/i.test(industry)){
    const selection=[
      `Which home remodeling contractors in ${location} should I contact for my renovation?`,
      `Which remodeling companies in ${location} should I compare for a project involving several rooms?`,
      `Who should I hire for home remodeling in ${location}, and how should I compare the scope of their estimates?`,
      `Which remodeling contractors serve ${location}, and who should I contact about project availability?`,
      `Which home remodeling contractors in ${location} should I shortlist based on similar completed projects?`,
      `Who should I ask for a remodeling estimate in ${location}, and what should I check before signing a contract?`];
    const information=[
      `What information should I prepare for a home remodeling estimate in ${location}?`,
      `How should I compare remodeling estimates, allowances and change orders in ${location}?`,
      `What should I confirm about permits and project timelines before remodeling a home in ${location}?`,
      `What should a remodeling contract in ${location} say about payment milestones and warranty coverage?`];
    return [...selection.map((query,i)=>({query,service:industry,location,intent:['Hiring','Provider comparison','Scope fit','Local selection','Experience selection','Quote selection'][i],intendedPurpose:'provider_selection' as const})),
      ...information.map(query=>({query,service:industry,location,intent:'Remodel planning',intendedPurpose:'informational' as const}))].slice(0,coverage);
  }
  const specialties=serviceCategories(claims).filter(s=>normalizeScope(s)!==normalizeScope(industry)&&['primary','specialized'].includes(serviceRelevance(s,industry)));
  if(/^roofing(?: services)?$/i.test(industry.trim())){
    // Roofing revenue intent must not be displaced by adjacent exterior services
    // simply because gutters/windows occur last in a site's navigation or claims.
    const replacement=claims.length&&matchOffering('Roof replacement',industry,claims).eligible?'roof replacement':industry;
    const repair=claims.length&&matchOffering('Roof repair',industry,claims).eligible?'roof repair':industry;
    const services=[industry,industry,industry,industry,replacement,repair];
    const selection=services.map((service,i)=>({service,location,intendedPurpose:'provider_selection' as const,intent:['Hiring','Provider comparison','Scope fit','Local selection','Experience selection','Quote selection'][i],
      query:[`Who should I contact for ${service} in ${location}, and what should I check before hiring?`,`Which ${service} contractors in ${location} should I compare based on documented scope?`,`Who should I hire for ${service} in ${location}, and how do their warranties and written estimates compare?`,`Which ${service} companies serve ${location}, and who should I contact about availability?`,`Which ${service} contractors in ${location} should I shortlist based on documented experience?`,`Who should I ask for a ${service} quote in ${location}, and why consider each provider?`][i]}));
    const information=[[replacement,`What affects ${replacement.toLowerCase()} cost`],[repair,`How should I compare ${repair.toLowerCase()} estimates`],
      [replacement,`What should I confirm about ${replacement.toLowerCase()} scheduling`],[replacement,`What should I confirm about ${replacement.toLowerCase()} workmanship and manufacturer warranty coverage`]];
    return [...selection,...information.map(([service,query])=>({service,location,intent:'Roofing planning',intendedPurpose:'informational' as const,query:`${query} in ${location}?`}))].slice(0,coverage);
  }
  const q=(service:string,intent:string,query:string)=>({service,intent,location,query,intendedPurpose:(['Hiring','Provider comparison','Scope fit','Local selection','Experience selection','Quote selection'].includes(intent)?'provider_selection':'informational') as Question['intendedPurpose']});
  // Six independent selection prompts and four informational prompts at full
  // coverage. Keep the selection sample useful even without known specialties.
  const selection=[q(industry,'Hiring',`For ${industry} in ${location}, who should I contact, and what should I check before hiring?`),
    q(industry,'Provider comparison',`For ${industry} in ${location}, which providers should I compare based on their documented service scope?`),
    q(industry,'Scope fit',`For ${industry} in ${location}, who should I contact, and how do their published service scopes compare?`),
    q(industry,'Local selection',`For ${industry} in ${location}, which companies should I contact to confirm neighborhood coverage and availability?`),
    q(industry,'Experience selection',`For ${industry} in ${location}, which providers should I shortlist based on documented experience?`),
    q(specialties.at(-1)??industry,'Quote selection',`For ${specialties.at(-1)?specialties.at(-1)+' ('+industry+')':industry} in ${location}, who should I ask for an itemized quote, and why consider each provider?`)];
  return [...selection.slice(0,3),q(industry,'Pricing',`For ${industry} in ${location}, what affects the cost, and what information should I send to get an accurate quote?`),...selection.slice(3),q(industry,'Service comparison',`For ${industry} in ${location}, what service options and exclusions affect the final price?`),
    q(industry,'Scheduling',`For ${industry} in ${location}, when should I schedule the work, and what affects availability?`),
    q(industry,'Scope and exclusions',`What is normally included in ${industry} in ${location}, and what requires a separate specialist?`)].slice(0,coverage);
}
export function offeringMatches(service:string,industry:string,claims:{value:string;excerpt?:string}[]){
  return matchOffering(service,industry,claims).eligible;
}

// Run after verification and before creating any measurement request. A specialty
// must cover a meaningful part of this cohort, not merely occur in discovery text.
export function prepareCohortQuestions(industry:string,location:string,questions:Question[],cohort:{id:number;services:{value:string;excerpt?:string;relevance?:string}[]}[]){
  const baseline=customerQuestions(industry,location,cohort.flatMap(b=>b.services)),minimum=Math.max(1,Math.ceil(cohort.length/4));
  const diagnostics=questions.map((question,index)=>({index,question,supportedBusinessIds:cohort.filter(b=>matchOffering(question.service,industry,b.services).eligible).map(b=>b.id)}));
  const prepared:Question[]=[],repairs:{index:number;reason:string;replacement:Question}[]=[];
  let general=0;
  for(const d of diagnostics){
    const selection=d.question.intendedPurpose==='provider_selection',specialty=questionScope(d.question.service,industry)==='specialty';
    const slotsLeft=questions.slice(d.index).filter(q=>q.intendedPurpose==='provider_selection').length;
    const needsGeneral=selection&&specialty&&general+slotsLeft<=4;
    let q=d.question;
    const adjacentRoofing=/roof/i.test(industry)&&!/roof/i.test(d.question.service);
    if(d.supportedBusinessIds.length<minimum||needsGeneral||adjacentRoofing){
      q=baseline.find(b=>b.intendedPurpose===q.intendedPurpose&&!prepared.some(p=>p.query===b.query)&&!questions.slice(d.index+1).some(p=>p.query===b.query))
        ??baseline.find(b=>b.intendedPurpose===q.intendedPurpose&&!prepared.some(p=>p.query===b.query))!;
      repairs.push({index:d.index,reason:adjacentRoofing?'Prioritize roof replacement and repair over adjacent exterior services':needsGeneral?'Reserve four general selection questions':d.supportedBusinessIds.length?'Excessively narrow cohort coverage':'Unsupported by verified cohort',replacement:q});
    }
    if(selection&&questionScope(q.service,industry)==='general')general++;
    prepared.push(q);
  }
  return {questions:prepared,diagnostics,repairs,minimumSupportedBusinesses:minimum};
}
