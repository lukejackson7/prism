import {z} from 'zod';
type Row=Record<string,any>;
const passage=z.object({url:z.string().url(),excerpt:z.string().trim().min(1).max(1800)});
// A model's factual certainty is deliberately separate from its value judgment.
// References must survive the ordinary original-source admission path as well.
export const interventionValueSchema=z.object({
 currentState:z.array(passage).min(1).max(4),
 buyerDecision:z.string().trim().min(1).max(1200),
 incrementalValue:z.string().trim().min(1).max(1800),
 significance:z.enum(['substantive','minor','unknown']),
 contribution:z.enum(['buyer-decision','source-evidence','functional-repair','presentation-only','unknown']),
 visibilityContribution:z.string().trim().min(1).max(1200),
 equivalenceCheck:z.string().trim().min(1).max(1200),
 alternativesConsidered:z.string().trim().min(1).max(1800),
 valueFor750:z.enum(['sufficient','insufficient','uncertain']),
 valueReason:z.string().trim().min(1).max(1800),
 combinedValueFor750:z.enum(['sufficient','insufficient','uncertain']).optional(),
 combinedValueReason:z.string().trim().min(30).max(1800).optional(),
});

export function interventionValue(o:Row){
 const parsed=interventionValueSchema.safeParse(o.valueAssessment??o.competitiveFinding?.valueAssessment);
 const evidence:Row[]=o.evidence??o.support??[];
 const assessment=parsed.success?parsed.data:undefined;
 const grounded=!!assessment&&assessment.currentState.every(e=>evidence.some(s=>s.url===e.url&&String(s.excerpt??'').includes(e.excerpt)));
 // Retain specifically verified corrective work. Severity labels, explanation
 // length, a missed recommendation and arbitrary fact reuse cannot establish it.
 const impact=o.customerImpact;
 const verifiedConsequence=impact?.verified===true&&['contact_accuracy','service_eligibility','request_completion','customer_access'].includes(impact.kind)&&
  !!impact.detail&&impact.evidence?.some((e:Row)=>evidence.some(s=>s.url===e.url&&s.excerpt===e.excerpt));
 const originalCorrection=o.status==='Confirmed issue'&&o.claim?.kind==='value'&&['identity-consistency','locations','accessibility'].includes(o.key)&&/name|telephone|phone|email|address|url|areaServed/.test(JSON.stringify(o.claim.path??[]));
 const reviewedCorrection=o.externalIntervention===true&&!o.planningOnly&&o.externalReview?.verified===true&&o.externalReview?.reviewer!==o.externalReview?.proposer&&o.externalReview?.interventionKind!=='evidence placement'&&o.externalReview?.customerBenefit;
 const corrective=verifiedConsequence||originalCorrection||!!reviewedCorrection;
 const substantive=grounded&&assessment!.significance==='substantive'&&assessment!.contribution!=='presentation-only'&&assessment!.contribution!=='unknown';
 const sufficient=substantive&&assessment!.valueFor750==='sufficient';
 return {assessment,grounded,substantive:substantive||corrective,sufficient:sufficient||corrective,
  reason:assessment&&!grounded?'Commercial current-state references are not supported by the intervention evidence':grounded?assessment!.valueReason:
   corrective?'Specific evidenced customer or functional consequence; confirm current severity and execution scope':
   'Substantive incremental buyer or source value and a defensible $750 engagement have not been established',
  factualConfidence:o.confidence??'unassessed',
  commercialSignificance:corrective?'substantive':grounded?assessment!.significance:'unknown',
  visibilityContribution:grounded?assessment!.visibilityContribution:'Unmeasured; no supported incremental visibility contribution established',
  authorization:'Conditional: actual access, factual approval and exact execution permission must be verified independently'};
}

export const interventionValueInstructions=`For each proposed intervention include valueAssessment:{currentState:[{url,excerpt}],buyerDecision,incrementalValue,significance:'substantive'|'minor'|'unknown',contribution:'buyer-decision'|'source-evidence'|'functional-repair'|'presentation-only'|'unknown',visibilityContribution,equivalenceCheck,alternativesConsidered,valueFor750:'sufficient'|'insufficient'|'uncertain',valueReason,combinedValueFor750:'sufficient'|'insufficient'|'uncertain',combinedValueReason}. Current-state passages must be exact and included in the finding's evidence. Compare the actual destination and existing access to the proposed result. Describe what a buyer or source reader can meaningfully decide or verify afterward that they cannot equally decide or verify now. Independently evaluate factual confidence, commercial significance, plausible visibility contribution, execution feasibility and authorization. The $750 price is for the complete one-day engagement; evaluate complementary substantive interventions together as well as individually. In combinedValueReason identify the complementary work and explain its combined buyer value; use uncertain when this is not established. Do not treat small or redundant tasks as substantive merely because they are bundled. valueFor750 describes this individual intervention, not a prerequisite for inclusion in a package. Labor hours and persuasive explanation are not value evidence. Ordinary internal links, generic wording, moving existing claims or packaging readily accessible copy are presentation-only unless demonstrated substantive buyer or source value supports a different judgment. A credible claim is not automatically a differentiator. Explain alternatives considered and why this intervention is preferable, including no work. Do not mark every proposal substantive or sufficient. Unknown value remains uncertain. Preserve serious findings even outside the one-day package. Never claim measured AI visibility or revenue improvements without subsequent measurement.`;
