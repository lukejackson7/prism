# Evidence corrections — implementation and offline validation

Latest follow-up: [RELIABILITY.md](docs/visibility-interventions/RELIABILITY.md) supersedes wording-dependent admission and divergent historical qualification. [PROPOSAL.md](docs/visibility-interventions/PROPOSAL.md) provides the expanded 25-business screen and bounded pilot proposals.

Follow-up from `b41e475`: the remaining historical admission leaks, trademark/short-name classification and canonical citation counts are addressed in [the acceptance record](docs/evidence-integrity/ACCEPTANCE.md). It includes the portable source fixture, independently reconstructed 120-observation regression, five-business before/after projections and remaining limitations. The proposed attachment was unavailable. The partial-status account below is retained as implementation history; the follow-up controls current decisions. None of the five businesses establishes a compelling $750 engagement on the available evidence alone.

December 23, 2026. This is a partial implementation of AI_VISIBILITY_STRATEGY_AUDIT.md, not acceptance of the complete roadmap.

Implemented: bounded structured-data traversal (4,000 visited nodes, 24,000 sanitized text characters per page, depth 24), explicit projection omissions, retained nested offers and larger service-area arrays, conservative absence review gates, inline answer reference projection with separate stored/inline provenance, trademark normalization, additional heading/combined-entity rejection, commercial-category crawl diversity, and empty executable-scope qualification correction. No prices, package entitlements, research authorization, provider call allowances or publishing approvals were changed.

`replay.json` inventories the latest saved audits for all five requested businesses and links for responses 681–692. SQLite was opened readonly; provider modules/application initialization were not imported. Original records are untouched. Counts are repeated schema occurrences across pages, not distinct services or markets. Zero structured-data counts do not establish absence of services or purchasing information.

Confirmed false positives to reject:

- ATX Clima 671: the claimed 20-versus-23 city defect and empty offer catalog arise from projection loss. Do not sell corrections to those purported defects. Ten populated offers and 23 areas must survive the focused projection regression.
- Strategic Air 650: populated service offers cannot be sold as empty schema. Identical license numbers with different prefixes and trademark punctuation do not establish material identity conflicts. Coverage-page sampling remains incomplete.
- Blue Premier: existing independent fixture tests reject automation, DIY, satisfaction and weekly-route policy comparisons that lack equivalent commitments. Cosmetic wording does not create paid scope.
- Resilience: lack of recommendation does not establish missing authority. The audit documents existing Forbes representation; do not propose a duplicate placement without reviewing that record.
- Alamo: existing Forbes and official-site references are evidence of references, not proof of independent support or causal advantage.

Remaining candidates requiring original-passage and owner review: Alamo's differing telephone numbers; Resilience's service-request scope and navigation; Blue Premier's credential identification. None is newly approved paid scope by this inventory. ATX and Strategic's remaining saved differences also require review after discarding the projection artifacts. Decisions are research further until material customer impact, counterevidence, feasible work and independent acceptance are established.

Response 681 contains six inline official links and zero stored citation rows. Response 691 contains ten inline URL occurrences and six stored citation rows; occurrences must be canonicalized before unique-reference measurement. Links remain distinct from recommendations. Inline extraction retains a local answer passage but does not verify the source's claim or ownership.

Validation: TypeScript compilation passed. A compiled-JavaScript regression run passed 24 existing tests covering recommendation semantics, Blue Premier, commercial qualification, retrieval and immutable replay. The normal tsx test launcher failed before tests with uv_os_get_passwd ENOMEM; temporary compiled assets/fixtures were copied locally for the alternative run. Focused integrity tests additionally cover 23 areas, ten nested offers, budget metadata and inline passage retention.

Material limitations / unfinished requirements:

- Full independent semantic golden labels and before/after business-level measurements for every response 681–692 have not been completed. The replay exports link occurrences, not validated recommendation precision/recall.
- The commercial gate conservatively defers structured absence claims rather than automatically proving each proposed deficiency against every original saved schema node. This can withhold valid work. Historical records are immutable, but all historical report/prompt admission paths need further original-evidence review.
- Text/headings/link truncation outside the new structured-data projection still needs comprehensive explicit provenance. Crawl-level JSON-LD extraction limits remain. Budgeted projection can omit repeated schema occurrences; its output is never evidence of complete website coverage.
- Crawl category scoring is heuristic; an offline link-selection comparison and recorded category omissions are still needed. No unsampled page content was fetched or inferred.
- Purchasing-question diversity and separately reported specialty panels are not redesigned in this patch; existing baselines remain intact.
- External source review has claim mappings, unknown eligibility and planning-only scope, but the complete five-state reviewed workflow, eligibility evidence, existing-representation investigation and report/implementation integration remain unfinished. No account creation or placement is authorized.
- Combined-entity rejection and alias normalization need a broader independently labeled regression corpus; slash-separated legitimate brands may require manual resolution.
- No AI recommendation lift, lead, revenue, retention or causal effectiveness claim is supported by these changes.

Reproduction: compile with `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit false --outDir tmp/evidence-build`, then `node scripts/replay-evidence-integrity.mjs`. The replay uses only readonly local SQLite. Generated build files are temporary.

Pre-push verification: production build passed outside the filesystem sandbox; the normal isolated test runner passed all 27 selected regression tests outside the sandbox. No provider calls were made.
