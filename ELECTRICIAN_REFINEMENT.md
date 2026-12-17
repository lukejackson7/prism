# Residential electrician research refinement

Validated December 17, 2026 against saved operation `68ee7bd7-15a9-417f-ac48-6470f8a93e2d`. No new paid requests were made.

## Eligibility and stale analyses

The initial saved operation had nine verified/measured businesses, ten successful shared searches and seven qualified pitchable prospects. Local reinterpretation now produces **14 verified/measured businesses, ten successful searches and eight pitchable prospects**, retaining all seven original qualified prospects. Texas Electric and Light, Malco Electric, Energize Electric, Magnify Electric and Eskew Electric recover from saved first-party evidence. All fourteen have ten observations and six classifiable provider-selection observations; informational answers remain outside recommendation denominators.

The verification version is now 11. “Electric,” “electrical” and “electrician” use a shared lexical concept rather than treating the requested occupation and its service terminology as unrelated. There is no electrician eligibility bypass or business-name exception. Existing role exclusions, geographic coverage, confidence, material-conflict and customer-scope gates remain active.

For unfamiliar specialty labels, an exact service heading can use the trade and customer scope stated on its own saved page. Residential scope requires affirmative residential/homeowner evidence. Commercial-only labels do not become residential offerings merely because a footer mentions residential availability. Energize’s residential service headings now supply the relationship; its commercial construction claim does not qualify the residential scope. Malco explicitly describes electrical work for homes. Magnify documents residential electrical work. Texas Electric and Light has supported home electrical inspection evidence.

Two stale-source paths were corrected: an operation-owned successful analysis response takes precedence over an older audit `analysisSource`, and a matching cached analysis uses its matching saved provider response rather than retaining a previous audit source with `??=`. Original paid responses are not rewritten. The new integration test corrupts the attached source, recovers the owned successful response and proves no provider calls or financial changes occur.

## Generated-question validation and repair

The exact old validator was replayed offline from Git revision recorded in [the historical validation export](server/src/fixtures/electrician-question-validation.json). Indices in diagnostics are zero-based.

| Response | Actual original rejection causes |
| --- | --- |
| 312 | Ordinary purchasing language was treated as hidden specialty vocabulary: “ordinary,” “electrical,” “work,” “handling,” “range,” “jobs,” “serve” and “part.” |
| 319 | The same whitelist rejected “project,” “like mine,” “provide” and “written estimates.” Questions 3 and 6 declared selection but did not explicitly invite a recommendation under the classifier. |
| 323 | Eleven questions instead of ten; seven selection questions instead of six; ordinary purchasing words rejected; question 3 declared selection while asking only which providers serve a neighborhood. |

The validator now accepts ordinary purchasing vocabulary and equivalent occupation/service terminology. It still detects hidden technical requirements under general labels, duplicates, unrelated service roles, invalid field bounds, missing location/rationale, purpose mismatches, punctuation and simple grammatical defects. Provider discovery alone remains distinct from explicit provider selection.

New campaigns repair individual invalid questions locally. A valid specialty label is retained in a grammatical provider-selection or informational template; invalid or unrelated labels use a general purchasing question. Branded questions are identified individually. Missing slots are filled locally and excess questions are omitted within the six-selection/four-informational balance. Valid questions are retained. Campaign preparation continues to reserve at least three general purchasing selection questions alongside relevant specialties. An unusable set still has a disclosed fallback.

Fallback templates now put the requested industry in a neutral “For … in …” context, avoiding constructions such as “electricians companies,” “an electricians quote” and “the cost of electricians.”

New operation `questionPreparation.validation` records per-response failures, original indices, retained questions and repairs. Full research exports include `generatedQuestionValidation` for saved discoveries even when historical fallback metadata was generic. Response 312 now validates without repairs. Response 319 retains useful specialty questions and repairs purpose mismatches. Response 323 reports the count/balance failures and trims the extra selection question.

These are diagnostic preparation results for historical exports. No saved prompt version, campaign question, successful response or previous measurement is replaced, and no replay claims repaired questions were historically asked.

## Commercial priorities

Material identity/contact/credential conflicts, inquiry or discovery blockers, useful service/coverage information, customer purchasing details and evidenced competitor disadvantages precede cosmetic maintenance. Cosmetic metadata/footer corrections cannot jump ahead merely because their proposed work mentions consolidation or navigation. Warranty, safety, insurance and license information can be material customer-trust issues when supported by evidence. Cosmetic work remains available with its limited commercial relevance disclosed.

