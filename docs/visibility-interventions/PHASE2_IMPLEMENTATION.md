# Phase 2 production implementation

December 23, 2026. Continues `f10c527`. This is the implementation record; the strategy and architecture documents remain historical design records.

Implemented in bounded stages, with offline validation between stages:

1. **Purchasing research:** new, unmeasured campaigns allocate up to two of six selection slots to grounded specialties, retaining at least four general anchors. Informational slots and total request counts stay unchanged. A specialty supported by one verified business can qualify. Each new question stores a versioned panel, decision key, explicit requirements and demand-proxy disclosure. Geography and capability eligibility are checked before dispatch and before scoring. Unknown capability is excluded, not scored as a loss. Existing measured campaigns are reused without question edits.
2. **Source intelligence:** local answer analysis retains direct recommendations, shortlists, neutral mentions and source-only references; negative/ambiguous classifications remain distinct. Plain URLs now work alongside Markdown links. Records retain original/canonical URLs, meaningful parameters, response pointers, answer occurrences/passages, provider/channel/model/date, source provenance, path type, observed purchasing-information dimensions, and saved source passages when available. Ownership, independence, same-claim corroboration and unfetched content remain explicitly unverified. Patterns show provider breadth and distinct questions without causal or impact scores.
3. **Opportunities and scope:** overlooked eligible businesses receive versioned, evidence-linked research candidates containing all ten requested intervention fields. Candidates retain already-published customer information and known confounders. Ranking uses reviewed customer evidence, commercial specificity, access, measurement completeness and workload; repeated sources never create a causal claim. At most three lead the existing assessment UI. Initial implementation, optional content, external work and experiments have separate states. A current customer-impact passage, owner facts/approval, access, comparator-eligibility review and a distinct independent reviewer are needed to admit initial work. Reviews are append-only and tied to an evidence revision. Changed evidence invalidates admission. Qualified work enters the existing one-day consolidated scope, reports and both implementation/testing prompts. Proposals without supported work return HTTP 422; historical empty proposal rendering shows no price or offer terms.
4. **Sampling:** existing request, timeout, robots and network bounds remain. Service, coverage, commercial terms and request pages take priority over repeated brand pages, duplicate home and cart routes. Brand/equipment sampling is capped at two pages. Selection records distinguish fetched raw/rendered extraction, failed fetches and unassessed candidates. Missing geographic samples become research gaps, not website deficiencies.
5. **Matched measurement:** immutable research designs preserve baseline response IDs, prompt versions, questions, service/location/intent, eligibility, provider/model/channel/configuration and dates. Local preparation creates a new campaign referencing the same prompt versions, preserving original responses and linked research-budget ownership. Provider/question drift blocks a matched quote. The existing estimate/token/explicit-approval flow is still required to spend. Append-only completion and factual-accuracy reviews remain separate from visibility outcomes. Comparisons report direct recommendations, shortlists, recommendation counts/denominators, business-linked citations, reviewed accuracy, and added/removed sources. Model/channel/configuration/intent/version/date/eligibility mismatches are excluded. No increase is inferred from completion.

## Reproducible real-world evidence

Run from the repository root:

```powershell
node --import tsx scripts/replay-phase2.mts
```

The script uses committed `phase2-answers.json.gz`, its SHA-256 manifest, the unchanged integrity-replay fixture and the existing human-label panel. It needs no database, ignored `output/` files, provider key or network. Detailed results go to `tmp/phase2/replay.json`.

The 20 archived full answers reproduce **10 repair-specific URL businesses out of 13 distinct selected businesses in responses 647 and 650**. Hill Country's exact route is `https://hillcountrypoolsaustin.com/services/pool-equipment-repair/`. These are two providers answering one intent. A repair URL is an observed source association, not evidence that the URL caused selection or independently verified competence.

The existing 124 single-reviewer labels produce 34 true positive selections, zero false positives and two false negatives/review-held selections: Elite 683 is held for conditional scope review; Elite 686 is missed. This is bounded panel agreement (precision 34/34; recall 34/36), not a held-out second review or market accuracy certification. Automated commercial promotion remains gated by independent review. Original answer hashes are checked for every labelled observation.

| Case | Supported conclusion | Work admission |
| --- | --- | --- |
| Blue Premier vs Hill Country | Blue Premier already has equipment-repair information, service-call/waiver terms, credentials and a request route. Investigate whether the existing `/services` and `/contact` routes are usable for pump/filter/heater failure. | Conditional existing-page experiment, about 4–5 active hours after access/fact/customer-impact review. If it requires a dedicated new page or substantive original content, separately scope Content Development. Zero qualified offers now. |
| Resilience | Specialty heater-repair and installation questions can be generated from existing claims. The reviewed broad-panel evidence does not establish an executable competitive gap. | No paid metadata-only project; no invented missing heat-pump scope or missing external authority. |
| Strategic Air | Saved sampling omits linked coverage/request routes. Unvisited content remains unknown; geographic questions expose a sampling gap. | Inspect the existing candidate routes before diagnosing a site change. |
| ATX Clima | Existing service/request information is counterevidence. Broad omission does not show a missing service, and ATX Heating & Air is a different identity. | Review-only leads; no qualified paid work. |
| Alamo | Multiple contact numbers may have legitimate roles. Their existence does not establish a misroute. | Reconcile owner routing records before any correction. No qualified paid work. |

