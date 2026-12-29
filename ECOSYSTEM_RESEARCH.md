# Independent ecosystem research to implementation

This supersedes the acquisition-only status at `c20b71b`. The workflow is operational through the existing API, durable research queue, provider adapters, robots-aware source crawler, spending ledger, optimization reader, reports and implementation prompt generator. Live testing remains explicitly authorized and has **not** been run in this change.

## What runs

`POST /api/research/:id/ecosystem-estimate` takes `businessIds`, a configured `provider` (default `openai`) and optional `replaceRunIds`. It quotes the exact business-specific prompts against the current provider configuration and remaining operation budget. It performs no web searches. The response retains prompts, research types, rates, output allowance, per-request reservations, cached/blocked run IDs, total estimate and approval token. This is an estimate using configured confirmed rates, not a provider billing guarantee.

The independent search families are branded business discovery, unbranded service/geography purchasing searches, public profiles, relevant trade directories, credential/issuer research and independent mentions. Specific published credentials add issuer-oriented questions. Each question is actually dispatched using the selected existing web-search provider after approval. These runs are not reused customer-question measurements, generated proposed questions or inspections confined to previously cited URLs. Provider-mediated web search does not establish conventional organic rankings, Maps positions, search volume or market share. No new search-engine/local-ranking API is represented as available.

`POST /api/research/:id/ecosystem-authorize` takes the same selection, `approved:true` and the fresh quote token. It requires enough of the existing operation budget for the entire quoted pass and retains protected measurement reservations. It freezes the prior derived plans and original website hashes, then queues only the selected independent research pass. It does not restart website analysis, discovery of additional businesses or visibility measurement. Changing the budget uses the existing operation authorization workflow; viewing a plan or a quote does not authorize spending.

OpenAI requests have at most three native search-tool calls; Claude has one. Other configured adapters do not expose a hard native call limit here. The reservation conservatively assumes three calls for each question, with the provider's configured output allowance capped at 4,096 tokens. The quote explicitly exposes the native limit or its absence. Every paid request reserves atomically through `reserveResearchRequest` in the owning operation. Actual reported charges, estimates and retained reservations remain separate. Charges can exceed estimates; subsequent admission still observes the persisted budget. Unrelated historic spending never consumes this authorization.

Successful outputs are reused for seven days. Pending, failed, interrupted or expired requests are not silently reissued. Review their original output and retained reservations, include the specific old run IDs in `replaceRunIds`, request a new quote and explicitly approve it. Replacement chains retain every earlier run and charge. A fresh successful result cannot be replaced. Crashes retain paid IDs through the existing ownership ledger; completed requests are reused on recovery. Partial coverage and costs remain reportable when a later request fails. No automatic provider substitution occurs.

## Acquisition and factual integrity

Candidates from independent searches, prior citations and relevant official outbound links are pooled before selection. Selection scores original-record value and explicit business/service/geographic relevance, reserves source-role diversity, limits repeated hosts, and selects at most eight original pages per business. Credential records, profiles, purchasing sources and independent mentions compete by expected informational value rather than discovery position. Discovered but unselected candidates remain in the plan's source pool; eight is an inspection bound, not a claim of exhaustive coverage.

Source requests use the existing bounded, robots-aware, SSRF-protected queue with one source content page each. Saved original audit findings are retained. Sidecars record URL, canonical source key, discovery question and provider run ID, observation time, inspected exact passages, identity association and availability. Name plus official link, matching published contact or an exact original published TACL license identifier establishes association only. The last option admits issuer records without inferring license validity. Search snippets, generated summaries, citations, unavailable pages and name-only matches do not verify a business claim or establish an absent listing. Editorial independence remains unverified until a human checks provenance and syndication.

`ecosystemClaims.ts` extracts claim-level identity, phone/address, services, credentials, geographic coverage and purchasing statements from explicit source labels, conservative declarative statements, typed business structured data and grounded official analysis. Each claim has an original URL, exact excerpt, field, category, value, origin and stable identifier. Extraction is deliberately conservative: other prose and ambiguous facts can remain unparsed. The original passages remain available for review; an empty extracted claim set is an extraction/coverage limitation, not proof that no capability exists.

Same-field comparisons retain both original values and distinguish corroborating passages, potential discrepancies and externally documented capabilities needing verification. Different numbers, differently scoped lists or credential IDs do not establish which fact is current, whether contact roles are the same, whether a credential belongs to this entity, or whether the issuer record is applicable. No discrepancy is marked verified by extraction alone.

## Review and commercial admission

`GET /api/research/:id/ecosystem-results` returns operation-specific evidence and hashes, actual dispatch coverage and statuses, source/claim coverage, original/frozen website proposals, current implementation strategies and the operation-owned cost ledger. The comparison explicitly reports outcomes as unmeasured. Per-operation sidecars prevent another operation's coverage or charges from being attributed to this one; the current URL-keyed sidecar remains the shared optimization-reader input.

`POST /api/research/:id/ecosystem-review/:businessId` records a concrete independent review. Its body requires:

- `comparisonId`, `sourceHash`, `evidenceHash`, `beforeClaimId`, `afterClaimId` from the inspected evidence;
- distinct named `proposer` and `reviewer`;
- `sameEntityAndRole:true`, `currentFactsVerified:true`, `ownerApproved:true`;
- a specific `customerBenefit`, `permissionReference`, `validationPlan` and `estimatedHours` greater than zero and no more than eight;
- `accessMode` equal to `authorized account edit` or `publisher correction request`; account edits additionally require `separateScopeApproved:true`.

