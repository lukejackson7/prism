# Visibility eligibility recovery

Operation `2883b55a-c7e5-46c4-9de0-190e8ffb5069` - Residential roofing, Austin, Texas. Recovered locally on December 17, 2026.

The saved operation now measures all 10 verified businesses using the original 10 successful shared searches. It produces 64 applicable business-response observations, including 33 provider-selection observations and 31 informational observations. Completion is `succeeded`. Three additional candidates remain excluded by their original evidence limitations. No new provider, discovery, analysis, measurement, or crawl request was made.

## Cause and correction

`offeringMatches()` previously required exact canonical labels for specialties. `relevant()` combined that comparison with market categories, so labels such as "Residential roof replacement" could not use supported "Roof Replacement" capabilities. Generated questions were balanced by intent (six selection, four informational), but all six selection questions required specialties; there was no general hiring baseline. Successful transport was therefore mistaken for useful measurement coverage.

The shared matcher now separates general purchasing scope from specific capabilities. It uses grounded semantic industry judgments already saved by verification, language equivalences, inflection normalization, and literal affirmative service claims or saved official offering passages/headings. Every distinctive specialty concept must be supported in one claim or passage. Verified industry context can resolve omitted category wording (for example, a leak-repair offering on a verified roofing site), but cannot supply missing materials, emergency capabilities, installation, inspection, or replacement. Unfamiliar terminology stays mandatory instead of being mapped to an exhaustive industry taxonomy.

Supplemental evidence excludes supplier/third-party attribution, negated offerings, blog/news/author/tag/category paths, testimonials, and headings phrased as questions or editorial advice. Negation is capability-sensitive: "repairs roofs it did not install" supports repair, without proving installation. Residential/commercial and geographic restrictions remain enforced. No roofing-specific eligibility override was added.

Future generated campaigns retain six purchasing and four informational questions, with at least three general purchasing questions. A specialty-heavy generated set is supplemented locally before its first measurement. A generated general label is also checked against the query: unrecognized technical concepts force a safe local fallback instead of silently treating a specialty question as general. General questions are placed first so reduced coverage retains a purchasing baseline. Existing campaign questions are never rewritten. The research measurement executor checks business-question applicability before reserving or dispatching a new request; a question with no eligible business is skipped and exposed for review. Cached successful responses remain reusable without spending.

## Recovered businesses

"Observations" includes only applicable successful responses. "Recommended" uses classifiable purchasing responses as its denominator; informational questions never enter it. All samples remain preliminary. "Work items" are supported optimization opportunities, not completed work or sold services.

| ID | Business | Observations | Recommended | Citations | Work items | Commercial decision |
|---|---|---:|---:|---:|---:|---|
| 170 | ATX Roofing & General Contracting | 8 | 0/4 | 0 | 7 | Ready to pitch |
| 171 | 512ROOFS.COM | 3 | 0/1 | 0 | 5 | Ready to pitch |
| 172 | 4 Roofs Inc | 0 | Not eligible | 0 | 4 | Research further |
| 173 | Matthew Lorand Roofing and Restoration Company | 8 | 0/5 | 0 | 7 | Ready to pitch |
| 174 | Tarrytown Roofing | 6 | 0/3 | 0 | 2 | Ready to pitch |
| 175 | Austin Roofing and Construction | 7 | 0/4 | 0 | 1 | Research further |
| 176 | Acura Roofing Inc | 5 | 0/2 | 0 | 5 | Research further |
| 177 | Rhino Roofers | 0 | Not eligible | 0 | 3 | Research further |
| 178 | Reliance Roofing TX | 0 | Not eligible | 0 | 4 | Research further |
| 179 | Zilker Roofing LLC | 5 | 1/3 | 1 | 4 | Ready to pitch |
| 180 | Oakwood Roofing and Construction LLC | 6 | 0/3 | 0 | 7 | Ready to pitch |
| 181 | Prosperity Roofing & Exteriors | 10 | 2/6 | 2 | 1 | Research further |
| 182 | Transcendent Roofing | 6 | 0/2 | 0 | 4 | Research further |

4 Roofs Inc and Reliance Roofing TX remain excluded for geographic evidence that does not establish the requested market. Rhino Roofers remains excluded for a material scope conflict. Their observations and rate denominators remain zero; missing eligibility is not a negative visibility measurement. Austin Roofing and Construction retains its incomplete-analysis disclosure and "Research further" recommendation. The historical worker checkpoint remains partially_complete because its analysis task still needs review; the independently recomputed customer-facing completion state is succeeded because the requested 10 businesses have qualified measurements and plans.