The strongest immediate action is **qualification of Blue Premier's existing repair route**, not a priced implementation offer. A second useful action is improving Strategic's research sampling. Alamo's contact reconciliation is an owner-evidence investigation. None currently establishes a customer-impact/access-ready $750 scope.

## Before and after research

Before, the selection panel included both “which providers should I compare based on their documented service scope?” and “who should I contact, and how do their published service scopes compare?”. New allocations can replace the redundant scope slot and final quote slot while preserving four historical anchors.

Examples from saved facts:

| Business / specialty | New purchasing question |
| --- | --- |
| Blue Premier / equipment repair | For Equipment repair (pool care) in Austin, Texas, which providers should I contact about a failure, and what diagnostic or service-call terms should I confirm? |
| Blue Premier / commercial pool cleaning | For Commercial pool cleaning (pool care) in Austin, Texas, who should I ask for an itemized quote, including property eligibility, scheduling limits and exclusions? |
| Resilience / heater repair | For Heater Repair (hvac repair) in Austin, Texas, which providers should I contact about a failure, and what diagnostic or service-call terms should I confirm? |
| Strategic / commercial AC repair | For Commercial AC repair (HVAC) in Austin, Texas, who should I ask for an itemized quote, including property eligibility, scheduling limits and exclusions? |

These are capability-grounded demand proxies, not measured search volume. The original saved pump/filter/heater question remains the strongest Blue Premier comparison baseline; it is not rewritten into the new template. A specialty starts its own baseline and must not be pooled with the old six-question rate.

## Exact next-run instructions

1. From this repository, run `npm.cmd run doctor`, then `npm.cmd run dev`. The normal doctor does not generate paid responses. Do not use a live diagnostic flag for this workflow.
2. To inspect prior evidence, open the saved operation and business assessment. Review the three leading competitive opportunities and expand their evidence/counterevidence. **Continue research preserves an already measured question panel**; it does not upgrade its wording or repeat successful answers.
3. For the new question allocation, create a **new** research operation in Home: industry `pool care`, location `Austin, Texas`, and your chosen business count. Review and explicitly authorize the total research expenditure you want. The new campaign keeps the current six selection questions per included provider, replacing up to two with verified specialties; it does not add paid questions. In Advanced controls inspect exact questions and eligibility before interpreting omissions. Keep historical and specialty panels separate.
4. For Blue Premier, verify current repair/property/service-area eligibility, current service-call and waiver policy, and request handling. Have a separate checker attempt the saved pump/filter/heater buying task on mobile and desktop. Retain the task results, exact affected page passage, owner-approved facts, comparator-scope review, CMS/staging/rollback access and exact approval artifacts. If the route is already usable, close with no project. If substantive original content or a dedicated page is required, use separate Content Development scope.
5. Only after those records exist, record a review through the local API below. Obtain a fresh assessment/report and inspect its consolidated one-day batch. Publish only through the existing later owner approval and independent validation process; this implementation did not publish anything.
6. Freeze the measurement design before implementation. After independently verified publication, record completion, prepare the matched repeat locally, inspect its estimate and remaining budget, and separately authorize the paid request in Advanced campaign controls. Preparation alone sends no requests. If the model or provider settings changed, restore the recorded configuration or establish a new baseline; do not call the changed run equivalent.

### Local review and measurement API

All endpoints use the existing local-origin protection. Base URL defaults to `http://127.0.0.1:3001/api` (use your configured `PORT`). No endpoint below automatically dispatches research. Review/measurement controls are an advanced API in this first stage; there is no new approval wizard.

`POST /audits/{auditId}/opportunity-reviews?campaignId={campaignId}` accepts the current opportunity `id` and `revision` from the assessment, distinct named reviewers, a customer-impact passage that exactly occurs on a saved page, and inspectable evidence references:

```json
{
  "opportunityId": "<24-character current opportunity id>",
  "revision": "<64-character current evidence revision>",
  "reviewer": "Owner evidence reviewer",
  "independentReviewer": "Separate evidence reviewer",
  "customerImpact": {
    "url": "https://www.bluepremierpools.com/services",
    "excerpt": "<exact saved passage, at least 40 characters>",
    "detail": "<specific documented buyer difficulty, at least 40 characters>"
  },
  "ownerApprovalArtifact": "records/owner-approved-scope.json",
  "accessArtifact": "records/cms-staging-rollback.json",
  "approvedFactsArtifact": "records/current-approved-facts.json",
  "independentReviewArtifact": "records/independent-buyer-task.json",
  "comparatorEligibilityArtifact": "records/comparator-scope-source-review.json",
  "scope": "existing_page"
}
```

