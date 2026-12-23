# Reliability correction acceptance

## Phase 2: remaining audit-645 wording dependency

The earlier maintenance correction still allowed audit 645's high-confidence `clarity` task to qualify because the finding described generic titles/descriptions without using the word “metadata.” Its actual work only replaces titles and descriptions. Renaming the finding had changed commercial admission. This follow-up corrects that remaining defect.

`cosmeticIntervention` now checks declared intervention type and actual work, including legacy title/description edits, proofreading and cosmetic corrections. It does not read the finding's wording. Purpose clauses such as “to clarify service scope” do not create a second substantive task. Mixed work that actually repairs a request path or changes substantive visible information is evaluated separately. The shared `maintenanceOnly` gate uses the same deliverable classification in fresh qualification, saved assessment revalidation, report priorities and prompt preparation. Fresh cosmetic priority/impact annotations also remain maintenance regardless of contact-related language in the finding.

An exception requires a structured customer-impact kind (`contact_accuracy`, `service_eligibility`, `request_completion` or `customer_access`), explicit verification, a nonempty consequence and source-linked supporting evidence matching the task's evidence. A bare generated `verified: true`, unsupported impact reference or recommendation/visibility impact kind cannot qualify metadata work. The prose can itself contain “metadata” or “SEO” without changing the decision. This is a structural evidence/review contract, not automatic semantic proof that an arbitrary claimed consequence is true; the reviewer still must verify it against original records. Verified impact does not override other commercial eligibility, confidence, evidence or executable-scope gates and never authorizes publication.

New regressions replay original audit 645 through four finding paraphrases and four category labels, fresh plans, historical qualification, report priorities and implementation prompts. They assert no paid title/description scope, no Ready-to-pitch decision, preserved diagnostic observations and unchanged compressed fixture bytes. Original whole-audit fresh qualification no longer qualifies on the clarity task; other medium-confidence research leads can remain provisional. Positive cases preserve real mixed request-path work and a synthetic source-supported material contact correction. Existing Blue Premier proofreading/list-formatting remains maintenance; One Way's substantive treatment sections remain supported.

The bounded legacy adapter is intentionally not a universal natural-language intervention classifier. Unknown or disputed work needs review; changing a claimed label or customer-impact boolean does not constitute independent evidence. No stored audit, report snapshot, provider response, historical measurement or spending record is rewritten.

Phase 2 research artifacts: [ranked strategy](PHASE2_STRATEGY.md), [architecture proposal](PHASE2_ARCHITECTURE.md), [124-label evidence panel](phase2-evidence.json). The architecture is not implemented. Validation commands and final results are recorded below after execution.

```powershell
node scripts/phase2-success-evidence.mjs
node scripts/test.mjs
node scripts/test.mjs server/src/cosmeticQualification.test.ts server/src/commercialQualification.test.ts server/src/bluePremierAccuracy.test.ts server/src/clientReports.test.ts server/src/historicalIntegrity.test.ts server/src/intelligenceAccuracy.test.ts server/src/actionableIntelligence.test.ts
npm.cmd run build
git diff --check
```

The initial full run exposed the actual saved Blue Premier proofreading regression; deliverable classification was corrected to preserve its maintenance treatment. The final full and focused results supersede that intermediate run. Sandbox startup prevented tsx's Windows user-info lookup, and Vite/esbuild could not read the parent directory; approved offline test/build execution outside that filesystem sandbox used the same isolated in-memory database runner. No provider transport was authorized. No deployment occurred.

The wider replay also exposes necessary historical expectation changes: Two Brothers (prospect 140) previously retained paid qualification through proofreading/list formatting after unsupported identity/location claims were withheld. Austin Garage Door Solutions (145) similarly retained proofreading/metadata work, with safety verification proposed rather than an established executable safety correction. That remaining cosmetic work now correctly requires further research; the other four previously qualified businesses retain substantive work. The original six historical decisions remain immutable. Everdoor's actual repair of incomplete fee/dispatch copy remains supported, distinct from mere proofreading. The synthetic capitalization prompt fixture now specifies actual capitalization work instead of carrying unrelated consultation instructions under a cosmetic finding.

Final affected-path acceptance: **60 passed, zero failed**, including all current original-fixture, commercial replay, report and prompt checks (`tmp/phase2-acceptance-tests.log`). The last targeted replay also passed **11/11** (`tmp/phase2-replay-guard.log`). TypeScript compilation and the production build passed (`tmp/phase2-final-build.log`); `git diff --check` passed. The 11-business/124-label evidence export reproduced byte-for-byte and its saved source-ledger SHA-256 was verified. These checks establish software/evidence-export behavior, not recommendation efficacy.

Full-suite coverage: the last full invocation exercised **223 tests: 222 passed and one stale historical-decision expectation failed** (`tmp/phase2-clean-tests.log`). That process loaded the commercial replay test before its final expectation-only update for prospect 145. The updated entire replay file and all other affected files subsequently passed in the 60-test acceptance run above, including both intentional cosmetic-only deferrals. No production code changed after the last full invocation started. The full invocation was not repeated after that test-only expectation update; do not describe its log as a clean 223/223 run.

