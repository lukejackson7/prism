# Evidence integrity acceptance — December 23, 2026

Later correction: [reliability acceptance](../visibility-interventions/RELIABILITY.md) explicitly corrects the Precision 692 golden label and Fox 683 reference interpretation, shares commercial qualification, and withholds cosmetic-only scope. The [expanded proposal](../visibility-interventions/PROPOSAL.md) controls the current pilot shortlist. Original source fixtures remain unchanged.

Continue point: `b41e475`. This is offline correction and planning work. Original SQLite audit, answer, report and prompt rows were not updated. No paid requests, account changes, publishing, deployments, submissions or outreach were performed. Read-only public source checks are separately identified below.

## Reproduce

The portable saved-evidence fixture is `server/src/fixtures/integrity-replay.json.gz`; its manifest records the uncompressed SHA-256 and original audit IDs. It includes original saved pages/JSON-LD, the three persisted report snapshots, twelve complete answers, native responses and original citation rows. Alamo and ATX have no persisted report in this fixture. A projection is not a replacement historical record.

```powershell
node node_modules/typescript/bin/tsc --noEmit false --outDir tmp/evidence-build
node scripts/build-integrity-baseline.mjs
node scripts/run-integrity-replay.mjs
node scripts/test.mjs server/src/historicalIntegrity.test.ts
```

The baseline builder restores changed modules from `b41e475` into a separate compiled tree. Both replays use in-memory application databases; the fixture exporter alone opens the source SQLite database, read-only. Prompt pairs for all five businesses are generated under `output/integrity-acceptance/prompts/`. The portable derived result is [replay.json](replay.json). To regenerate the fixture from the original local database, use `node scripts/export-integrity-fixture.mjs`; this is optional and is not a test prerequisite.

## Five-business decision replay

| Business / audit | Before | Corrected historical projection | Rejected claims | Remaining legitimate lead / executable deliverable now |
|---|---|---|---|---|
| ATX Clima / 671 | Direct historical admission probe: Ready to pitch. A fresh re-grounded baseline plan already defers; there is no persisted report | Research further | 23 versus 20 cities; empty offer catalog; deliberately labelled secondary inbox as identity conflict; extraction fragments as a visible defect | Original-node review and corrected no-scope implementation/testing prompts. Rendered pricing-module inspection remains a lead; no supported priced correction |
| Strategic Air / 650; report 26 | Ready to pitch | Research further | Empty offers; broad versus enumerated geography; identical TACLB120537E with different labels; trademark versus unmarked name | Inspect existing coverage and service-request pages if saved content becomes available. Existing price/emergency/warranty comparisons are discussion leads, deferred from initial scope |
| Blue Premier / 643; report 24 | Ready to pitch | Research further | Geographic list differences without incompatibility; smartphone/DIY/weekly-route/satisfaction policy false positives | Readable existing service copy remains useful. Identify credential issuer/class before making claims. No proved absent credential or approved replacement wording |
| Resilience / 645; report 25 | Ready to pitch | Research further | Different coverage lists treated as incompatible commitments; generic competitor policies as automatic capability work | Existing service grouping and request instructions; factual contact metadata draft in [DELIVERY_CANDIDATE.md](DELIVERY_CANDIDATE.md). New service pages remain outside initial content scope |
| Alamo / 79 | Research further in reconstructed plan; no persisted report | Research further | City/county detail variation as coverage conflict; no inference that an additional phone number is wrong | Phone-role/routing verification packet; preserve tracking lines until verified. Saved official request-service and insulation pages are counterevidence to a missing inquiry path |

The direct admission probe starts with the historical decision and saved analysis findings, reproducing the unsafe acceptance path; it is explicitly **not** a persisted report, historical sale or new source observation. The JSON keeps its result separate from the baseline optimizer and actual saved decisions. No claim is made that every business had the same saved commercial state.

ATX original JSON-LD contains 23 `areaServed` entries and at least ten named service objects. The older bounded representation kept twenty areas and erased nested offers. Those two defects are contradicted by original nodes, rather than merely low-confidence opportunities. Strategic's source excerpts do not explicitly exclude any named city, and its dedicated coverage page is linked but unsampled. Its empty-offer assertion is likewise an artifact. That leaves no established geographic correction to sell.

## Identity adjudication and the missing attachment

The user could not locate the proposed attached 120-observation review. Its labels and disagreements could not be inspected, and agreement with it is **not** claimed. A separate, independently reconstructed fixture tests twelve answers against ten named businesses: the five investigated businesses plus Stan's, Air Conditioning Specialists, Blue Air, Precision and Service Wizard. All 120 expectations are written explicitly in `historicalIntegrity.test.ts`, independent of the classifier output. Source answer text remains in the compressed fixture.

