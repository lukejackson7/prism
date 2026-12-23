# Phase 2 research engine proposal

December 23, 2026. **Design only.** Companion to the [ranked strategy and experiment](PHASE2_STRATEGY.md). Production changes in this task are limited to cosmetic qualification and regression coverage. No new queue, provider integration, crawl expansion, external submission or paid experiment is implemented.

## Product outcome and minimal workflow

Keep one research operation and one business report: **purchasing questions → observed selections/sources → matched competitive differences → reviewed intervention → business-specific implementation prompt → matched remeasurement**. The operator sees up to three ranked opportunities, each with its buying question, evidence, counterevidence, exact action, effort/access, independent completion test and effect uncertainty. “No supported intervention” is a successful research result. Additional detail remains expandable; do not add an authority dashboard or make the owner navigate eleven audit categories.

Reuse discovery, saved page evidence, question versions, campaign measurements, current optimization plans, report snapshots, implementation prompts and the operation's accounting. Add a small versioned opportunity/evidence record to derived plans first. Keep external actions in a manual register linked to that same record. Avoid autonomous outreach, listing accounts or a separate project-management subsystem.

## 1. Buying questions and comparable panels

Extend `customerQuestions.ts`, `questionIntent.ts`, `measurementPlan.ts` and existing campaign preparation after offline validation. Preserve the frozen six-question core for trend continuity; introduce a separately reported, bounded specialty panel within the **same authorized attempt budget**. Do not silently turn six questions into fourteen calls per provider. Preview the allocation and reservation before research starts.

Each question carries intent family, service, equipment, customer/property type, geography, selection versus information purpose, demand evidence/proxy and immutable version. Produce candidate questions locally from grounded business capabilities and buyer-decision templates; use existing owner priorities or redacted aggregate inquiries when supplied. Generate with a model only if necessary and separately reserved. Do not infer demand volume from the existence of a service page or invent buyer frequencies.

Keep branded factual extraction, broad unbranded selection, narrower unbranded selection and informational advice separate. Deduplicate paraphrases by purchasing decision; “who should I hire?” and “who should I compare?” are often one intent. A specialty can be relevant to a single business without meeting a cohort-wide percentage rule. For each business/question, derive `eligible`, `ineligible` or `unknown` from exact service/customer/geographic evidence. Unknown is held for review; it is neither a scored loss nor an assumed capability. Broad HVAC eligibility does not prove chillers, multifamily or a specific manufacturer's servicing authorization.

Report numerator/denominator by provider, intent and eligibility. Preserve unweighted results; if the owner supplies weights, show their provenance and sensitivity. Failed attempts and uncertainty must stay visible. Historical query wording and versions remain untouched.

## 2. Successful answers and source analysis

Extend `retrievalEvidence.ts`, `answerClassification.ts`, `competitorIdentity.ts` and current comparison inputs. Record separate outcomes: direct recommendation, shortlist inclusion, neutral mention, negative recommendation, source-only reference, absent, ambiguous/unavailable. Never identify a winner solely by matching a host or a bold heading. Follow prose context around tables, combined entries and conditional sections. An entity may have several source references but only one selection outcome per answer.

Use a versioned entity record with exact name, verified domain, dated aliases/rebrand history and evidence. Preserve unresolved candidates instead of merging them. ATX Clima/ATX Heating & Air and the two ABC businesses are mandatory counterexamples; slash/ampersand use alone must not determine whether a name is a real combined brand.

For every source relationship retain the original URL, conservative canonical URL, occurrence/span, answer passage, native annotation versus authored inline link, exposed source/query metadata, business, attributed claim and mapping confidence. Keep meaningful URL parameters. A regulator link in general advice has no implied business edge. Fox 683 is source-only; Precision 692 is a neutral mention outside the experience shortlist. Preserve both cases through reports and prompts.

Classify source role: first-party; regulator/credential issuer; association/vendor directory; review platform; editorial publication; commercial/affiliate directory; competitor-owned comparison; unknown. Ownership and editorial independence are separate attributes. Corroboration requires the **same claim about the same entity**, with date/scope. Multiple republications of one description form one origin family where traceable. Unknown syndication stays unknown. Never turn a generic trade-association hiring page into a membership or endorsement.

Source frequency creates a research lead, not a paid task or a causal score. Repeated selection across distinct intents/providers qualifies a useful comparator; show actual IDs and provider breadth rather than an opaque winner score. Current API search allowance remains visible and fixed; consumer channels never pool with it.

## 3. Representative evidence before gaps

Improve selection inside existing `audit.ts` / evidence projection bounds before expanding crawl volume. Use already discovered links plus bounded sitemap/index candidates; reserve coverage of home, relevant service, location directory, request/contact, identity/credentials and relevant commercial proof/process. One page may cover multiple categories. Cap redundant brand/template pages at one or two unless the buying question specifically needs them. Retain current normal page budget/ceiling, request deadlines, robots behavior, SSRF protection and bounded concurrency.

