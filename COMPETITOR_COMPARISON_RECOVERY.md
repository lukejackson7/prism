# Saved competitor comparison recovery

Assessment 22 (Longhorn Production Services, prospect 45, audit 127, campaign 52) was replayed from saved research with network requests forbidden. The original snapshot remains unchanged. New draft assessment 23 explicitly records `derivedFromReportId: 22`; it is not approved for delivery.

## Confirmed failure

The original measurement contains 12 completed answers, two recommendations and 11 classifiable recommendation observations. Response **632** (Claude, experience shortlist question) requires review. The seven verified eligible market peers have 12 classifiable observations each.

`intelligenceStore.ts` required exact equality of classifiable response ID sets. Consequently all seven peers had `comparableRecommendations: false`. `commercial.ts` filtered them out of the saved `competitorMetrics` entirely. `clientReports.ts` required equal answer counts, denominators and that flag to draw peer bars. `clientEvidence.ts` independently required those same quantitative conditions and positive recommendations before even considering saved website comparisons.

Extraction and website research had therefore succeeded, but aggregation/snapshot filtering and the qualitative rendering gate discarded useful results. Five additional uncertain classifications in the exploratory competitor intelligence did not explain the seven verified peers' exclusion. Provider absence cannot enter the completed response-ID intersection and is never counted as a negative recommendation.

The research contains 39 observed name strings resolving to 30 candidate identities, seven verified eligible measured peers, eight candidates with saved official-site evidence and three relevant competitors with six supported comparative findings. Unknown identities and unverified market matches remain excluded. An extracted street address was also rejected as a non-business identity.

## Corrected measurement and website evidence

New snapshots retain response IDs and preserve full-sample competitor totals. The original exact-set flag still means the **full** classifiable samples match, protecting other consumers of those totals. A separate comparison sample intersects actual eligible, classifiable response IDs across the target and all participating peers; totals are recomputed on that intersection. Equal denominators alone cannot establish this sample.

The client chart validates its saved IDs against the assessment samples, displays at most three peers, recalculates the target on the shared sample, explains differing measurement scopes and marks small samples preliminary. No common intersection produces an explicit unavailability statement. Pairwise shared IDs remain available internally, without mixing pairwise rates into a ranked chart. Period-filtered monthly snapshots discard stale comparison samples.

| Business | Before: displayed | After: common-sample recommendations |
| --- | --- | --- |
| Longhorn Production Services | 18% | 2/11 (18%) |
| HighBridge Events | unavailable | 6/11 (55%) |
| ATX Event Systems | unavailable | 5/11 (45%) |
| Big Fish Productions | unavailable | 3/11 (27%) |

Other eligible peers: The Panacea Collective 3/11, Meshed Up ATX 2/11, Forefront Networks 0/11 and 3rd + Lamar 0/11. The existing top-three chart display limit is retained. Meshed Up's full-sample 3/12 becomes 2/11; merely changing denominators would have produced an incorrect result.

Website benchmarks require a saved official identity match, relevant measured market membership or saved service/geographic evidence, and supporting passages on both sides of a meaningful difference. They no longer require a positive recommendation or quantitative eligibility. Legacy snapshots retain their existing conservative verification fallback; no historical evidence or approved report is silently rewritten.

Six supported comparisons are consolidated into three client insight topics: geographic coverage versus business address, practical rental booking details, and quote/scope approval requirements. Sources remain linked. These are website content benchmarks, never explanations of AI selection or claims of superior visibility. Unsupported technical, structured-data, credentials or project advantages are not invented.

## Diagnostics and validation

New internal snapshot diagnostics record observed/resolved counts, verified peers, classifiable counts, common IDs, pairwise shared IDs, excluded IDs/reasons, official-site evidence, supported differences, and per-business quantitative/qualitative/chart display exclusions. Detailed diagnostics are absent from the PDF.

Regression coverage includes complete and zero-result measurements, target and peer uncertainty, unequal ID sets with equal denominators, unavailable provider observations, no global intersection, stale saved chart IDs, legacy rendering, incomplete website evidence, qualitative-only eligibility, and the saved Longhorn observations. A compressed saved-observation fixture prevents regression without live services or paid requests.

The focused report/commercial/replay run passed 29 tests; the earlier classification/report run passed 31. TypeScript and the production Vite build passed. Sandbox-only Vite access and Chromium startup failures were rerun with appropriate environment access: the frontend proxy test and all eight multi-provider/network tests passed. Broader workflow checks are logged separately under `tmp/competitor-remaining-tests.log`.

Final runs passed 17 classification/comparison tests and 13 qualitative/comparison tests, including generation-time service/geographic eligibility without quantitative peers. The 10/25/50-business workflow and four optimization checks also passed. The unrestricted broad runner was stopped after those reported results and did not produce a full-suite completion summary; the full suite must not be represented as passing. The initial restricted broad run was also interrupted after its environment-related failures. No task-specific regression remains failing in the completed focused runs.

Replay: `node --import tsx scripts/replay-competitor-comparison.mts`. This creates a fresh isolated database backup, JSON/HTML results and the draft PDF. Only the explicit `--save-draft` option inserts a new draft into the live reports table; it never updates assessment 22 or its source evidence. The Windows sandbox may require a Node user-info compatibility preload (the development environment returns an OS user-info error) and broader filesystem permission for Vite or the installed PDF renderer.

Artifacts: `output/competitor-replay/results.json`, `output/competitor-replay/assessment-22-draft.json`, and `output/pdf/longhorn-competitor-comparison-draft.pdf`. Original report hash and new draft ID are recorded in the results. All three PDF pages were visually checked, with 12 working source links and no internal diagnostics.
