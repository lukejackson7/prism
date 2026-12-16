# Research spending authorization

Reviewed main at `f1cd1d2` and the attached requirements. That commit already retired the daily, per-request and provider caps. This follow-up closes gaps in estimates, legacy ownership recovery and affordable work admission. It does not expand this task into the broader business-intelligence redesign described in the attachment.

## Financial constraint

Each research operation owns its paid request IDs through `research_request_budgets`. Its committed amount is the sum of provider-reported charges where available, otherwise the retained reservation. Unrelated operations' usage is never part of authorization. Estimates, reported charges, historical reservations and outstanding reservations remain recorded separately.

Every new discovery, analysis, visibility search or replacement reserves its quoted amount in an IMMEDIATE SQLite transaction. The transaction rereads the persisted operation budget, includes all concurrent reservations, links the paid run to its owner, and saves recovery identifiers before dispatch. Request-specific approval and cache/retry rules remain in place. Genuine credentials, provider enablement, model support, pricing, connectivity and provider-side billing/quota errors remain separate from a research-budget refusal.

Daily caps, request caps and provider budgets are absent from settings responses and the interface and have no enforcement role. Deprecated columns and old values remain in SQLite for compatibility; they are not consulted for authorization. The operation budget accepts any finite positive amount, without a separate $10,000 ceiling.

Advanced tools that are associated with a research campaign use that operation's budget. Existing standalone tools still require explicit approval of their quoted reservation; no new background cap is introduced.

## Estimates, partial work and continuation

- Discovery, website-analysis and visibility estimates use the owning operation's remaining budget. An unaffordable estimate includes the next reservation, remaining amount, authorized amount and the instruction to increase the research budget and Continue research.
- Additional discovery is checked against the actual next request. Hypothetical future analyses are not a second financial restriction. Bounded discovery and no-growth rules still prevent repetitive searches.
- Unaffordable work is retained as deferred/review work while smaller useful requests may continue. Completed crawls, analyses, answers and findings remain available.
- Increasing the authorized operation budget resumes deferred work. Successful paid requests are reused; timeout reservations remain committed and uncertain requests still require explicit replacement authorization.
- Free cached work remains available after charges have consumed the budget. Provider-reported charges may exceed a reservation; such history is retained and further paid admission stops until sufficient budget is authorized.

## Safe migration and diagnostics

Migration v2 supplements existing ownership using historical paid task references, including requests saved before operation arrays were updated. Matching task keys and paid channels are required: crawl and targeted-verification audit IDs cannot accidentally become paid request IDs. Existing owners are not reassigned and migration is idempotent.

Offline recovery and diagnostic exports initialize the ownership migration without requiring a worker startup. Diagnostics include recovered paid requests as well as their financial totals, so an outstanding legacy charge is explainable.

`node --import tsx scripts/verify-budget-migration.mts` snapshots the workspace database, blocks network calls, and operates only on that private copy. It verifies unchanged provider responses, accounting, reports and deprecated settings; checks idempotence and integrity; and demonstrates that historical expenditure cannot consume a new operation's budget. Its report and copied database are under ignored `tmp/spending/`.

The saved-database check covered **15 operations and 165 owned requests**. Original responses, usage, reports and legacy settings were unchanged; migration was idempotent; SQLite integrity and foreign-key checks passed. No paid requests were made.

## Tests

The authorization regressions cover discovery and analysis estimates; two concurrent analyses when only one reservation fits; concurrent shared searches; historical expenditure and zero legacy caps; reported-charge reconciliation; free cached reuse; genuine configuration failures; actionable campaign errors; task-only migration and audit-ID collisions; crash-window recovery; increased authorization; affordable supplemental discovery; and individual offline recovery.

The lifecycle regression now expects budget-deferred analysis to finish as partially complete rather than paused, asserts zero paid expenditure for the unaffordable analysis, and verifies that increasing authorization reuses its completed crawl. Genuine provider billing failures continue to pause research.

**Validation:** the complete suite passed **72/72 tests**, with no failures or skips. The final focused authorization test also passed after adding the legacy-charge diagnostic assertion. TypeScript and the Vite production build passed; `git diff --check` passed. The running API reports `authorization: research_budget` and returns neither legacy daily limits nor provider spending budgets. No paid requests were made. The pre-existing `.env.example` edit is preserved.
