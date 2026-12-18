# Assessment recommendation refinement

The analysis prompt, deterministic grounding checks, competitor comparison generation, opportunity consolidation, implementation planning, report preparation and diagnostic exports now share evidence and industry safeguards. The existing typography, visibility cards and competitor comparison chart remain intact.

## Saved evidence reviewed

- ATX Event Systems, saved report 20, audit 48: the historical plan contained repair inspection and diagnostic-fee templates. The regenerated report uses a service-specific quote/scope process and a distinct business identity correction. Two pages.
- Lone Star Garage Doors, saved report 11: quote and pricing edits consolidate; same-day and warranty work remain conditional on actual owner-confirmed terms. Six substantive priorities justify three pages.
- One Way Pest Control, saved report 9: incidental references to plumbing areas no longer classify pest treatment as plumbing service. The remaining priorities cover experience statements, treatment organization and service territory. Two pages.

Each PDF is a regenerated draft. Original saved assessments, raw pages, answers and measurement denominators remain unchanged. Source report IDs and audit IDs are retained in the regression fixture. The read-only replay fingerprints original reports, audits and provider records before and after, and blocks external fetches. The saved replay manifest records zero network requests.

## Internal delivery readiness

Every opportunity includes the affected pages, original supporting passages, specific work and publication steps, publishing access, owner approvals, planning hours and acceptance criteria. Estimates depend on CMS access, scope and factual approvals; they are not binding quotes. Individual one-day eligibility and the conservative combined eight-hour check are separate. A larger assessment must be narrowed before agreeing a $750 implementation day. Unverified prices, credentials and service claims must not be published.

Client insights use concise content benchmarks and representative source links. Internal research and diagnostic exports retain full evidence, rejected proposals and detailed implementation plans. Neither content differences nor later visibility changes establish causation.

## Reproduction and verification

- `node --import tsx scripts/refine-saved-reports.ts`: read-only three-industry replay; writes draft PDFs, internal JSON, a saved regression fixture and validation manifest.
- `node scripts/test.mjs server/src/reportRefinement.test.ts server/src/clientEvidence.test.ts server/src/clientReports.test.ts`: industry relevance, grounded work, source deduplication, preservation of saved observations and conditional feasibility.
- `node --import tsx scripts/report-fixtures.ts` and `python scripts/inspect-report-pdfs.py`: twenty layout cases with page-count, source-link, text and page-bound checks. Standard examples use two pages; an extended authored note uses three. Rendered saved-industry PDFs are also visually reviewed.
- The build passes. The focused recommendation/client checks, commercial/export checks and saved commercial replay checks pass. Browser/network checks pass when rerun outside the restricted sandbox; the broad sandbox run encountered dependency-access errors and browser/network cancellations and was stopped after the affected checks were rerun successfully. See the verification logs under `tmp/refinement-*` and `tmp/report-refinement-*` for exact run results.

Artifacts are under `output/pdf/`: `saved-event-production`, `saved-garage-door`, `saved-pest-control`, their `-internal.json` companions, `refinement-validation.json`, `saved-pdf-validation.json` and `pdf-validation.json`.
