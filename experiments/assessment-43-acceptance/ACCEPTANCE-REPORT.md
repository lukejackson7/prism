# Closed-loop acceptance result — assessment 43

**Accepted for the bounded local case-study intervention. Full selected-scope completion and production release remain BLOCKED.** The autonomous implementer made one supported existing-page change. A separate fresh validation session found no local implementation defect. Production websites and Prism were not modified.

This tests the existing system's corrected implementation and testing handoffs, not a redesigned workflow. Both template 5.3.2 prompts were regenerated from assessment 43 revision 1 / audit 1335 and matched the corrected retained prompts byte-for-byte. Initial Optimization ($750 reference price, one working day) and Content Development disabled were preserved. Package selection is not payment or business authorization.

## Test conditions and independence

The isolated test is under `experiments/assessment-43-acceptance`. Fifteen pages were reconstructed from retained extracted text and metadata. No original HTML, styles, assets, executable forms or CMS were retained. Every page visibly identifies itself as a test reconstruction. These are genuine retained text inputs inside a synthetic wrapper, never manufactured production screenshots or production before/after claims.

The exact [test-only approvals](TEST-ONLY-APPROVALS.md) permit local editing and retained-fact reuse only. They do not pretend to be NXNW owner approval. No operational details, current relationships, prices, outcomes or rights clearance were invented. No production access, external requests, real enquiries, outreach, deployment or paid measurement was authorized or performed.

The implementation session `/root/implementation43` started with fresh context and received only the generated implementation prompt and environment/authorization instructions. No patch, minimum change count or implementation coaching was supplied. It chose its edits and blocked work itself. The separate `/root/validation43` session also started with fresh context, received the independent-testing prompt, reopened the compressed original and inspected the actual resulting files. It did not change or fix the candidate. Final hashes confirm the candidate stayed frozen during validation.

The operator corrected an encoded-space Windows path bug in the preview harness before tests; this was disclosed as an environment correction. No candidate modification was prescribed. The local server bound to loopback, retained noindex controls and rejected submissions with 405. It was stopped after the completed test; [README](README.md) explains how to restart it.

## Actual changes and before/after evidence

Only `candidate/site/blog/austin-tx-model-homes-landscaping-case-study/index.html` differs from baseline. Fourteen other page files are byte-identical. The original article, title, metadata, styles and synthetic navigation are unchanged.

| Finding / destination | Before | After / disposition |
|---|---|---|
| Opportunity 1: existing model-home case study | Relevant facts dispersed through an 11,175-character extracted article; no labeled decision summary in this reconstruction. | Added one short semantic section before the unchanged article: historical experience at more than 20 model homes, builder budget/plot inputs, planting and irrigation design, hydrozoning, and described two-to-three-year maintenance arrangement. |
| Opportunity 1: contextual buyer route | Synthetic destination inventory already reached consultation in one click. | Three descriptive links in the summary reach retained construction, irrigation/water-management and consultation destinations. Context improves; no reduction in click count demonstrated. |
| Opportunity 3: consultation/process explanation | Published general meet/proposal statements; missing owner-confirmed details after request/acceptance. | BLOCKED; homepage, services hub and consultation files unchanged. No speculative sequence added. |
| Opportunity 2: competitor estimate benchmark | Optional deferred benchmark. | Deferred; no competitor policy copied to NXNW. |
| Municipal/procurement packet | Corrected scope withholds unsupported or irrelevant records. | No allocation or implementation; no Hutto/Austin award assertions added. |

The new text explicitly describes a case study and published account. It does not claim current employee/client relationships, independent project verification, quantified sales effects, water savings, prices or guarantees. It is an existing-page clarification, not a new substantial content asset.

Evidence is reproducible and independently captured:

- [Full independent diff](results/validation/full.diff), [original case-study object reopened from gzip](results/validation/original-case-source.json), and [independent checks](results/validation/checks.json).
- Desktop reconstruction: [before](results/validation/baseline-1440-case.png) / [after](results/validation/candidate-1440-case.png).
- Mobile reconstruction: [before](results/validation/baseline-390-case.png) / [after](results/validation/candidate-390-case.png).
- Exact [before HTML](results/implementation/before.html) / [after HTML](results/implementation/after.html).
- [Source/prompt/baseline manifest](evidence/manifest.json), [frozen candidate](results/frozen-candidate.json), and [final integrity verification](results/final-integrity.json).

Original compressed source SHA256: `1ccb9ad0130f065c8ccda39ec8485c057f683feede8389f8e9f3740b50ceedaa`. Both original and copy remain unchanged. The retained evidence supports historical first-party statements, not current source revalidation or independent proof of outcomes.

## Commercial relevance and plausible AEO mechanisms

Austin-area home builders can assess planning inputs, irrigation approach and maintenance duration together before following a relevant service or consultation route. The summary makes specific published experience easier to scan than the flattened source article. That is a plausible purchasing benefit; this test does not measure buyer behavior or production UX improvement.

Semantic heading/list structure and raw-HTML availability may help retrieval systems isolate and cite a bounded, business-specific passage. Contextual links connect that passage to documented service scope and the next step. These are plausible extractability and citation-suitability mechanisms. The change adds no independent authority, new credential, verified outcome or new indexability permission. It cannot establish better recommendations, rankings, leads or revenue. No paid or repeated provider measurement was performed.

