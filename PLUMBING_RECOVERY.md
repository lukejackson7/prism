# Residential plumbing recovery validation

Operation: `f552fa91-c5b1-4163-aaf9-03e5f8af136c`.

The existing saved operation is idle and partially complete, with **13 qualified businesses**, **nine successful shared measurements out of ten planned**, and completed optimization plans for the qualified cohort. Its presentation status is **Research finished with reduced measurement coverage**. LALO, A&T, Westmoreland and We Plumb qualify using saved website evidence. Four other candidates remain unresolved. No replacement for request #262 was dispatched. Its **$0.013710 reservation remains**, with completion and billing uncertain.

## Worker deadlines and recovery

Provider waiting now races the complete provider adapter, including response-body consumption, against an independent wall-clock timer. Abort is still signaled, but settlement does not depend on provider cooperation. A bounded watchdog detects aged pending requests, marks them interrupted, retains reservations, and rejects a matching active wait. It also requeues abandoned running jobs; restart recovery reuses saved run IDs. Successful terminal responses cannot be overwritten by a late provider result. Late abandoned adapter promises cannot run the accounting/attachment continuation twice.

An uncertain analysis no longer stops other businesses. Individual measurement failures no longer skip competitor research, optimization or commercial assessment. Successful measurements remain accessible. Coverage reports distinguish planned, successful and excluded requests; rates retain their existing per-intent and eligibility denominators. An interrupted informational query is excluded from rates, rather than treated as a zero recommendation.

## Qualification and autonomous recovery

Qualification combines grounded service claims, customer context, same-page scope, and saved provider semantic judgments. Residential, commercial and industrial are customer-scope concepts independent of trade names. Arbitrary specialties can also be connected through explicit grounded service relationships. Supplier roles, unrelated trades, customer-sector mentions without service-delivery evidence, identity conflicts and unsupported geographic coverage remain exclusions. No industry-name list was added.

Workers recover and reconcile saved evidence before additional discovery. The four recovered plumbing candidates already exceed the requested target, so additional discovery is unnecessary. Existing bounded discovery passes and operation-level authorization remain in force; no new spending controls or routine approvals were introduced. A replacement for an uncertain paid request remains an explicitly reviewed action under the existing workflow.

## Saved export, replay and application

The new compressed plumbing fixture is a full local export captured during recovery; its SHA-256 and provenance are recorded in `server/src/fixtures/plumbing-full-research.manifest.json`. It contains the original saved paid responses and website evidence. The previous garage door and latest commercial fixtures remain intact.

`node --import tsx scripts/replay-plumbing-research.mts` backs up the saved database, restores the observed `measuring` / pending #262 checkpoint on the isolated copy, and exercises real startup and worker recovery. This reconstructs the stalled checkpoint; it does not claim the fixture was captured before recovery. External provider, discovery and crawler calls are blocked.

Replay and the subsequent `--apply` run both verified:

- 13 qualified and measured businesses; nine of ten successful requests.
- Completed optimization tasks for all qualified businesses.
- Zero external calls and zero new paid requests.
- Byte-for-byte unchanged successful responses, complete usage ledger and request IDs.
- Unchanged saved spending authorization and request #262 reservation.
- One snapshot computation followed by cache hits, without repeated assessment computation.

Evidence and backups are under `tmp/plumbing/`: `replay.json`, `applied.json`, replayed/recovered full exports, logs, and timestamped SQLite backups. The applied backup path is recorded in `applied.json`.

## Performance

CPU profiling against all 17 businesses found repeated text normalization in comparisons, answer classification and commercial assessment. Bounded caches now reuse immutable normalized text and complete unchanged assessment results. Audit changes invalidate assessment results. Frontend polling waits for the previous refresh, uses a five-second interval, and skips hidden tabs.

On the saved-export benchmark, aggregate cold assessment time fell from **25.08 seconds to 10.43 seconds** (about 58%). Repeating all 17 assessments took **0.097 seconds**. The isolated replay measured a 1.25-second first snapshot and a 0.38-second average subsequent HTTP refresh, with no additional snapshots or assessments across five unchanged polls. These are local measurements, not live-provider latency guarantees. CPU profiles, per-business timings and summaries are in `tmp/plumbing/`; reproduce with `node --cpu-prof --cpu-prof-dir=tmp/plumbing --import tsx scripts/profile-plumbing.mts`.

## Validation

- Full regression suite: **110 passed, zero failed** (`tmp/plumbing/final-tests.log`).
- Profile-related regressions, including saved garage door and latest commercial cases: **21 passed** (`profile-regressions.log`).
- Final semantic, stale-wait and timeout checks: **seven passed** (`final-focused.log`). These include a provider request that never resolves and ignores abort, a never-ending body, active stale-wait recovery, late responses and reservation preservation.
- Production build: **passed**, TypeScript and Vite (`final-build.log`).

The first suite exposed standalone cache initialization, changed partial-completion expectations and duplicated execution history; these were corrected before the passing runs. Windows sandbox restrictions blocked the TypeScript loader and one Vite config build; validation was rerun successfully outside that restriction. No live paid provider was used for validation.

