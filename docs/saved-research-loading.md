# Saved-research loading investigation and update

The slow load was local processing rather than a new research request. On an isolated copy of the current database, opening operation `4c634d03-3125-44b8-8c39-0b9eefcbe690` took **51.421 seconds** to return its results-table summary. The request computed **13 full business plans** for a table containing 13 saved candidates and ten confirmed businesses. Its response was only **310,554 bytes**. A 25 ms event-loop timer was delayed for about 51 seconds, explaining why other server requests could also appear stuck.

## What was happening

`OperatorHome.tsx` already requested `?view=summary`, but the server called the full `snapshot()` first and applied `researchSummary()` afterward. Cold loads reconciled verification, aggregated visibility, loaded competitor and external-source evidence, rebuilt every optimization plan, then discarded most of that work from the response. The previous payload reduction therefore helped transfer size without removing the expensive computation.

The existing full-plan caches depend on the code, evidence, visibility and assessment revisions. New code or evidence can invalidate them, so a fast repeat request did not demonstrate a fast first open. Reconciliation could also synthesize all plans when membership changed. Selecting one business still began with the entire cohort snapshot.

On the client, navigation fetched history repeatedly, and returning to a business discarded its detailed assessment. Aborting an old fetch did not prevent a late manual refresh from replacing a newer view. The business loading state was a generic sentence without a visual progress indicator or elapsed time.

## Updated loading path

1. The table reads saved plan fields directly in SQLite, without deserializing the source dossiers or computing any full implementation plan. Saved scopes are labeled as saved and checked on opening. Missing or malformed plans show **Not loaded**, not a fabricated zero-opportunity assessment.
2. Opening a business loads only that business's complete evidence and plan. An unchanged, revision-matched table can supply the other rows and visibility observations. Full exports and explicitly requested full assessments retain their complete calculation path.
3. An optional durable view cache restores unchanged results after process restarts. Its key includes code identity, the operation, visibility/evidence revisions and a separate saved-plan revision. Derived-plan changes invalidate views without forcing visibility aggregation to restart. Unknown code fingerprints and damaged caches fall back to the saved source data. The durable cache is limited to 24 records and 32 MiB; the process cache is capped at 24 entries.
4. The client keeps two recently opened assessments while navigating the same revision. Changed revisions, expired evidence and a different operation discard old details. Request sequence, operation/business identity and abort checks prevent late responses from replacing the current view. History refreshes are reused for a minute, with explicit refresh after mutations.
5. Results and business evidence have separate loading feedback: skeletons, an indeterminate progress bar, elapsed time for longer waits, and a working return action. Errors retain the history selector and retry actions. Completed research is not polled continuously. Browser devtools can inspect a `Server-Timing` metric for the research handler.

The one-click research workflow, provider authorization, operation budgets, eligibility checks and owner approval requirements remain in place. Opening saved work does not authorize or dispatch new paid research.

## Measured results

The benchmark used a read-only backup of the approximately 1.2 GB local database. All calculation and optional cache writes occurred on that copy, with provider and crawl transports disabled. Backup/setup time is excluded from the request timings. These are local measurements for this cohort, not a latency guarantee for every research operation.

| Scenario | Before | Updated |
| --- | ---: | ---: |
| Results table with no reusable view | 51,421 ms; 13 full plans | 5,398 ms; zero full plans |
| Results table after a fresh server restart with a valid durable view | 51,421 ms on a cold calculation | 137 ms; zero full plans |
| Repeat table read | 13 ms | 10–23 ms |
| Return to results after opening a business | 9 ms after the full cohort had already been calculated | 19–26 ms |
| Recently opened business restored after restart | Previous full cohort had to be available first | 150 ms; no snapshot or plan computation |

The first uncached detailed business assessment took **5,277 ms** and computed one plan. This work is now requested when opening that business rather than blocking the entire saved-results table. New or changed evidence can still require several seconds of verification/calculation; complete exports and the advanced full diagnostic view may still be expensive. The change does not claim that all detailed evidence processing is asynchronous or instant.

The durable restart measurement found one disk-cache hit and no snapshot rebuild. The browser also reused an unchanged opened assessment without another full detail request, withheld a late cancelled business result, revalidated after a source revision, and reopened the correct business after a browser reload. Provider call counts were unchanged during saved navigation.

## Verification and reproduction

