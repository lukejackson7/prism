// Synthetic controls only. Never apply this stipulated review to historical
// research or a real prospect: those must supply their own value evaluation.
export function fixtureValue(evidence:Record<string,any>[],decision:string,increment:string){
 return {currentState:evidence.slice(0,4).map(({url,excerpt})=>({url,excerpt:String(excerpt).slice(0,1800)})),buyerDecision:decision,incrementalValue:increment,
  significance:'substantive' as const,contribution:'buyer-decision' as const,
  visibilityContribution:'Hypothesis only; no AI visibility lift measured in this synthetic control.',
  equivalenceCheck:'Inspect the exact destination and cancel equivalent work.',
  alternativesConsidered:'This synthetic positive control stipulates a consequential buyer task; ordinary links and cosmetic edits are insufficient.',
  valueFor750:'sufficient' as const,valueReason:'Synthetic value-review stipulation for execution-boundary regression only: '+increment};
}