Record selected and skipped URLs with category/reason, crawl result, rendered-versus-raw origin, extraction/projection limits and dates. Strategic audit 650 is an offline category-sampling fixture: linked area/request pages must be candidate selections, not invented retrieved content. Blue Premier's `/cart` and duplicate `/home` should not consume priority slots when genuinely distinct relevant pages are known. A skipped/failed/truncated source remains “not assessed.” Original unvisited page content must never be fabricated during replay.

Separate access observations: origin HTTP, robots policy, successful rendering, visible customer accessibility, index evidence, exposed provider retrieval and actual source use. None automatically entails the next. Authorized existing console/log exports are optional evidence; no new account is required. Keep schema/structured-fact validation and original source paths; projected omissions cannot prove website absence.

## 4. Matched differences and intervention admission

For one overlooked business and one intent, select a small number of repeatedly selected **eligible** peers. Prefer like service/property/geography; record known business age, location count, operating model, equipment capability and source breadth. Leave size/revenue unknown unless supplied. Include negative cases: selected firms with mixed reviews and omitted firms already represented in the same publisher. Do not infer a deficit merely because competitors describe something positively.

Evaluate each candidate difference on two axes:

| Evidence state | Business/action state |
|---|---|
| Observed from original passage; supported sampled difference; inferred hypothesis; contradicted; not assessed | Real capability available; owner confirmation needed; access missing; external eligibility unknown; feasible within scope; separate content/operational investment; no useful action |

Require an actual customer consequence or a supported technical defect before admitting paid implementation. Check counterevidence across sampled relevant pages, exact existing representation and source age. Distinguish a limited sample from an absence claim. A metadata-only intervention remains maintenance unless a reviewed, source-linked material customer impact establishes otherwise. Evidence confidence, feasibility, customer value and effect confidence are distinct; high confidence in a title's wording does not establish customer harm.

Use transparent ordinal prioritization: materiality to the buying decision, factual evidence strength, feasible owner-controlled action, testability and total effort. Keep recommendation-effect confidence “unestablished” until measured. External actions rank lower when eligibility, ownership, acceptance or fees are unknown. No automatic “high authority domain → create listing” rule and no calibrated ROI claim from heuristic weights.

Proposed derived record (illustrative contract; no migration implemented):

```text
Opportunity v1
  id, revision, businessEntityId, intentVersionIds, baselineResponseIds
  comparatorEntityIds, eligibilityEvidence[], knownConfounders[], unknowns[]
  observations[]: {sourceArtifact, originalPath/span, exactPassage, date, role}
  sourceRelations[]: {business, claim, URL, mappingKind, confidence, originFamily}
  differenceState, counterevidence[], customerImpact: {state, detail, evidenceRefs}
  interventionType: metadata_only | material_fact | request_path | access
                    | existing_page_information | new_content | external_record
  exactAction, affectedPages/records, approvedFacts[], ownerQuestions[], rollback
  factualConfidence, mechanismHypothesis, effectConfidence
  access[], activeHoursRange, estimateBasis, externalFees/unknownFees, scopeSnapshot
  state, blockedReason, independentAcceptance[], measurementPlanRef
```

Generated fields never create their own factual approval. Approval, evidence review and verified completion record reviewer/time/artifact references. Existing natural-language legacy work uses a bounded conservative adapter and stays reviewable; unknown intervention types must not gain scope through a confident finding label. Keep original snapshots immutable and invalidate derived qualification when facts, scope or evidence review change.

## 5. External opportunities with a small manual lifecycle

Reuse `externalSourceReviews` and existing client activity/plan artifacts. Store source owner/role, same-business representation status (`present`, `not found in reviewed scope`, `unknown`), exact current fields, eligibility evidence, factual error/opportunity, proposed diff, access/rights, fees, editorial dependencies and dates. “Not found” is bounded to what was reviewed; it is not proof of global absence.

Five review outcomes: `unreviewed`, `needs_evidence`, `eligible_actionable`, `already_represented_no_change`, `ineligible_or_rejected`. Keep action progress separate: draft, approved for that exact action, submitted, publisher pending, live verified, blocked/rejected, outcome measured. A submitted correction is not live completion. Owner approval does not substitute for publisher acceptance or license verification. Review can close an opportunity with no action.

Useful leads include a materially wrong existing issuer/dealer/association record, an actual industry publication's relevant editorial need, or useful original business evidence. Review legitimacy, independence, existing representation and service/geographic fit first. No paid membership, publisher contact, submission, review request or account creation is automatic. This task authorizes none of those actions.

## 6. Business-specific implementation prompts

Extend current `implementationPrompt.ts` / playbook projections, preserving package/version snapshots, independent tester and scope ceilings. Select one minimal coherent batch; count shared inspection/QA once. A prompt must carry the actual passage justifying the work and stable full-evidence pointers so compression cannot remove the basis for action.

Example conditional Blue Premier prompt packet:

