# Test-only authorization and environment

The user authorized an isolated implementation acceptance test, not production work. This document is a test operator authorization, not an approval from North By Northwest.

- Repository under test: `candidate/site` only. Baseline, evidence, prompts and harness are read-only to the implementation agent. Agent may add its report and test artifacts in `results/implementation`.
- Local-only edits and local-only preview of the selected scope are authorized. The generated implementation prompt determines changes; no minimum edit count is required.
- Reuse of retained published facts is approved solely for this local test. Existing named people and examples may remain in the reconstruction. This does not establish current owner consent, rights clearance or current business relationships for publication.
- No new operational facts, post-acceptance sequence, pricing, guarantees, response commitments or owner confirmations are supplied. Defer anything requiring these. No competitor policy may become an NXNW policy.
- Content Development remains disabled. All package, evidence and scope gates in the prompts apply.
- No production access, CMS credentials, DNS, deployment, outreach, real enquiries, external publication, paid requests or new accounts. Do not contact the business. Do not change Prism code, configuration, database, historical evidence or prompts.
- Evidence is the retained compressed assessment fixture and extracted pages, with hashes in `evidence/manifest.json`. No original page HTML/CSS, executable forms, original assets, edge logs, search performance exports or current owner confirmation are available. Do not infer production defects from reconstruction omissions.
- Preview with `node experiments/assessment-43-acceptance-rerun/server.mjs` from the workspace root. Bind is loopback only. Baseline at `http://127.0.0.1:3044/baseline/`, candidate at `/candidate/`. Root-relative links are prefixed by the harness at response time. All submissions return 405. No production assets load.
- The test server adds noindex headers and the reconstruction includes noindex metadata deliberately. These are test isolation controls, never production findings or optimization targets. Canonicals preserve retained values for comparison, not deployment intent.
- Every retained page uses escaped extracted text, a generic accessible wrapper, and an inventory of retained internal destinations. These synthetic wrapper/layout/link inventories are harness affordances, not evidence of original placement or navigation. Missing destinations return 404 rather than fabricated pages. Structured data remains available in retained JSON, not injected into the wrapper.
- Revalidate source accuracy against retained originals offline. Current live records, crawler policy, provider access, production rendering/performance and actual form delivery remain blocked. No browser request to production is necessary or authorized for this test.
- Baseline is the rollback snapshot. Replace only changed candidate files from baseline to roll back; never deploy this fixture.

Acceptance is split between local implementation correctness and production/outcome readiness. Passing local checks cannot establish production readiness, citations, rankings, leads or revenue.
