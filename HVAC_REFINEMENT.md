# HVAC research refinement

Validated December 17, 2026 using the latest saved HVAC operation `5b43d568-f917-430d-8b44-ff37376efbc8`, residential plumbing operation `f552fa91-c5b1-4163-aaf9-03e5f8af136c`, and garage-door operation `3deafdba-b05e-4fd3-9604-82082d6b59ea`.

## Evidence and recommendation corrections

Verification version 10 searches saved official service headings and explicit first-party offering passages before excluding a business whose extracted service claims are absent or unusable. Recovery records the literal label, source URL, passage and recovery reason. The original provider output remains separate. Identity, geographic coverage, customer scope, supplier exclusions and material-conflict gates still apply. Recruitment, blog, testimonial and review pages do not supply recovered service claims. Negated and third-party offerings are rejected.

Airsheen's original extracted services array was empty. Its saved official `/services` page explicitly names **Air Conditioning**, and its saved geographic evidence supports Austin coverage. This now qualifies Airsheen without another analysis, crawl, discovery request or operator intervention. The HVAC result reaches the requested ten verified and measured businesses. Four other candidates remain separately unresolved; meeting the requested target does not erase their limitations.

Recommendation uncertainty now attaches to provider selection rather than every conditional word near a company name. Price, availability and quote-detail caveats do not withdraw a clear recommendation. Customer-job clarification also remains separate from endorsement uncertainty. In the actual saved HVAC quote response **#282**, “If you mean a home HVAC repair or replacement” introduces an explicit provider shortlist. Both Air Conditioning Specialists and ABA Heating & Cooling now retain that shortlist inclusion despite the need to confirm quote details. Conditional endorsements, ambiguous selection and contradictory positive/negative recommendations still require review.

| HVAC business | Previous confident recommendations / selection denominator | Corrected |
| --- | --- | --- |
| Air Conditioning Specialists | 1 / 5, one uncertain | 2 / 6, none uncertain |
| ABA Heating & Cooling | 3 / 5, one uncertain | 4 / 6, none uncertain |
| Airsheen | Excluded from verified measurement | 0 / 6, ten completed observations |

All ten qualified HVAC businesses have six classifiable provider-selection responses. The four informational questions remain outside recommendation denominators. Mention and citation denominators remain the ten completed responses. A zero recommendation result is retained as a measured result.

## Dynamic purchasing questions

New Find operations generate ten industry-specific purchasing decisions within their existing authorized discovery request. Generation uses the researched services, equipment, failure scenarios and buying decisions; production code has no garage-door question bank or substitute HVAC/plumbing bank. Six questions must explicitly invite provider selection and four must be informational. Validation checks purpose independently, location, unique queries, field bounds, rationale and known unrelated service scope; the worker also applies its existing brand check.

The discovery output reservation includes room for these questions and still passes the operation's atomic budget admission. No separate paid question-generation request, new spending allowance or approval gate is introduced. Pre-generation discovery cache keys remain usable. Businesses precede questions in the provider contract, and fully closed business arrays survive interrupted question output.

The worker finalizes questions before the first measurement, creates new immutable prompt versions, and preserves question count and authorized coverage. It never replaces an already measured campaign. Saved campaigns, old cached discovery, invalid generated sets and the existing advanced analyze flow retain a conservative fallback; `questionPreparation` in the operation/export discloses the source. A historical replay does not pretend that new questions were asked. Original generation rationale remains in the saved discovery answer. The fallback no longer assumes ongoing service plans or injects hardcoded equipment scenarios.

## Commercial service stages

