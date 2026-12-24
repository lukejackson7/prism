# Phase 2 corrective pass against 5c08a7a

Offline replay of the five saved businesses on December 23, 2026. Before PDFs were rendered from an isolated extraction of commit `5c08a7a`; after PDFs use the corrected implementation. Both use the same saved crawl and answer fixtures and executive report format. No provider requests or paid research were made.

| Business | Intervention targeting before | Intervention targeting after | PDF pages before → after | Commercial decision before → after |
| --- | --- | --- | --- | --- |
| Blue Premier | `/services` and `/contact` for equipment repair | Same relevant pages, with saved passage support | 11 → 4 | Research further → Research further |
| Strategic Air | First service page: `/ductless-mini-split-repair/` for broad HVAC questions | Homepage for broad service scope; no request page invented. Coverage remains an unassessed sampling gap. | 62 → 4 | Research further → Research further |
| ATX Clima | `/services/ac-repair` and `/contact`, including neighborhood coverage | Homepage and linked contact for broad scope; abstains on Austin coverage because the sampled area page is Manor | 72 → 4 | Research further → Research further |
| Alamo | `/residential/attic-insulation-services/` and `/request-service/`, including coverage | `/service-area/` for coverage; homepage for broad service scope, with linked contact | 68 → 4 | Research further → Research further |
| Resilience | No supported competitive intervention | Continues to abstain | 4 → 4 | Research further → Research further |

Every business has zero commercially qualified competitive interventions before and after. Candidate work remains conditional; omission from an answer does not demonstrate a website defect or expected visibility improvement. Existing noncompetitive findings remain subject to the existing commercial qualification rules.

## Corrections

- Targeting ranks saved pages against the buying task, affirmative service passages, page specificity and geographic evidence. Shared menu/footer text is excluded. Narrow equipment, insulation, commercial and brand pages do not become broad HVAC landing pages merely because they were crawled first. Request routes must be saved and linked from the selected primary page. Ties use URL ordering.
- Crawl order no longer changes the engine's recommendations, IDs or evidence revisions. Regression coverage reverses the saved pages for all five businesses and compares the complete engine output.
- Client reports receive a deliberate summary projection. Full source records, excerpts, counterevidence, revisions, permissions and measurement designs remain available internally and in implementation/testing prompts. Reports no longer serialize those records.
- Independent completion requires nonempty, distinct normalized implementer and reviewer identities, implementation evidence, independent completion evidence and a publication timestamp. Plan creation and the completion endpoint apply the same rule. Readback does not promote older malformed completion records. Existing baseline snapshots remain immutable.

## Saved inputs and outputs

Inputs: `server/src/fixtures/integrity-replay.json.gz`, `server/src/fixtures/phase2-answers.json.gz` and the existing Phase 2 evidence panel. Alamo and ATX Clima have saved audits and answers but no assessment object in the integrity fixture, so their executive reports are reconstructed from those saved records. Blue Premier, Strategic Air and Resilience retain their saved assessment samples. These are draft replays, not newly delivered client reports.

Actual rendered PDFs and complete internal sidecars are under `output/pdf/phase2-correction/{before,after}/`. Audit IDs: Blue Premier 643, Strategic Air 650, ATX Clima 671, Alamo 79, Resilience 645. `comparison.json` records each exact before/after question, target URL, page count and commercial decision. The `inspection/` directory contains every corrected PDF page rendered to PNG and a contact sheet per business.

All 20 corrected pages were visually inspected. Text extraction also checks for evidence leakage, blank pages and content outside page bounds. No clipping, overlapping text or missing page content was found.

## Validation and scope

The focused Phase 2 suite passed all 11 tests, including review qualification, baseline drift, frozen configuration, no-spend repeat preparation, client projection and completion bypass cases. The production TypeScript/Vite build passed. A broader commercial, report and saved-business replay run passed all 38 tests.

Pricing, research-budget code, measurement fixtures and package boundaries were not changed. All replay derivation uses an isolated memory database. No production database was opened or updated by this replay. The pre-existing untracked `experiments/` directory was left unchanged.

To regenerate the corrected artifacts:

```powershell
node --import tsx scripts/replay-phase2-correction.mts after
python scripts/inspect-phase2-correction.py
```

The inspection script uses the existing local `pdfplumber`, PDFium and Pillow libraries. To regenerate the baseline, extract `server/src`, `server/assets` and `src` from `5c08a7a` into an isolated directory, copy the replay script into its `scripts/` directory and run that copy with `before`, from the repository root.
