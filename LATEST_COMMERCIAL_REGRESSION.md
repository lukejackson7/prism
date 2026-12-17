# Latest commercial intelligence regression

Validated December 17, 2026 against operation `3deafdba-b05e-4fd3-9604-82082d6b59ea` (garage door repair, Austin, Texas).

The baseline is the exact full local export, compressed without editing as `server/src/fixtures/latest-full-research.json.gz`. Its decompressed SHA-256 is `530b572012e1f1d857eac15470001a96fdc67f0b0bfc309a5066339cef054c94`; the manifest records its original 32,802,555 bytes. It includes the saved answers, website passages, classifications, plans, exclusions and historical build identities. It is distinct from the older curated response corpus.

## Before and after

| Check | Baseline | Corrected interpretation |
| --- | --- | --- |
| Requested businesses qualified / measured | 10 / 10 | 10 / 10, preserved |
| Ready-to-pitch businesses | 6 | All original six preserved |
| Additional excluded candidates | 3, contributed to unresolved completion | 3, listed separately; qualified results shown by default |
| Operation completion | `finished_unresolved` | `succeeded`; incomplete content dimensions remain disclosed |
| Search #238, written estimate providers | Informational | Provider selection; six selection questions and four informational questions |
| Search #236, same-day company table | No companies extracted | Five actual company names and official URLs |
| Search #238, estimate-provider table | No companies extracted | Five actual company names and official URLs |
| Search #239, estimate checklist | Six ordinary phrases extracted as competitors | No checklist phrases treated as companies |
| External competitor website research | No competitor-source tasks | Actual saved answer reaches three bounded official-site research tasks in the mocked worker; cached successful sources are reused |
| Recurring proposals | Nine from a single sample | None justified by this sample; separate matching dated changes are required |
| Sales opportunity score | Null with little explanation | Explicit provisional range, 55% evidence coverage, named missing factors |

The corrected copy distinguishes missing information from existing claims needing specific detail. The final exported counts are recorded in the validation artifacts rather than used as a target to maximize opportunities. Competitor comparisons preserve equivalent same-day responses, emergency availability, written-price/approval procedures and workmanship guarantees. A price guarantee does not establish a repair warranty. A basic service claim is retained when a comparison supports only adding a particular condition, duration or procedure.

Aaction's conflicting name/telephone evidence now appears prominently as investigation work because some supporting passages remain rejected. It is not promoted into confirmed implementation scope. Everdoor's market/entity mismatch, Austin's Greater Garage Doors' conflicting phone data, Lone Star's conflicting structured identity/email domain and Garage Door Masters' Austin/San Antonio coverage discrepancies precede generic content work. Findings retain their source passages, implementation requirements and matched-question measurement instructions. Overlapping work remains grouped in the initial project.

## Score investigation

Every qualified business has the audit-deficiency factor (30% weight) and a within-sample competitor comparison (25%). None has evidence for commercial value (20%), buying relevance (15%) or qualification (10%). The existing method intentionally returns a final score only at 100% coverage. A null score therefore reflects missing buyer evidence, rather than a failed calculation or a zero opportunity. The UI and exports now explain the missing factors and show the supported possible range. Pitch qualification remains a separate evidence-based decision. No fabricated contract value, buying intent or confirmed buyer access fills the missing 45%.

## Reproduction and safeguards

Run `npm run test:replay` on a fresh checkout. It decompresses and verifies the committed full export, uses an in-memory database, checks generated question purposes and reinterprets the real saved responses and website passages. Provider credentials are stripped by the test runner; test mode skips `.env`. Network access is blocked for the export replay. The additional worker regression uses the exact saved emergency answer with mocked provider and website transports, proving that the research stage executes and reuses official-site crawls without paid analysis of competitors.

For the existing workspace database, run `node --import tsx scripts/replay-latest-commercial.mts`. This opens the original database read-only, backs it up under ignored `tmp/latest-commercial-*`, exports through the application, and blocks external requests. It asserts 10 qualified, 10 measured, successful completion and all six original pitch decisions. `validation.json` records unchanged original operation, provider ledger, provider responses and historical build records. `summary.json` and `full-research.json` provide the reviewable output. The original operation's authorized $0.50 budget, $0.137112 commitment and $0.362888 remaining authorization are retained. Provider-reported charges remain unavailable; zero reported charges are not interpreted as free historical research.

No live external competitor evidence was invented during offline replay. Future authorized research uses the corrected attribution and ranking to inspect up to three external official domains per relevant cohort/prospect sample, with the existing four-page crawl bound, robots/origin safeguards, timeouts and shared successful-source cache. No new paid-provider limit or routine approval gate was introduced.

Creation and execution builds remain historical records. New records capture dirty-checkout status and a SHA-256 source fingerprint at process startup; exports label their current build separately. Old records lacking that information remain unknown rather than being relabeled with the current checkout. Saved execution-time plans and original provider responses remain available alongside current local interpretation.

## Validation

- Full offline suite: **108 passed, 0 failed** (279.5 seconds), including autonomous 10/25/50-business workflows, authorization, budget isolation, retries, restart, recovery, reports and exports. Log: `tmp/latest-commercial-final-suite.log`.
- Final standalone replay: **13 passed, 0 failed** (67.4 seconds), including the exact full-export fixture and the real-answer mocked worker. Log: `tmp/latest-commercial-replay-final.log`.
- TypeScript and production build: **passed**. Log: `tmp/latest-commercial-build-final.log`.
- Read-only original / isolated-copy replay: **passed**, with **zero external calls** and unchanged original operation, provider ledger, provider responses and historical builds. Artifacts: `tmp/latest-commercial-final-verified/validation.json`, `summary.json` and `full-research.json`.
- `git diff --check`: **passed**. Existing unrelated `.env.example` and `server/src/oneClick.test.ts` changes were preserved.

The corrected full export contains 11 sampled missing-information comparisons and 17 comparisons explicitly labeled as detail expansion, versus 27 undifferentiated missing-information claims in the baseline. These counts are observations of this fixture, not quality targets. External official-site crawls are mocked in the worker regression; no new real-world website evidence or historical measurement was manufactured.