Applicable historical question versions (all other pairs carry an exported exclusion reason):

| Business ID | Applicable question versions |
|---|---|
| 170 | 460, 461, 463, 464, 465, 466, 467, 468 |
| 171 | 461, 465, 468 |
| 172 | None - verification unresolved |
| 173 | 460, 461, 462, 463, 464, 465, 466, 468 |
| 174 | 461, 463, 464, 465, 466, 468 |
| 175 | 459, 461, 463, 464, 465, 466, 468 |
| 176 | 461, 464, 465, 466, 468 |
| 177 | None - verification unresolved |
| 178 | None - verification unresolved |
| 179 | 461, 463, 464, 465, 468 |
| 180 | 460, 461, 464, 465, 466, 468 |
| 181 | 459, 460, 461, 462, 463, 464, 465, 466, 467, 468 |
| 182 | 461, 464, 465, 466, 467, 468 |

Questions 459-464 are purchasing questions: leak/flashing repair, hail inspection, residential replacement, emergency tarping/storm repair, standing-seam metal systems, and inspection/repair-versus-replacement assessment. Questions 465-468 are informational. Capability labels, original wording, matched evidence URLs/excerpts, scope, and exclusion reasons are retained in the fixture export. General roofing evidence alone does not qualify a business for standing-seam systems or emergency tarping.

## Recovery and provenance

Visibility, response classifications, eligible competitor comparisons, optimization work, initial project proposals, monitoring pilots, and monthly-service recommendations are recomputed from saved evidence. Competitor comparisons use applicable shared observations and disclose whether recommendation denominators are comparable. Existing reports, sales records, activity, provider responses, citations, prompt versions, campaign question memberships, market restrictions, usage ledger, budget ownership, and historical build records are preserved. Where saved targeted evidence is merged into an audit, original page text is retained in evidenceVersions and exported alongside the merged evidence. New local execution builds are recorded separately.

Before refreshing stored plans, recovery archives the original completed/interrupted checkpoint and plans under `research.recoveryBaseline.<operationId>`. The full export includes this baseline, current plans, business identity aliases, and all 130 business-question eligibility decisions (13 candidates x 10 questions). Each decision includes IDs, general/specialty scope, required concepts, eligibility, reason, and supporting evidence.

Completion exposes `eligibilityHealth.abnormal` whenever successful searches and verified businesses yield zero observations. An idle snapshot automatically attempts saved-evidence recovery and recomputation. If the condition cannot be resolved locally, completion remains unresolved and requires intervention; the recovery never broadens a legitimate scope or buys replacement searches.

Historical accounting is unchanged: authorized budget $0.50; committed/reserved $0.46965; historical estimated expenditure $0.2845166; remaining authorization $0.03035. The ledger has no reported charges for this operation; that does not mean the historical requests were free. Recovery cost is $0.

## Reproduction and validation

Run from the workspace root:

```powershell
node --import tsx scripts/replay-roofing-research.mts
node --import tsx scripts/replay-roofing-research.mts --apply
node --import tsx scripts/replay-hvac-refinement.mts
npm.cmd test
npx.cmd tsc --noEmit
npm.cmd run build
```

The roofing script first backs up the database, refuses active workers, blocks external fetches, crawls and provider adapters, and verifies immutable paid, financial, question, report, and build history. By default it works on a private copy. `--apply` refreshes only derived research state after backup. Do not run a source-mutating recovery concurrently with a replay that asserts the source database is unchanged.

The compressed full export and SHA-256 manifest are in `server/src/fixtures/roofing-full-research.*`. `visibilityEligibility.test.ts` pins every candidate's observation count, purchasing denominator, and recommendation count; tests unknown industries, narrower specialties, polarity, official capability recovery, general baseline preparation, skipped spending, and abnormal zero-observation recovery without scope expansion.

Saved cross-industry replay expectations: HVAC 10 verified/measured, 10/10 successful searches, succeeded; plumbing 13 verified/measured, 9/10 successful searches, reduced coverage with the original uncertain request/reservation intact; garage-door 10 verified/measured, 10/10 successful searches, succeeded.

Validation completed: 123/123 regression tests passed; TypeScript checks and production build passed. All three saved cross-industry replays passed with zero external requests and unchanged source provider/financial/build history.