* **682:** Stan's and Alamo are separately named within a current candidate section. Adjudication: comparison-shortlist inclusion for each, without a direct recommendation or an independent quality endorsement. Their shared directory reference does not establish separate official domains. Precision is only named among other ranking appearances: neutral mention. BlueAir's spelling is resolved using the distinctive joined prefix, with the same-domain/rebranding evidence in 681 as countercheck; no new legal-entity equivalence is claimed.
* **688:** Stan's is a current contact candidate. Its shortened prose name and official `stansac.com` reference occur in the same multi-line entry. Adjudication: shortlist inclusion. Forbes references elsewhere in this answer do not support Alamo's entry, which points to its official site.
* **692:** Stan's Heating & Air is explicitly numbered second in the current shortlist. Adjudication: shortlist inclusion. Source quality and mixed ratings are caveats about evidence and suitability, not withdrawal of candidate status.

The earlier strategy audit called the strength of selection in 682 ambiguous. This follow-up resolves the narrower question: it is a current comparison candidate, not an unconditional endorsement. A combined heading is never stored as a new merged business. Entity extraction remains conservative where no individual identity can be established.

Mechanism: remove trademark characters **before** NFKC expands ™ to `TM`; normalize both matching and selection text; retain original excerpts. Distinctive multiword prefixes must not collide with known peers. Single-token shortening needs a matching official host within the same candidate block. Generic headings and bare domains cannot independently establish prose mention. Unknown aliases and unobserved peer collisions remain limitations; this is not universal entity resolution.

## Citation integrity

Response 685: **12 inline URL occurrences → six canonical pages**. Response 689: **ten → five**. Tracking parameters and fragments are removed from counting keys; functional parameters, such as service or area selectors, remain. Query order is normalized. Every original URL, local passage and provenance remains in its canonical page's `references` array; native claim mappings match canonical keys. Authored links, saved reference rows and native citations remain distinguishable. Neither a reference nor a native attachment verifies factual entailment or source independence.

## Admission paths and historical artifacts

`evidenceAdmission` is shared by the live recommendation gate, saved assessment projection, comparison/report helpers and retrieval website-evidence projection. `validatedAssessment` corrects executable opportunities, priorities, initial deliverables, workload, plan text, qualification explanation and supported counts. It also withholds rejected report findings from current work. Legacy plans can recover **matching saved finding passages**, never invented support. An empty admitted plan cannot fall back to the rejected finding and recreate paid scope.

Assessment creation and report loading use the projection. Comprehensive, executive and proposal rendering, direct client-render/helper calls, implementation generation and independent testing generation are covered. Sales drafts filter the same unsupported claims; no draft was sent. New template 5.0.4 changes interpretation, not package definitions or prices. Existing saved implementation/testing text remains immutable and is labelled historical in the API and UI; regenerate before executing it. Historical downloads preserve their original text for audit history.

## Commercial conclusion

**None of these five businesses currently qualifies for a confidently compelling $750 implementation on the available evidence alone.** Small, useful copy corrections and investigation leads exist. That does not establish enough material, approved customer value to sell a full engagement. Resilience is the strongest conditional candidate; its reviewable draft, exclusions, proposed one-day workload and independent completion criteria are supplied separately. It is not an approved proposal or completed implementation.

$750 one-time, $350 Foundation, $750 Growth, $2,000+ Leadership, package ceilings, content-development controls, spending authorization and one-working-day initial delivery remain unchanged. Paid measurement requires its existing separate authorization. No external publishing wait can be promised as a one-day completed deliverable. No recurring subscription is justified by this replay.

## Validation

Final production build: `npm.cmd run build` — passed. Full isolated repository suite: `node scripts/test.mjs` — **216 passed, zero failed**. This includes the six new historical integrity tests (120 explicit semantic observations), original-node checks, report/prompt boundaries, broader roofing identity checks, API/UI prompt history, authorization/package controls and preserved historical measurement fixtures. The exported fixture's uncompressed SHA-256 matches its manifest. `git diff --check` passed.

The existing optimization fixture had three failures reproduced against `b41e475`: its positive example expected an unreviewed absence to qualify, contrary to the already-present conservative gate. Its positive service case now tests grouping actual saved copy; the contextual missing-schema case explicitly expects deferral. Blue Premier's old positive geographic expectation is now rejected, and the older commercial replay permits the specifically evidenced garage-service copy correction to lead after a rejected claim. The broader six-business regression retains its original pitchable-business count. Historical source data and measurement expectations were not rewritten to achieve those passes.

The sandbox initially prevented tsx from reading the OS user profile and esbuild from resolving the parent directory. The same test/build commands completed outside that restriction with isolated test databases and no paid provider requests. Test output is local under `tmp/final-regressions.log` and `tmp/final-build.log`; those temporary files are not source evidence or committed artifacts.

## Remaining limits

This is a bounded adjudication, not exhaustive semantic validation of 291 historical answers. The missing independent review remains a comparison gap. Historic reports keep their original measurement samples; they are not silently replaced by the twelve newer answers. New identity projections and raw original classification flags are distinct. There are no customer inquiry logs, measured demand volumes, completed client implementations, realized labor records or causal recommendation/lead/revenue results. Rendered defects and current license/entity status remain unverified where only extracts exist. Source ownership, eligibility, identity chronology and public profile accuracy require source-specific review. No absence, new content, credential, directory placement or visibility promise is inferred from these unknowns.