- **13/13 isolated regressions** cover history failure isolation, independent history/detail settlement, bounded client reuse, expired/changed evidence, cold-load plan counts, single-business synthesis, saved-plan invalidation, malformed entries, corrupt-cache fallback, verification consistency, ecosystem review and the one-click workflow.
- TypeScript and the production Vite build passed.
- `scripts/test-saved-load-ui.mts` passed against the production frontend and isolated mocked research, with screenshots of the result and business loading states. No live provider is available to that test.
- `git diff --check` passed.

`node --import tsx scripts/benchmark-saved-research.mts after` creates a fresh isolated copy and measures a cold and warm load. Running it again with `after --restart` preserves the isolated cache and measures a fresh process. `PRISM_BENCHMARK_OPERATION` selects another saved operation. Neither command performs paid research. The optional CPU profile can be collected with Node's `--cpu-prof` flag.

Measurements and UI screenshots are retained under `output/saved-research-loading/`. Diagnostic logs and temporary profiles are under ignored `tmp/saved-load-*`. Original research and report snapshots are separate from the view cache.

## Follow-up: slow loading after a new research run

The latest commercial-landscaping operation, `d17627d4-28f8-44b7-b0c1-97788f1dc21d`, contains 18 candidates. Its retained diagnostics recorded 85 snapshot calculations totaling 221,617 ms and 715 response-classification stages totaling 195,212 ms. These are cumulative processing totals, not the duration of one user request.

The remaining problem affected both results and business navigation:

- Task checkpoints and billing updates changed the broad research revision, discarding complete visibility observations even when answers and eligibility were unchanged. Cohorts now compare their actual response, correction, measurement-plan, identity and verification inputs before rebuilding. Both the joined campaign scope and the original editable prospect scope are included, preserving legacy scope-edit invalidation. Financial and progress fields still refresh independently.
- Finished workers now prepare the existing results view once before the first open, using their warm evidence caches. Preparation failure leaves the normal source-based fallback available and cannot change a completed job into a failure.
- Active research previously polled every 15 seconds, allowing almost that much extra delay before showing completion. It now polls every three seconds, with the existing hidden-tab, cancellation and no-overlap controls. Finished research still stops polling.
- Opening a new business now requests that business directly instead of waiting for another table request first. Recently opened details still require a matching revision and current evidence to be reused.
- Large research responses negotiate asynchronous gzip compression. The decoded assessment, sources, proposals and default full response are unchanged; clients requesting identity encoding receive the original JSON. No evidence was removed to achieve the transfer reduction.

### Latest-run measurements

The final measurements ran sequentially without the regression suite competing for CPU, against an isolated copy with all external/provider work blocked. Backup time is excluded. The unchanged 5,449,028-byte business assessment transfers as approximately **782,100 bytes**, an **86% reduction**. The 382,743-byte table transfers as approximately **76,300 bytes**.

| Scenario | Final local measurement |
| --- | ---: |
| First table read with all derived caches cleared | 2,342 ms; zero full plans |
| Warm table read / return from business | 14–31 ms |
| Table after a task-only checkpoint with warm classification inputs | 586 ms; zero new visibility aggregations or classifications |
| First uncached selected business | 1,179 ms; one full plan |
| Valid saved table after process restart | 53 ms; one durable-view hit; no snapshot rebuild |
| Selected business with its derived plan reusable after restart | 317 ms; no plan recomputation |

An old uncached research session can still require roughly two to three seconds of source checks on this machine. A metadata change after restart may also need to rebuild in-memory observations once if only the serialized view was restored. These limits are distinct from the eliminated repeated calculations during an active run. New worker-completed results are explicitly tested to require no snapshot rebuild or classification on their first table open.

Artifacts: `output/saved-research-loading/landscape-cold-final.json` and `landscape-restart-final.json`. Reproduce a cold request without another backup with `node --import tsx scripts/benchmark-saved-research.mts landscape-final --restart --cold`; omit `--cold` to check valid restart reuse. `PRISM_BENCHMARK_OPERATION` must select the landscaping operation for this comparison. Simulated checkpoint changes are confined to the isolated copy. The browser harness additionally verifies one direct request on a new business open, cancellation, cached return navigation, changed-evidence revalidation and reload, with unchanged provider-call counts.

Final follow-up validation: **301/301 full-suite regressions passed**, plus the production build and browser loading/navigation harness. The seven focused legacy-scope and cache checks also passed. Logs: `tmp/after-research-loading-verified-suite.log`, `tmp/after-research-delivery-build.log`, `tmp/after-research-loading-verified-ui.log`, and `tmp/after-research-scope-revalidation.log`. `git diff --check` passed. All new measurements used the isolated copy or in-memory fixtures; no additional paid research was dispatched. The unrelated experiment directories remain untouched.
