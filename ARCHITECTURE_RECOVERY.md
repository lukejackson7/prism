# Reliable AEO research and offline recovery

Reviewed `origin/main` and local `main` at `b99e00a75329bcf9b4eb60d0675f57dccd7d78c9` after refreshing the remote. The pre-existing `.env.example` modification was preserved. Reviewed the latest downloaded text export (2026-12-15T21:17:48.429Z), its preceding JSON export, the SQLite operation, all ten businesses' saved website evidence, original analyses, targeted tasks, and all ten saved search answers.

Regression operation: `0f1a15af-d1cb-4dbb-810b-c948ed5d8156`.

## Specific causes found in the saved evidence

The original requested industry is **pooly care**. The operator explicitly approved **pool care** for verification. `verificationIndustry` and a correction record preserve this decision separately; the original industry, search queries, paid answers and authorization history are unchanged. Measurements describe those original questions, including their typo. The interface and diagnostic summary disclose this limitation.

| Business | Rejection and actual saved evidence | Recovery |
| --- | --- | --- |
| Hill Country Pools (33) | Relevant literal cleaning and maintenance passages were present; the misspelled requested industry could not match. Construction explicitly attributed to HCP Construction is excluded. | Eligible for pool care in Austin. |
| American Spa And Pool Service (34) | Supported pool cleaning/maintenance and explicit Austin coverage were present; industry mismatch blocked eligibility. | Eligible. |
| Sullivan’s Pool Service (35) | A verbatim weekly pool service passage and Austin-area coverage survived grounding; industry mismatch blocked eligibility. | Eligible. |
| Moontower Pool Service (42) | Weekly pool service and a passage providing maintenance throughout Dripping Springs, Lakeway and West Austin were saved; industry mismatch blocked eligibility. | Eligible. |
| Austin Pools (61) | No pages successfully crawled. Saved failure: unsupported robots.txt redirect. No grounded identity, service or coverage can be established. | Unverified; `crawl_robots`. Retry only this website after checking policy. |
| Wade’s Pools, LLC (83) | Provider labels such as pool cleaning were absent from their selected excerpts. Another saved passage on the same cited homepage explicitly says the business has pool cleaning, service and repair experience. Austin coverage is explicit. | Eligible using that actual replacement passage, retaining the original provider claim. |
| Pool Bear Service (84) | No pages successfully crawled. Saved DNS failure: EAI_AGAIN. | Unverified; `crawl_dns`. Check DNS and retry only this website. |
| Deep Blue Pools (85) | Saved passages explicitly describe weekly pool cleaning, repairs and homeowners across Greater Austin; industry mismatch blocked eligibility. | Eligible. |
| Tactical Pools (86) | Provider identity label added LLC, which was absent from its excerpt. The excerpt literally supports Tactical Pools and weekly residential pool service in West Austin. The legal suffix is not verified. | Eligible under the supported display name and literal service specialty. |
| Crystal Clear Pool Service (87) | Weekly pool service, equipment repair and a literal list including Austin were saved; industry mismatch blocked eligibility. | Eligible. |

All original page text, provider source analyses and paid responses remain available. No claim is supported by search input or historical eligibility alone.

## Architecture changes

- Verification supports open vocabulary matching and grounded semantic industry relationships, with separate provider, supplier, adjacent, unrelated and uncertain outcomes. Legacy vocabulary equivalences remain compatibility aids rather than an exhaustive gate. Semantic claims require a literal source-backed service, matching requested industry and high confidence. Unknown synonyms in older responses without semantic evidence remain unresolved.
- Requested specialties remain narrower than broad industries: roof replacement does not prove roof repair, and residential cleaning does not prove commercial cleaning. Generic business-role words such as contractor do not narrow an industry.
- Explicit named metropolitan coverage and multi-location lists are used; office addresses do not establish service coverage. Unsupported regional relationships and conflicting states remain unresolved.
- Recovery restores saved provider analyses and targeted evidence, reconciles eligibility in both directions, updates membership and recalculates dependent visibility and plans. Original reports remain historical snapshots. Existing campaign attempts are reused across dates.
- Website crawls run at most three independent hosts at once, with the same host serialized. Analyses and shared searches each have a global limit of two. Research business workers are bounded at two. Reservations and spending checks happen transactionally before dispatch; fatal failures stop new admission and drain in-flight work. Retry-After cooldown is shared; timeout/uncertain billing requests retain their reservations and require the existing explicit replacement flow.
- Prompt-only projection removes exact repeated spans, irrelevant account/legal/cart pages when other pages exist, and irrelevant links. Saved evidence and grounding sources are preserved. Existing completed analysis caches are retained.
- Completed website assessments and findings are readable during ongoing work. Each overview answers prospect relevance, recommendation frequency, competitor evidence, proposed improvements and an offer. Three prioritized evidenced opportunities lead, with remaining work expandable. Source passages, affected URLs, owner requirements and supported materials remain readable.
- Recommendation table rows retain their introductory context across sentences. Explicit shortlist inclusion is recognized; source-only tables and negative recommendations remain excluded. Uncertain classifications do not enter recommendation denominators.
- Settings exposes the startup commit and whether the workspace was modified. Exports separate creation, execution/recovery and export builds. Historical calculation traces no longer crowd the exported important-event history; new calculation timings accumulate by stage. Exports distinguish completed shared searches from businesses measured and include privacy-safe crawl codes and targeted-verification stage names.