Existing evidence requirements, uncertainty, owner confirmation and the initial-project / bounded-monitoring / ongoing-optimization stages remain in place. No causal ranking improvement is claimed.

## Offline replay and historical preservation

Run:

```
node --import tsx scripts/replay-electrician-refinement.mts
```

The script opens `data/aeo.db` read-only, copies it into ignored `tmp/electrician-refinement-*`, and runs recovery/export on the copy. Provider, discovery and crawl transports are blocked. `--fixture` deliberately regenerates the electrician fixture and manifest.

Validated replay artifacts: `tmp/electrician-refinement-1797523222431/validation.json`, `pitchability-validation.json` and the four `*-full.json` exports. The final classifier replay uses `tmp/electrician-refinement-1797523866654/`. Roofing validation: `tmp/roofing-recovery-1797523689202/validation.json`; pool validation: `tmp/pool-autonomous-1797523865885/validation.json`.

| Saved operation | Verified / measured | Successful searches | Completion |
| --- | --- | --- | --- |
| Residential electricians | 14 / 14, initially 9 / 9 | 10 / 10 | succeeded |
| HVAC | 10 / 10 | 10 / 10 | succeeded |
| Residential plumbing | 14 / 14, previously 13 / 13 | 9 / 10 | reduced coverage retained |
| Garage doors | 10 / 10 | 10 / 10 | succeeded |
| Roofing | 10 / 10 | 10 / 10 | succeeded |
| Pool maintenance | 9 / 9 | 10 / 10 | geographic shortfall retained |

The general same-page heading rule additionally recovers Austin’s Greatest Plumbing: its saved home page explicitly offers gas-line installation and repair for homes or businesses under its plumbing service headings. Biggs retains unresolved residential scope. The plumbing timeout is not repeated or counted as a negative observation.

The replay made **zero external calls**. It asserted unchanged original operation settings during replay, provider responses, prompt versions, campaign prompts, reports, usage ledger, request-budget ownership, authorization and historical build rows. Four new local execution-build records were added only to the isolated copy. Every previously verified provider remains qualified. The initial nine-electrician checkpoint confirms all seven originally qualified pitchable businesses remain pitchable; Eskew adds the eighth. All six previously pitchable garage-door businesses remain pitchable.

Electrician authorization remains $0.50, committed $0.375749 and remaining $0.124251. Provider-reported charges remain unavailable; a zero reported total does not establish that historical research was free. No reservations were released or authorization increased.

The immutable electrician export fixture is `server/src/fixtures/electrician-full-research.json.gz`: 47,225,595 decompressed bytes, SHA-256 `c9fb120aebe70463643600f8fc5efe449919aa4f3349da174380d52ef5a9703c`. Its manifest is checked by regression. Existing HVAC, plumbing, roofing and garage-door fixture archives were retained. The saved pool operation was additionally replayed offline.

The additional pool replay exposed an older compatibility regression: an explicit current ?shortlist, not an endorsement? was incorrectly treated as a neutral list. The general classifier now retains shortlist inclusion while still suppressing direct endorsement and keeping historical, rejected and informational lists neutral. The replay caller also supplies the original question to the question-aware classifier. Neither change depends on the pool industry or a named provider. A dedicated regression covers the disclaimer and negative cases.

## Verification

- Complete offline regression suite: **130 passed, zero failed/skipped**, including every previous industry fixture and the new electrician fixture. Final rerun results are recorded in `tmp/electrician-validation/suite-final.log`.
- TypeScript `tsc --noEmit`: passed. Production Vite build: passed.
- Four-operation offline replay plus saved roofing and pool replays, observation denominators and historical preservation assertions: passed.
- New regressions cover the four named businesses, arbitrary-industry same-page headings, commercial-only and third-party rejection, exact historical question failures, individually repaired questions, branded questions, grammatical defects, purchasing balance, retained specialties, worker/export integration, stale audit sources and commercial ordering.
- `git diff --check`: passed. Pre-existing `.env.example` and `server/src/oneClick.test.ts` changes were preserved.

Node’s sandbox user-info lookup and esbuild’s parent-directory resolution required reviewed elevated execution for the offline tests/replay and production build. These execution restrictions did not trigger paid work.