A substantive new use of externally documented capability or purchasing evidence can be reviewed with `interventionKind:"evidence placement"`, `targetUrl`, an exact `beforeExcerpt` from the current official purchasing page, the external `afterClaimId` and `accessMode:"website CMS edit"`. This mode does not require an existing website defect or a contradictory official claim. It requires current factual verification, owner approval, specific buyer benefit, feasible effort and a genuinely useful decision-point change. Equivalent body/navigation/schema information cancels it. Credential work also requires `issuerRecordVerified:true` and `credentialHolderConfirmed:true`; identity association alone never verifies a credential. Existing-page reuse retains initial-package content boundaries.

Both before/after values must be present in the exact original inspected passages and materially different. Reviews bind to the original source hash and full source-set hash, expire with evidence, are retained in an append-only settings history, and are withheld if the original evidence changes. Named independent review is an operator attestation in this local application, not authenticated proof of reviewer identity. The reviewer must actually inspect entity/role, current facts, credential issuer/holder/status where applicable, owner permissions and feasibility. Merely filling the fields is not factual investigation.

A reviewed, feasible account correction can enter commercial qualification and the coordinated eight-hour workload only with the explicit separate correction agreement. Its own effort is added to shared inspection/validation time; it cannot inherit a cheap website-edit estimate. Publisher requests remain substantive evidence-supported opportunities but are deferred for separate publisher process/scope and cannot automatically qualify an executable initial project. New content, broad outreach, new accounts, recurring authority development and experimental measurement keep the existing package/module boundaries. No client property is changed by research or review.

Generated plans, client evidence cards, proposals and implementation prompts retain exact affected records, current versus approved information, buyer benefit, owner requirements and independent completion checks. Snapshot/report generation validates sidecars against original audit hashes even when current verification is projected onto the assessment. Current snapshots invalidate on review or evidence expiry. Historic reports and measurements are not rewritten. Validation of factual publication is separate from any visibility-outcome claim.

## Redundancy controls

Conservative semantic equivalence checks cover saved body content, navigation/linked evidence, headings, structured data and inspected identity-matched external passages. They include common phrasing equivalences and preserve negation, quantities and customer/geographic scope. Proposed material that is already equivalently accessible at the target or linked supporting record is rejected as unnecessary placement work. Proactive capability reuse and serialized report/prompt validation apply the same check. An equivalent external fact alone does not prove equivalent access at a website purchasing decision point. Unknown paraphrases remain inspection work; this is not an embedding model or an assertion of exhaustive semantic understanding.

## Four-business authorized live test

The prepared cohort is pinned to operation `4563aa9e-8e68-420c-b0ae-4525d36baac1`:

| Business | Prospect | Original audit |
| --- | ---: | ---: |
| Stan's Heating, Air, Plumbing & Electrical | 158 | 264 |
| Air Comfort Systems | 364 | 657 |
| Air Runs Air Conditioning, Heating and Plumbing | 162 | 269 |
| Capitol Cooling LLC | 366 | 734 |

`node --import tsx scripts/live-ecosystem.mts prepare` reads that cohort with a read-only SQLite connection and writes `output/ecosystem/hvac-live-workflow.json`. The artifact contains original audit hashes, the saved website-centric proposals, independent research questions, exact selected business IDs and the estimate request. It performs no paid research. `PRISM_API_URL` selects the running API (default `http://127.0.0.1:3001/api`).

1. Run `node --import tsx scripts/live-ecosystem.mts quote` against the running application. Review `output/ecosystem/hvac-live-quote.json`, exact prompts, provider/model, configured rates, native limits, total reservation and remaining budget.
2. Only after explicit live spending authorization, run `node --import tsx scripts/live-ecosystem.mts authorize --approved <reviewed-quote-token>`. A stale token or insufficient operation budget is rejected. The script never approves from an estimate alone.
3. Run `node --import tsx scripts/live-ecosystem.mts results` after the queued pass settles. `output/ecosystem/hvac-live-results.json` compares frozen website proposals with the newly inspected records, verified reviews, meaningful implementation scope and actual ledger costs. Failed and unvisited sources remain explicit unknowns.
4. Independently adjudicate specific proposed corrections through the review endpoint, with actual owner/account permissions and separate scope agreement where necessary; then refresh results and generate current reports/prompts.
5. Any implementation and later outcome measurement need their own actual permissions and matched question/provider/model/configuration panel. Preserve the historical website-centric measurement baseline. Report completion, visibility outcomes and commercial outcomes separately.

At preparation time, **additional live research requests: 0; additional provider cost: USD 0; new live verified findings: none**. The four-business comparison is ready to receive actual evidence after authorization. No offline replay or synthetic fixture establishes that broader research improves implementation value, recommendations, revenue or any other commercial outcome. The old `scripts/replay-ecosystem.mts` remains an explicitly offline historical diagnostic and is not the live workflow.

## Validation

The new isolated regressions exercise exact-quote authorization, operation budgets, all dispatched research families, retained charges/reservations, successful cache reuse, explicit replacements, relevance ordering, unavailable/identity-unresolved sources, claim-level comparison, independent approval gates, semantic redundancy, publisher deferral, commercial qualification, API/queue isolation and report/prompt projection. They use synthetic provider responses only to test code behavior. They are not live research or outcome evidence.

Validation results: the complete isolated suite passed **255/255**. The final targeted run, including the additional issuer-association case, replacement authorization, publisher package deferral, API/queue integration and persistent-plan checks, passed **23/23**. TypeScript, the production Vite build and `git diff --check` passed. Logs are under ignored `tmp/ecosystem-workflow-stable-suite.log`, `tmp/ecosystem-workflow-final.log` and `tmp/ecosystem-workflow-build-final.log`. No paid requests were made.