## Recovery and measurements

The offline script blocks fetch, removes provider credentials, imports no research worker, requires an idle operation and takes a SQLite backup. It asserts unchanged provider responses, usage, original website text, original analysis sources, original queries, historical reports and operation history. It checks cohort membership against eligibility, visibility against diagnostic counts, and saved optimization plans against fresh calculations.

```powershell
node --import tsx scripts/recover-research.mts --industry 'pool care'
# Apply only after inspecting the database-copy report:
node --import tsx scripts/recover-research.mts --industry 'pool care' --apply
```

Results: **0 to 8 eligible and measured businesses; 2 remain unverified; 10/10 shared searches reused; 13 evidenced opportunities retained.** No paid requests or new reservations were needed. Existing estimated expenditure remains $0.1745211; reservations remain $0.250799.

| Business ID | Recommendations / classifiable searches | Completed searches |
| --- | --- | --- |
| 33 | 2 / 6 | 10 |
| 34 | 1 / 7 | 10 |
| 35 | 1 / 8 | 10 |
| 42 | 0 / 10 | 10 |
| 61 | Not measured | 0 |
| 83 | 1 / 10 | 10 |
| 84 | Not measured | 0 |
| 85 | 0 / 9 | 10 |
| 86 | 1 / 10 | 10 |
| 87 | 0 / 10 | 10 |

Different denominators reflect uncertain classifications, not failed searches. Explicitly measured zero recommendations is distinct from unavailable measurement.

Prompt bytes across the eight saved analyses decreased from **1,025,639 to 897,472 (12.50%)**. This is a measured byte reduction, not a claimed tokenizer or billing measurement. Synthetic 12-job/40ms waiting benchmarks measured 562ms serial, 276ms with two workers (2.04×), and 183ms with three (3.07×). These are scheduler measurements, not live API latency guarantees. Run `node --import tsx scripts/benchmark-research.mts` to reproduce.

Local detailed reports, full evidence, backups and logs are under `tmp/architecture/`; they are not committed or sent externally. Public exports use the allowlist and omit names, raw evidence, responses and credentials.

## Validation and limits

**Final validation:** `npm.cmd test` passed **70/70 tests**, with no failures or skips (65.50s). `npm.cmd run build` passed TypeScript and the Vite production build (Vite: 4.45s). `git diff --check` passed. Live application checks confirmed eligibility, cohort membership, visibility, optimization counts, targeted stage labels, crawl codes and diagnostic totals agree. Independent comparison with the first database snapshot confirmed that all original provider responses, usage rows, reports and prompt versions remain identical. SQLite quick_check returned ok and foreign_key_check returned no violations. New cases cover arbitrary industry semantics, suppliers, unsupported claims, bounded concurrency and failure draining, prompt preservation, shortlist tables, progressive results, individual offline recovery, free single-site retry, calculation aggregation and unchanged paid data.

One early direct focused-test invocation bypassed isolation and inserted mocked fixtures. Exact fixture IDs were identified against the prior database snapshot, backed up and removed; existing paid responses, accounting and the regression operation were asserted unchanged, and foreign-key checks were clean. A database guard now refuses Node test processes without explicit test mode and a database path. The full runner uses an in-memory database.

Remaining limits: the two failed sites require new publicly retrievable evidence. Historical responses may lack semantic classifications; unsupported synonyms are not guessed. Competitor inclusion does not prove which website changes caused recommendations, so unverified advantages are described as questions for review. No live paid latency, billing, provider-schema compatibility or production recommendation lift was claimed or tested. Ten original questions form a small sample containing the original typo. Recovery does not rewrite that experimental history.
