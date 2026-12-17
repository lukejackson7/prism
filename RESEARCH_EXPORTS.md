# Research exports and completion reporting

`Export full research` downloads `/api/research/:id/export` as a single JSON attachment. It uses saved SQLite research and local calculations only. The existing diagnostic downloads and GitHub publication still use the separate, privacy-safe diagnostic bundle. Full exports are never passed to publication.

Full downloads contain public website contact evidence, saved answers and citations, scoped questions, verification, technical and business assessments, response classifications, competitor evidence, opportunities, implementation drafts, initial scopes, recurring service assessments, baseline references, generated report snapshots and unresolved tasks. Private CRM contacts, notes, client delivery records, credentials and authentication fields are excluded. Recognizable secrets and credential-bearing URLs are redacted. Review full downloads before sharing.

`sourceId`, `findingId`, database IDs and source URLs connect business findings to audit pages and provider responses. Finding IDs are deterministic for the same saved finding content. `savedOptimizationPlan` retains the execution-time plan; `optimizationPlan` and verification represent current local interpretation of saved evidence. The export describes missing evidence explicitly and does not create a historical measurement or a report that was never saved.

The worker's existing `phase` remains its recovery checkpoint. `completion.state` separately reports running, succeeded, finished with unresolved businesses, budget paused, provider interrupted, or awaiting operator action. An unavailable website or unresolved verification can therefore be a finished operation. Requested, discovered, analyzed, verified and measured business counts remain separate. Task-level recovery explanations distinguish free local work and manual review from potentially paid provider work.

Discovery advances automatically through bounded distinct supplemental passes after an empty result and stops when its pass limit is reached, when a reservation does not fit, or on a blocking provider failure. The shortfall assessment includes each saved attempt's candidate, rejection, import and duplicate counts, the next reservation estimate and remaining pass count. An explicitly requested additional pass uses a different source focus and excludes existing business domains and prior sources. Viewing or exporting a shortfall never dispatches a request. Dispatch still uses the existing authorization and reservation checks.

## Saved regression operation

Run `node --import tsx scripts/validate-research-export.mts` to validate `f4dbba5b-4331-4155-88e0-99058f7f413c`. The script opens the original database read-only, validates an isolated SQLite backup, blocks external requests and verifies that the original operation and provider ledger are unchanged. Local artifacts are written under ignored `tmp/export-regression-*` directories.

The corrected saved operation has 10 requested, 8 discovered, 7 analyzed, 7 verified and 7 measured businesses, with 1 unresolved. Ten shared searches finished. The export contains 16 provider responses, 86 saved pages, 77 assessments, 22 findings with proposed work and 20 grounded competitor comparisons. Commercial qualification is separate from finding counts. No generated reports were saved for this operation. See [the accuracy review](INTELLIGENCE_ACCURACY_REVIEW.md) for the manual ten-answer matrix, before/after metrics, verification corrections and revised commercial decisions. The validator also writes `passage-review.json` and `corrections.json` beside the full export.

An external reviewer can inspect exact website passages and model answers, check the verification dimensions and individual classifications, compare grounded competitor passages, and review each proposed implementation, initial scope and recurring service rationale. Missing evidence, uncertain classifications, unsupported causal claims and commercial qualification limits remain visible; export completeness does not establish that the recommendations are correct.

Discovery returned 8 candidates, including 3 already known in the workspace; all 8 distinct businesses were retained in this operation. A supplemental request returned an empty list, so discovery stopped. One further bounded pass remains. Its reservation is approximately $0.038, within the saved $0.229359 remaining authorization. Recovery is possible, not guaranteed; validation does not spend that authorization. Provider-reported charges are unavailable, so the export keeps estimated expenditure and outstanding reservations distinct.

## Compact research schema v2

`GET /api/research/:id/export?format=compact` downloads a versioned compact JSON
document. The default endpoint continues to return the complete v1 evidence
projection for compatibility. Add `compression=gzip` to either format for a
lossless `.json.gz` download. These endpoints perform no provider or crawl work.

The compact envelope contains `schemaVersion: 2`, `exportType: compact_research`,
`researchId`, a readable `summary` (parameters, counts, costs and completion),
`root` and `records`. Records are addressed by `sha256:` plus the full SHA-256 of
canonical JSON (object keys sorted recursively; array order and string bytes
preserved). Each reference uses `["ref", id]`. Record payloads use `["object",
[[key, encodedValue], ...]]`, `["array", [encodedValue, ...]]`, or `["text", text]`.
Short strings, numbers, booleans and null remain literal encoded values. Evidence
objects with fields such as `$ref` cannot collide with the reference syntax.

All objects and arrays, and strings of at least 80 characters, share content IDs. Thus
identical saved/current plans, findings, response text and excerpts are stored
once even when used in many business assessments. Different historical content
gets different IDs. The complete v1 export, including excluded businesses,
exclusion reasons, original question versions, saved responses, citations,
eligibility decisions, classification passages, recovery baseline and historical
plans, can be reconstructed without network access. The readable summary is
duplicated intentionally so an external reviewer can orient themselves before
following evidence references. It is not a replacement for the evidence graph.

`reconstructResearchExport` in `server/src/compactResearchExport.ts` validates
references, rejects cycles/missing records and verifies each content digest.
Its output is deeply equal to the full v1 export. This is lossless relative to
the existing privacy-filtered full export; never-saved pages and deliberately
excluded credentials/private CRM records cannot be reconstructed.

`pestReplay.test.ts` tests full saved-operation reconstruction, changed historical
plans, reference-like evidence fields, missing evidence, actual compact size
reduction and gzip round trips. The pest fixture is additive; prior industry
fixtures are retained unchanged.