1. **Initial optimization project:** prioritize supported identity/contact conflicts, technical discovery or inquiry blockers, and service/coverage architecture before decision-detail edits. Each scope keeps evidence, exact implementation steps, access requirements and completion checks. Overlapping edits share a deliverable and identical implementation steps are deduplicated. Unsupported technical defects are not manufactured to make a larger proposal.
2. **Optional recurring monitoring pilot:** a qualified provider, usable selection baseline, and a specific implementation, visibility weakness or competitor-monitoring question can justify three monthly rounds. Historical visibility changes are not required. The proposal specifies outputs, separate research authorization, owner confirmation of buyer relevance/value, and a final renewal/reduce/stop decision. Useful comparable evidence is the deliverable; improved rankings are not a completion condition.
3. **Ongoing evidence-led optimization:** requires new grounded implementation work, owner-confirmed value/access and a renewal review. Dated matching outcome changes can justify investigation but do not establish a defect or causal effect. Initial factual corrections do not become perpetual monthly work. The legacy monthly strategy stays conditional where further work is unproven.

These stages appear in the business workspace, commercial reports and full exports. No ranking or recommendation improvement is guaranteed.

## Offline replay and financial preservation

Run `node --import tsx scripts/replay-hvac-refinement.mts` for all three saved workspace operations. It opens `data/aeo.db` read-only, backs it up under ignored `tmp/hvac-refinement-*`, and performs recovery/export only on that copy. External provider, crawl and discovery calls are blocked. It checks every qualified business's numerator and denominator directly against its classified observations.

| Operation | Verified / measured | Successful shared searches | Completion | Authorized / committed / remaining |
| --- | --- | --- | --- | --- |
| HVAC | 10 / 10, previously 9 / 9 | 10 / 10 | succeeded | $0.50 / $0.393436 / $0.106564 |
| Plumbing | 13 / 13, preserved | 9 / 10 | reduced coverage, preserved | $0.50 / $0.363489 / $0.136511 |
| Garage doors | 10 / 10, preserved | 10 / 10 | succeeded | $0.50 / $0.137112 / $0.362888 |

All six previously pitchable garage-door businesses remain pitchable. The plumbing timeout/interrupted request is not replaced, and its reservation is retained. Its recommendation denominators remain six successful selection questions; the missing search does not become a negative observation. Provider-reported charges remain unavailable: the displayed zero reported total is not evidence that historical research was free.

The final replay made **zero external calls**. Original operation settings, all provider responses, charges/reservations, ownership rows and historical build records were unchanged. The isolated copy adds three current local recovery execution-build records; it does not relabel old builds. No budget was increased, no reservation was released and no paid response was repeated.

Review artifacts: `tmp/hvac-refinement-1797516857078/validation.json`, `hvac-full.json`, `plumbing-full.json`, and `garage-door-full.json`. The original workspace database was not updated by this replay.

The new immutable HVAC fixture is `server/src/fixtures/hvac-full-research.json.gz`. Its decompressed 29,823,176 bytes have SHA-256 `173ce9807d5a6585f218d0b5ac93eb260cb03bcb21a646e0686b6e6ed09ce846`, checked by regression. Existing plumbing and garage-door fixture hashes and saved responses are preserved.

## Validation

- Complete offline suite: **117 passed, zero failed/skipped**, covering autonomous 10/25/50-business workflows, durable recovery, timeouts, retries, financial authorization, reporting, exports and all three fixture families. Log: `tmp/hvac/verified-suite.log`.
- Actual-answer and affected classification/commercial regressions: **26 passed, zero failed**. Log: `tmp/hvac/final-affected.log`.
- New regressions cover Airsheen, negation/third-party/supplier rejection, quote and availability caveats, customer-scope clarification in actual response #282, balanced generated questions, invalid sets, interrupted generation, a full generated-question worker run, old discovery-cache compatibility, paid-result reuse on resume, three-stage proposals and implementation priority.
- TypeScript: passed (`tmp/hvac/types-final.log`). Production Vite build: passed (`tmp/hvac/vite-final.log`).
- Three-operation isolated replay and preservation assertions: passed (`tmp/hvac/replay-verified.log`).
- `git diff --check`: passed. Pre-existing `.env.example` and `server/src/oneClick.test.ts` edits were preserved.

Tests use isolated databases and mocked providers; the export replay uses saved public evidence. No new live competitor evidence, historical trend or causal ranking result was invented.