---

December 23, 2026. Follow-up to the [earlier integrity acceptance](../evidence-integrity/ACCEPTANCE.md). Historical database rows and compressed source fixtures remain unchanged.

## Corrections

Fresh and historical commercial decisions now use `commercialQualification`: a verified business needs a high-confidence, noncomparative opportunity **in the actual executable one-day scope**. A deferred high-confidence task cannot qualify a separate medium-confidence task. Missing historical verification defers qualification. Removing an unsupported historical task does not automatically disqualify genuinely supported remaining work. Buyer value, factual approval and access remain prerequisites before selling or executing a project.

Evidence admission no longer decides geographic/schema discrepancy validity from words such as “empty,” “different,” or “only.” Such claims require explicit claim attributes and original saved fields. The bounded validator checks a source URL, original field path, kind (`count` or `value`), observed value, different expected value, factual approval marker and original supporting expected-fact passage. Unknown paths, matching actual/expected values, invented observed counts and unsupported expected facts are withheld. Functional URL parameters remain distinct. Relevant content excerpts are checked against original saved page text/title/description/schema when available. Technical diagnostics retain their separate structured checks rather than requiring generated HTTP observations to appear in visible copy.

Legacy geographic/schema claims without attributes and original evidence defer regardless of phrasing. Historical snapshots without original pages cannot assert that review has occurred. This intentionally withholds some potentially valid corrections; there is no new automated absence adjudicator or model-generation feature. A claim passing a field/passage check still does not establish causal visibility impact, site-wide completeness, buyer value or permission to publish. Expected-fact approval metadata does not authorize an external action.

Identical license numbers and explicitly labelled secondary inboxes are assessed from supporting passages, independently of the proposed problem wording. Other ambiguous identity relationships still need manual review. This is bounded evidence validation, not general semantic entailment for every historical natural-language assertion.

Maintenance admission is shared with report rendering: spelling, metadata, founding/experience-claim cleanup and similar cosmetic work cannot become a commercial engagement just because a historical priority labelled it important or its evidence mentions contact/service terms. Supported maintenance observations remain available and appear as minor maintenance rather than executable paid priorities. Independently demonstrated customer impact requires evidence and review; cosmetic work cannot be padded into a $750 proposal.

Response 683's `foxservice.com` display label is a domain reference, not a prose business identity. It no longer creates a Fox mention or recommendation. Response 692's bold “Strong reviews, but experience is not documented in these sources” heading establishes a separate section outside the documented-experience shortlist. Precision remains a neutral prose mention; Stan's remains shortlisted. The earlier independent reconstruction's Precision label for 692 was wrong and is corrected explicitly. This changes one reference label, not the raw answer or stored historical measurement. The independent 120-observation matrix and new focused cases remain in the regression suite.

Implementation methodology version is 5.0.5. Prices, package definitions, research limits/approval controls, content boundaries and one-working-day target are unchanged. Regenerating prompts does not grant publishing authority. No Phases 2–3 production expansion is included.

## Regression expectation changes

- Blue Premier's saved proofreading/list-formatting observation stays available as maintenance; it cannot create executable initial scope or commercial qualification. Unsupported comparative policies remain rejected and legitimate written-quote evidence remains available as a benchmark.
- One Way's geographic lists do not prove incompatible coverage; different company/combined experience wording cannot create a paid project. Its supported treatment-list grouping remains, while evidence, measurement counts and authored notes remain preserved.
- Prompt fixtures without original schema nodes no longer authorize contextual “missing schema” work merely because a plausible rationale exists. Supported customer questions and content-development deferrals remain covered.
- The broader ten-business commercial replay retains its six qualified businesses. A rejected location claim may yield to an originally sourced Cedar Park/Pflugerville copy correction as well as the earlier locksmith-copy correction. Source fixtures and original measurements are not rewritten.

## Reproduce

```powershell
node scripts/index-visibility-interventions.mjs
node scripts/test.mjs
npm.cmd run build
git diff --check
```

The index generator reads saved JSON/compressed fixtures only. Tests use isolated in-memory databases and remove API credentials; paid-provider transport is mocked or forbidden. On this Windows environment, tsx needs OS-profile access outside the filesystem sandbox, as documented in the earlier acceptance. Build and test logs are temporary local verification artifacts, not source observations.

Validation completed: full isolated suite **220 passed, zero failed** (`tmp/phase1-final-tests.log`); focused final original-evidence/strength-preservation suite **10 passed, zero failed** (`tmp/phase1-final-guard-tests.log`); original-node plus optimization checks **14 passed, zero failed** (`tmp/phase1-original-guard-tests.log`). The final production build passed (`tmp/phase1-final-build.log`), and `git diff --check` passed. The index generator reproduced all 25 business records without network requests.

The [proposal](PROPOSAL.md) screens 25 businesses and provides two conditional intervention records. No implementation-ready $750 pilot, recommendation lift, lead effect, ROI or recurring subscription is established. No external action was performed.
