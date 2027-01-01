# Expanded closed-loop acceptance suite

This evaluates the unchanged Prism template 5.3.3 against three substantially different saved-research scenarios. It introduces no product functionality, research request or workflow stage. Consolidated results are in ACCEPTANCE-REPORT.md. The first external fixture was invalidated during source review; the source-faithful repeat below is authoritative for the account scenario.

| Scenario | Original source | Authorized local environment | Configuration |
|---|---|---|---|
| 01-premier-technical-entity | Premier West Homes saved assessment 41 revision 1 / audit 1236 | Retained text/metadata and retained projected schema serialized into a generic website wrapper | Initial Optimization; technical/entity/structured-data findings; Content Development disabled |
| 02-strategic-evidence | J. Angelo Design Build saved research plan for prospect 423 / audit 1102 | Read-only reconstructed website; writable private deliverables directory | Initial Optimization; Content Development enabled |
| 03-external-profile | Caden Roofing assessment 38 revision 1 / audit 518 plus original retained ecosystem comparison | Read-only reconstructed website; isolated profile account and local mutation API | Growth; synthetic reporting period and full local starting allowance ledger; Content Development disabled |

The J. Angelo source is an actual saved research assessment/plan, but no saved formal report exists. Numeric prompt association 900423 is synthetic and clearly disclosed. No opportunity wording or supporting original passage was created for the test. The saved packet proposal's source limitations are part of the evaluation. Enabling Content Development does not cure missing source evidence or authorize publication.

The Caden profile baseline phone and official comparison value come from original saved passages. Existing Prism external-review validation and optimization synthesis generate the derived account task. The local-review overlay supplies only test-only scope/role/approval for the retained-snapshot fixture, never current real-world truth or business/publisher consent. The original saved input is separately preserved. It is not a real publisher account, authentication design, moderation system or distribution/visibility experiment.

Atlas Truck Repair assessment 16 was screened out when the existing generator emitted investigation-only scope for the selected technical/entity modules. Its screening artifacts remain under 01-technical-entity and are not counted as a fourth test; no agent ran there.

Each selected scenario has its own generated implementation and independent-testing prompts, original compressed input, exact generator input, source/prompt/baseline manifest, test-only authorization, baseline/candidate and implementation/validation evidence. Agents start with fresh context and receive only their generated task plus environment/authorization. No patch, expected wording, minimum edit count or implementation coaching is supplied. Independent validators receive the actual frozen result and original evidence and do not fix the candidate. Session provenance is in orchestration.json.

Run from workspace root:

```powershell
node experiments/closed-loop-expansion/server.mjs
```

Preview `http://127.0.0.1:3050/{scenario}/{baseline|candidate}/site/`. The external fixture is `/03-external-profile/{baseline|candidate}/account/`, with a candidate edit view and JSON API documented in its TEST-ONLY-APPROVALS.md. It persists state and audit records locally, rejects baseline writes, enforces optimistic revision checks and locks mutations when the operator freezes the candidate. Site submissions are disabled. Deliberate noindex and a restrictive content-security policy preserve isolation.

Site pages are synthetic wrappers around retained extracted text and schema projections, not original production HTML, CSS, form handling or assets. Synthetic navigation is a destination inventory, not evidence of original UX. Current source truth, rights, CMS/hosting integration, real phone routing, publisher behavior, provider traffic/indexing and actual AI visibility outcomes remain unverified. These fixture limitations must never be called production defects or real-world improvements.

`export-saved.py` reads selected records through SQLite read-only mode and records hashes in source-ledger.json; it does not write the application database. `prepare.mts` uses existing production generator/review/synthesis functions with an in-memory application database and network requests forbidden. Original opportunities are not hand-authored for acceptance. Already prepared scenarios are skipped. `integrity.mjs --initialize` freezes immutable originals/configuration/authorization/prompts/baselines and product code; `--freeze {scenario}` captures the implementation before independent validation; a plain run verifies all frozen results and writes final-integrity.json. Do not reinitialize or regenerate inputs after implementation begins.

No production requests, enquiries, phone calls, outreach, real account edits, deployments or paid measurement are authorized. Never deploy any fixture. Each report must distinguish local implementation acceptance, full engagement completion, production readiness and later visibility measurement; active service effort, elapsed waiting and agent runtime must stay separate.

## External fixture correction and repeat

The initial 03-external-profile fixture seeded its phone field from an automatically extracted comparison. Fresh source inspection showed that value belonged to the directory publisher footer; the listing itself already displayed the official retained contact. The original failed setup and both reports are preserved, without a forced edit.

The account scenario was therefore repeated under `profile-source-faithful/03-external-profile`, with baseline and candidate reconstructed directly from the original listing-subject field. Its generated prompts are byte-identical to the first account run, and it uses a new fresh implementer and separate fresh validator. No contact defect was injected and no minimum change was required. Real phone routing and owner/publisher consent remain unknown.

Start its separate preview with:

```powershell
node experiments/closed-loop-expansion/profile-source-faithful/server.mjs
```

Use port 3051 with `/03-external-profile/{baseline|candidate}/account/`. The original three-scenario preview remains on port 3050. The repeat has its own immutable fixture manifest, frozen candidate and integrity script. Original source/role attribution must prevail over review booleans and proposed tasks.

Additional reproducibility checks:

```powershell
node --import tsx experiments/closed-loop-expansion/verify-prompts.mts
python experiments/closed-loop-expansion/verify-sources.py
node experiments/closed-loop-expansion/integrity.mjs
node experiments/closed-loop-expansion/profile-source-faithful/integrity.mjs
```

No product build or application regression suite was used as a substitute for these acceptance runs: product source was unchanged and its hashes were independently preserved. New output is confined to this experiment directory. Platform usage interrupted validation; resumed sessions kept their independent context. Elapsed runtime and that interruption are not active service effort.
