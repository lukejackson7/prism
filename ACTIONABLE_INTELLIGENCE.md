# Actionable intelligence validation

Reviewed December 16, 2026, using an offline backup of `data/aeo.db`. The review blocks network requests and checks that successful provider responses and usage records remain unchanged. Run `node --import tsx scripts/review-actionable-intelligence.mts` to reproduce; full generated assessments are written under ignored `tmp/actionable-intelligence/`. Customer evidence is not committed to the repository.

## Actual saved assessment review

The saved **ATX Lawn** assessment has ten eligible responses: two recommendations from seven classifiable responses, five mentions and three website citations. Three recommendation classifications remain uncertain. The distinct **ATX Lawn Co.** record has unresolved scope and receives no verified visibility rate or commercial proposal. These records must not be merged on name similarity.

ATX Lawn's contact-page passage ends with an incomplete Northwest Austin service-area statement. The proposed project asks the owner to confirm actual boundaries and complete that passage; it does not suggest expanding the real service area. The homepage says “About ATX Lawn” while saved footer/title information uses “keep.” The project asks the owner to confirm the public identity, then align titles, metadata and footer. The supplied title draft retains an owner-confirmation placeholder. Missing homepage navigation to leaf cleanup remains a maintenance/review item, excluded from the commercial opportunity count and initial AEO scope.

Saved Grass Works Lawn Care pages provide specific geographic descriptions to compare with ATX Lawn's incomplete statement. The comparison links both businesses' source passages and reuses their existing crawls. It does not claim that broader coverage caused Grass Works' recommendation frequency. Grass Works' own assessment identifies inconsistent credentials/years/rating claims, differing commercial service areas and unfinished page copy; its stronger visibility does not make its content automatically correct.

The generated ATX Lawn plan can support a factual implementation conversation. Its three business improvements require owner confirmation and CMS access; overlapping title/identity work should be scoped together by the consultant. Identity/title findings do not yet have a demonstrated question-specific visibility relationship. The location finding shares the measured geographic context, which is a hypothesis about relevance, not causal evidence.

ATX Plumbing and Pink Cactus Productions do not have enough currently eligible evidence in the reviewed records to justify proposals. The output retains that limitation instead of inventing opportunities from missing measurement.

## Evidence boundaries

- Competitor domain labels resolve to saved business identities only on a matching official domain. Source labels, directory links and descriptive headings are excluded from competitor rankings. Unresolved named candidates remain unverified.
- Recommendations, mentions and citations have separate counts. Recommendation uncertainty is excluded from its denominator; a response citation does not attribute every statement to that source.
- Competitor advantages require grounded saved passages. Recurring explicitly recommended competitors can receive a free cited-page inspection during authorized research. Shared successful crawls are reused, collection failures retain uncertainty, and no additional paid analysis is introduced.
- Existing public-source evidence can corroborate identity. External listing accuracy and unsupported description claims remain review tasks until the exact listing and passages establish a deficiency. No external corrections are manufactured.
- Initial deliverables contain exact work, affected pages, owner information, access, available drafts and completion checks. Monitoring is a conditional pilot, with monthly outputs and an explicit option to reduce cadence or end service when actionable work does not recur. One-time fixes do not justify a subscription.
- Dated response IDs, question versions, services, geography, intent, provider/model/channel and stored configuration remain available. Historical comparisons require newer matching samples, show classifiable denominators and distinguish observed changes from sampling variation and model/search changes. Undisclosed models are excluded. No visibility increase is guaranteed.

## Regression checks

`npm test` covers the existing budget authorization, concurrency, recovery, restart, diagnostics, reporting and provider behavior, plus question dimensions, uncertainty, competitor identity/grounding, commercial qualification, shared free collection and longitudinal comparisons. `npm run build` type-checks server/client and produces the production bundle. `scripts/compact-research-smoke.mts` checks collapsed evidence, stable polling, all business tabs and desktop/mobile layouts with mocked providers and isolated storage.

The original research architecture, saved evidence and budget ledger are retained. Derived intelligence requires no paid requests. New collection uses the existing safe crawl transport and task/recovery store. Existing successful paid analyses are reused rather than invalidated to obtain richer wording.

Final validation: all 78 tests passed; the production build passed; the mocked rendered regression passed at 1366px, 1920px and 390px. The final offline review retained ATX Lawn's 2/7 classifiable recommendations, three uncertain classifications, three business opportunities and one maintenance item. Saved paid responses and accounting remained unchanged.