```text
Intent: unbranded Austin pump/filter/heater repair selection.
Baseline: saved 647 OpenAI and 650 Claude select Hill Country; Blue Premier absent.
Status: experiment candidate; blocked until current utility, facts and access review.
Original facts: audit 643 /services equipment list; home $150 service call,
  fee waived on estimate approval; contact repair/request route.
Counterevidence: detailed repair information already exists; no proven index failure;
  comparator has much longer reported history. CPO is not assumed repair licensure.
Approved work, if qualified: labelled existing repair section and internal request
  route using current owner-confirmed facts. Preserve weekly scope and true limits.
No execution if: already clear, current policy uncertain, unsafe routing, new page
  or substantive new content required outside purchased scope.
Acceptance: second checker finds supported equipment, fee conditions and repair
  request route, compares approved diff, verifies staging sink and rollback artifacts.
Outcome: frozen prospective unbranded selection panel; factual accuracy separately.
Publication and paid measurement: require their own later authorization.
```

Resilience's title/description edits instead appear as maintenance, never as a $750 implementation brief. Strategic's unsampled service-area route appears as a research sampling issue. Blue Premier's existing PHTA/CPO text is counterevidence to missing issuer claims. Conditional examples must not be rendered as approved tasks.

## 7. Matched remeasurement and useful renewal

Link actual independently verified completion/live dates and exact changed facts to the immutable question/provider/model/channel/search configuration. Preserve all attempts, failures, reservations, full responses, source mappings and semantic review revisions. New specialty questions start new baselines; they never rewrite historical selection rates. Publication time, evidence of index/retrieval exposure and observed answers remain separate timestamps.

Primary outcome is accurate eligible selection, with direct recommendations and shortlist inclusion separately visible. Show factual accuracy, first-party references, business-linked external support, neutral mentions and missingness alongside it. Retain provider/intent strata, repeated-input dependence, confounders, controls and all null/adverse outcomes. Configure the final analysis window and stop rules before implementation. No repeated sampling until improvement, automatic subscription or efficacy claim from replay tests. Client outcomes and actual labor cost require owner-provided consented aggregate evidence; absent data remain unavailable.

## 8. Spending and workflow controls remain unchanged

Read cached evidence and generate local projections first. Reuse unchanged audits, source captures and completed provider responses. Bound source reviews to a few relevant source families and peers per intent; quote incremental work before dispatch. Cached analysis is free work, not a new reason to spend.

All future model analysis, discovery and measurement use the existing operation budget and transactional reservation ownership in `researchBudget.ts`. Preserve concurrent reservation accounting, provider-reported versus reserved charges, ambiguous timeout reservations, explicit replacement authorization, request IDs and recovery/cache behavior. No background monitoring calls or legacy daily/provider cap are added. External fees and labor are separate service costs; neither is hidden inside an API allowance. If remaining budget is insufficient, preserve the useful partial result and defer; a proposal is never spend authorization.

Keep the operator flow to one question allocation preview, one results/review surface and one scoped prompt handoff. Optional owner facts/approvals belong in that handoff rather than repeated wizard steps. The system can conclude no worthwhile action without requesting CMS credentials.

## Engineering sequence and acceptance before substantial implementation

| Stage | Proposed bounded change | Acceptance / stop condition |
|---|---|---|
| **0, completed in this task** | Shared cosmetic qualification correction and immutable audit-645 regressions | Same title/description deliverable stays maintenance across finding/category paraphrases; bare impact boolean fails; mixed real customer work survives; saved qualification/report/prompt paths agree |
| **1, next after proposal review** | Versioned manual opportunity adapter and small independently labelled answer/source corpus | Read-only replay includes 681–692 plus cross-industry/provider formats; independently review held-out labels and report entity/selection precision/recall and attribution errors. Any disputed entity/action stays review-only. No claim of full corpus validation from current 124 labels |
| **2** | Representative page selection and intent allocation inside current budgets | On saved link fixtures, select Strategic's linked area/request candidates, cap brand redundancy, preserve meaningful URLs, and label unknown content. Freeze old question versions; ensure specialty denominators exclude ineligible firms. Demonstrate no page/token/reservation expansion |
| **3** | Source relationship/competitive gap projection through reports and prompts | Exact decisive passages and counterevidence survive compression; Forbes-existing, Blue Premier-existing credentials and source-only Fox/neutral Precision cannot generate false tasks. External action cannot pass without specific eligibility/error review. Missing/truncated evidence is review-only |
| **4** | One manually supervised access-ready pilot and matched measurements | Separately authorized facts, scope, publication and research; independently verified completion, actual labor log and full null/adverse outcomes. If no candidate clears customer-impact gates, stop before implementation |

Require a held-out second review for material errors before automated paid-scope promotion; do not reuse parser output as its own golden labels. Preserve raw database/fixture hashes and prove no new provider calls, budget reservations or altered historical snapshots in offline acceptance. Existing spending/retry/export/security regressions stay mandatory. Stop expanding the engine if manual pilots do not produce useful deliverable decisions within the cost ceiling. There is no evidence yet warranting a universal authority score, mass content system or autonomous PR product.