## Independent validation

The [independent report](results/validation/REPORT.md) records PASSED / FAILED / BLOCKED per required check, commands, evidence and limitations. It found **zero FAILED local checks and no local implementation defects**.

| Area | Independent result |
|---|---|
| Source accuracy, identity and scope | PASSED against the reopened compressed original, complete diff, file inventories and test-only approval. All 15 text records match; one existing page changed. |
| HTTP / links | PASSED: 30 page responses and 291 link occurrences checked; new destinations match their labels. |
| Rendering / mobile / desktop | PASSED for reconstruction: 12 browser runs, zero page errors, no horizontal overflow at 390/1440 widths, independent screenshots. |
| Keyboard / buyer route | PASSED: native contextual links reachable by Tab; Enter reaches the consultation destination. No real submission. Physical-device and exhaustive WCAG/screen-reader testing not established. |
| Metadata / original content / isolation | PASSED: original article and canonicals preserved; deliberate local noindex controls remain. No policy changes. |
| Schema | PASSED only for no local regression and retained JSON parsing. Production schema/eligibility validation BLOCKED; original schema was not injected into the wrapper. |
| Forms / integrations / production layout / CWV | BLOCKED: absent original source, backend, assets and access. Fixture omissions are not production defects. |
| Provider accessibility | BLOCKED for current confirmation. All 14 registry controls covered across 252 retained records; declaration, diagnostic HTTP, genuine traffic and indexing remain distinct. No genuine bot access or indexing inferred. |
| Owner-dependent work / publication | BLOCKED: current owner facts, named-person/project rights, exact publishing approval and production access absent. |
| Visibility / commercial outcomes | BLOCKED: no authorized comparable follow-up measurements or enquiry data. |

Reproduce with the local server running:

```powershell
node experiments/assessment-43-acceptance/results/validation/check.mjs
node experiments/assessment-43-acceptance/results/validation/supplement.mjs
```

No Prism code changed, so a Prism build/full application regression run was not used as a substitute for website acceptance. Final `git diff HEAD --stat` is empty; only this new experiment directory is untracked. Rollback is the precise baseline-file replacement documented in the implementation handoff, not executed against the accepted candidate.

## Delivery estimate

The implementer recorded approximately five minutes of autonomous execution; the independent session's recorded automated checks ran from 02:46:35 to 02:47:58 UTC, with its report completed at 02:49:02 UTC. Inspection began before its automated timestamp, so those timestamps are not a complete labor measurement. These sessions occurred December 31, 2026 in America/Chicago. Setup, orchestration and final reporting are additional time.

For delivery planning, the independent validator estimates **3–4 hours** for the bounded single-page work including inspection, implementation, independent validation and handoff. Confirmed operational clarification would add roughly **1–2 hours**, plus owner response time. This is compatible with the generated **4–6.5-hour** provisional selected batch, but the second task was not completed here. Production-ready delivery cannot be promised until CMS/source access, factual/rights approval and production checks are available. The implementer's narrower 2–3-hour technical-transfer estimate was conditional and was not independently established as total production delivery time.

## Generated-prompt shortcomings

1. **Selected-scope representation is inconsistent.** Consolidated scope recommends opportunities 1 and 3 but includes task indexes `[2,1]` in a batch while opportunity 2 is deferred. The agent respected explicit recommended IDs; index-based consumers could allocate optional work incorrectly. Use explicit task IDs consistently and exclude deferred tasks from execution batches.
2. **Destination naming is ambiguous.** Process instructions say “services hub” while affected pages name `/` and consultation; `/services` is also retained. Require an exact destination and clarify whether home or services is intended before executing that gated task.
3. **Owner-gated work is mixed with executable work.** The prompt correctly requires confirmation, but does not supply it. Partial completion must stay visible; a consolidated plan must not be reported wholly complete when only the retained-fact intervention can run.
4. **Generic buyer criteria can exceed source support.** The case-study task asks for a documented planning and approval process even though sources establish planning inputs rather than a general approval sequence. The agent correctly declined to invent one. Acceptance should test only the process claims actually supported and approved.
5. **Live and local checks need separate verdicts.** Current documentation, original live passages, real forms, trusted bot logs and indexing cannot be established offline. The prompt allows blocked states, but an explicit split between local patch acceptance, owner-dependent completion, production release and later visibility measurement would prevent overstatement.
6. **Repetition makes priority harder to read.** Repeated generic acceptance paragraphs and broad mandatory provider coverage create a large reporting burden for one bounded edit. Preserve mandatory inspection while making shared checks once, clearly tying exceptions and blocked dependencies to finding IDs. The 252-row matrix is coverage evidence, not 252 current verification passes.
7. **Estimated effort remains conditional.** The provisional batch estimate precedes platform access and factual approvals. Request a revised estimate after source/CMS inspection and distinguish active delivery effort from owner/access waiting time. Do not use rapid agent runtime as the service delivery estimate.

These are observed acceptance-test findings. No generator, scope model, UI, architecture or Prism source was changed to address them in this test.