The references are manual review artifacts, not automatically fetched or independently authenticated files. Do not supply placeholders as approvals. `new_content` and `external` scope remain outside initial implementation. Read the research/report assessment again after a review; derived caches include the saved reviews. Historical reports stay immutable.

To freeze and later prepare an equivalent panel in PowerShell:

```powershell
$api = 'http://127.0.0.1:3001/api'
$reportId = 123 # replace with your saved baseline report
$design = @{
  outcomeWindow = 'One follow-up 14–28 days after verified publication'
  stopRule = 'One separately approved matched panel; retain null and adverse outcomes'
} | ConvertTo-Json
$frozen = Invoke-RestMethod -Method Post -Uri "$api/reports/$reportId/measurement-plans" -ContentType 'application/json' -Body $design

# After implementation and independent validation, record the actual evidence:
$completion = @{
  implementer = 'Named implementer'
  independentReviewer = 'Different named tester'
  implementationEvidence = 'records/approved-diff-and-rollback.json'
  independentCompletionEvidence = 'records/independent-acceptance.json'
  liveAt = '2027-01-15T18:00:00Z' # replace with actual publication time
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$api/measurement-plans/$($frozen.id)/completion" -ContentType 'application/json' -Body $completion

# Local preparation only; this does not spend or approve a request:
$repeat = Invoke-RestMethod -Method Post -Uri "$api/measurement-plans/$($frozen.id)/prepare-repeat" -ContentType 'application/json' -Body '{"prepare":true}'
$repeat
```

The result supplies the new campaign ID, market ID, provider/question versions and `paidRequestsStarted: 0`. In Advanced → Markets → the returned market → campaign, review the estimate and authorize only that new campaign. The usual `/intelligence/markets/{marketId}/campaign-estimate` and `/campaign-run` endpoints require their existing token and `approved: true` contract. Research-owned repeats retain the original operation's remaining authorized budget; preparation does not increase it. Repeating preparation reuses the campaign. No attempt is automatically retried or replaced.

`GET /measurement-plans/{id}` returns the frozen design, append-only reviews and current matched comparisons. To record factual review, use `POST /measurement-plans/{id}/accuracy-reviews` with `responseId`, `state` (`correct`, `incorrect`, `partially_correct`, `unreviewed`), `reviewer`, an exact `answerPassage`, `evidenceArtifact`, and `detail`. An unmentioned business has no assessed factual claims; do not call that “correct”. This review does not overwrite answers or original classifications.

## Limits and validation

There is no demonstrated visibility improvement, new live crawl, independent second corpus reviewer, calibrated impact prediction or implementation-ready real-world offer in this change. Source ownership/corroboration and substantive external/content opportunities still require manual evidence review. Specialty language is conservative local templating; actual equipment/property demand needs supported claims or a later approved baseline. Remeasurement window/stop rules are preserved instructions, not a scheduler that spends or samples automatically. The first release's review/measurement record entry is API-only.

Validation commands:

```powershell
npm.cmd test
npm.cmd run build
node --import tsx scripts/replay-phase2.mts
node --import tsx scripts/phase2-ui-smoke.mts
```

Tests use isolated storage and mocked providers. The new API regression checks zero requests/reservations during preparation, preserved original reports/prompts, idempotent repeat preparation, budget ownership, drift rejection, independent completion, and append-only factual reviews. No paid requests, outreach, publishing or deployment were performed.

Final validation on the completed implementation:

| Check | Result |
| --- | --- |
| Complete regression suite | **231 passed, 0 failed, 0 skipped**, 438.46 seconds |
| Focused Phase 2, budget and verification checks | **15 passed, 0 failed** |
| Focused commercial, report and Phase 2 checks | **20 passed, 0 failed** |
| Production build | Strict TypeScript and Vite passed; final Vite build 6.56 seconds |
| Committed evidence replay | All 124 answer-label hashes checked; 10/13 repair-URL pattern reproduced; all five businesses remain without qualified paid scope |
| Actual Optimization-tab browser check | Passed at 1366px desktop and 390px mobile; exact sources, counterevidence, collapsed evidence, requirements, workload and independent measurement rendered; no horizontal overflow or application errors |
| Whitespace validation | `git diff --cached --check` passed |

The browser harness injects the archived Blue Premier projection into an isolated fixture card solely to test rendering. Provider traffic is mocked; external browser traffic, including fonts, is blocked. Local screenshots and complete logs are under `tmp/phase2/` and can be regenerated with the commands above. Windows sandbox restrictions on Node's user lookup and esbuild's directory lookup required running validation outside that filesystem sandbox; provider mocks and isolated databases remained active.
