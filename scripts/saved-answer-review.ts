// Human passage review of the ten complete saved answers, not model-generated labels.
// IDs refer only to regression operation f4dbba5b-4331-4155-88e0-99058f7f413c.
export const savedAnswerReview=[
  {id:172,expected:{119:'shortlist_inclusion',120:'shortlist_inclusion'},reason:'Intro: providers worth comparing and research shortlist. Both appear in provider rows; not a ranking does not negate inclusion.'},
  {id:173,expected:{118:'shortlist_inclusion',119:'shortlist_inclusion',120:'shortlist_inclusion'},reason:'Intro: providers to consider. ATX Lawn Co. and ATX Lawn have separate rows and separate official domains.'},
  {id:174,expected:{119:'neutral_mention',120:'neutral_mention'},reason:'Service-focused comparison lists offerings. Quick takeaway repeats service fit without an explicit selection or hiring recommendation.'},
  {id:175,expected:{119:'shortlist_inclusion',120:'shortlist_inclusion',128:'shortlist_inclusion'},reason:'Intro explicitly says starting list. 50K appears without its legal LLC suffix. All three are candidates, despite the not-a-ranking disclaimer.'},
  {id:176,expected:{},reason:'Process table and concluding best matches name other providers. None of the eight target businesses appears.'},
  {id:177,expected:{120:'neutral_mention',132:'neutral_mention'},reason:'Fact table of providers advertising estimates. Grass Works resolves through its official row link; Top Choice is an estimate example. No hiring recommendation.'},
  {id:178,expected:{130:'shortlist_inclusion',128:'shortlist_inclusion'},reason:'Heading: Austin lawn-care shortlist. Directory sourcing affects factual verification, not whether the answer included these candidates.'},
  {id:179,expected:{118:'neutral_mention'},reason:'ATX Lawn Co. supplies examples of plan inclusions, cost and cancellation terms. It is not a recommendation. ATX Lawn at atxlawn.com is absent.'},
  {id:180,expected:{120:'direct_recommendation',119:'shortlist_inclusion'},reason:'Conclusion says start with Hess Lawns and Grass Works. It separately says compare ATX Lawn for an individual home. Official table passages corroborate identities.'},
  {id:181,expected:{119:'neutral_mention'},reason:'Table supplies public contact details. Instructions to compare quotes do not independently endorse each contact.'}
] as const;
export const beforeMetrics:Record<number,{recommendations:number;denominator:number;mentions:number;citations:number;uncertain:number}>={
  130:{recommendations:0,denominator:9,mentions:1,citations:0,uncertain:1},
  118:{recommendations:0,denominator:0,mentions:0,citations:0,uncertain:0},
  119:{recommendations:3,denominator:6,mentions:7,citations:6,uncertain:4},
  120:{recommendations:1,denominator:5,mentions:6,citations:6,uncertain:5},
  128:{recommendations:0,denominator:8,mentions:2,citations:1,uncertain:2},
  129:{recommendations:0,denominator:0,mentions:0,citations:0,uncertain:0},
  131:{recommendations:0,denominator:0,mentions:0,citations:0,uncertain:0},
  132:{recommendations:0,denominator:9,mentions:1,citations:1,uncertain:1}
};
