# Saved research and report persistence

The investigation used a consistent backup of the local database with provider requests and crawling disabled. All 26 saved research sessions returned successfully, and all nine report previews opened. A draft edit on that isolated copy was saved and read back at the next revision. The live database was opened read-only for the backup; historical records were not deleted or rewritten by this verification.

## Problems found

- The research screen loaded the history list and selected detail in one `Promise.all`. A missing selection or a failed detail request prevented the successful list from being displayed, including the selector needed to recover.
- The default business filter required current verification. Several older sessions contained saved businesses but no currently verified businesses, so their results looked empty. Selecting an unresolved-status filter also could not work under the unconditional verified-only predicate.
- Changing research retained the previous status filter and business query parameter. That could hide results or reopen the wrong business context.
- Cold historical calculations on the database copy took up to roughly 90 seconds. The screen had no explicit loading state. Derived optimization plans were cached only in process memory and were recalculated after a restart.
- Report creation and draft updates persisted, but the editor had no success confirmation or unsaved-changes indicator. Selecting or creating a report did not reliably preserve its report/business context in the URL for reloads.
- Historical report previews were blocked when current business verification changed, even though the saved report snapshot remained valid and available.

## Resulting behavior

History and detail requests now settle independently. Errors retain the history selector and offer retry actions. Old responses are ignored after changing selection, and pending browser requests are aborted when the view changes. Selecting research resets its business/status filter. All saved businesses are visible by default; qualified-only and unresolved-status views remain explicit options. Loading is visible rather than presented as an empty result.

An unreadable research record remains listed as unavailable without taking down the rest of the history list. Legacy missing collection fields are normalized when read, without replacing the original saved record. Missing sessions return 404 and unreadable sessions return 422 with recovery-oriented messages.

Derived optimization plans can be reused across process restarts only when code fingerprint, supplied evidence, visibility inputs and assessment revision match. This optional cache is bounded to 100 plans and 32 MiB. Changed inputs cause recalculation; a damaged or unavailable cache falls back to calculation. Original evidence and historical report snapshots are separate from the cache. The first uncached calculation can still take time.

Reports show their saved status and revision. Creation confirms that the new draft is in report history. Editing shows unsaved changes; **Save draft** confirms successful database persistence. **Download PDF** saves pending draft edits before beginning a browser download. History rows say **Download saved PDF** to identify the saved version. The selected report and business are retained in the URL, including when creating a report for another business. Fields are disabled during saves to avoid overwriting typing made during the request.

Historical report previews remain viewable after verification changes, with an on-screen warning. Approval and client-delivery PDF checks still require current verification. Viewing an old report does not overwrite its stored snapshot.

## Checks

- `npm test`: regression coverage includes independently failing history/detail requests, stale selection responses, unverified saved businesses, malformed legacy records, report updates and historical preview access.
- `server/src/planPersistence.test.ts`: independent Node processes verify persistent cache reuse, evidence invalidation and damaged-cache recovery.
- `npm run build`: TypeScript and production build.
- `node --import tsx scripts/test-history-ui.ts`: production UI with an isolated database; missing-session recovery, unverified business visibility, draft save and browser reload, PDF download, and creating/reopening a report after switching businesses. Provider work is disabled.

The read-only-copy investigation output is retained locally in `tmp/saved-history-check.json`. Browser verification screenshots are under `tmp/history-ui/`.

Validation results: all 26 saved research requests and nine report previews returned HTTP 200 on the database copy. The production browser check passed, including checking that the downloaded draft PDF contains the saved consultant edit. TypeScript and the production build passed. The full regression run exercised 146 cases: 144 passed initially and two asserted wording removed by the existing compact report redesign. Those assertions were updated to check the current denominator and exclusion wording; all 10 tests in the affected files passed on rerun. No unresolved functional failures remain.
