# Assessment 43 closed-loop acceptance repeat

This repeats `../assessment-43-acceptance` with template 5.3.3 generated from the same assessment 43 revision 1 / audit 1335 compressed original and the same Initial Optimization configuration with Content Development disabled. The original run remains unchanged. See `ACCEPTANCE-REPORT.md` for results when complete.

The baseline, retained evidence and reconstruction method are unchanged. The only harness differences are the isolated directory and loopback port 3044. No production HTML, assets, CMS, working forms or current owner approvals are supplied. Read `TEST-ONLY-APPROVALS.md` for the exact authorization and limitations.

Run from the workspace root:

```powershell
node experiments/assessment-43-acceptance-rerun/server.mjs
```

Open `http://127.0.0.1:3044/baseline/` and `/candidate/`. The server preserves deliberate noindex isolation, prefixes root-relative links at response time, and rejects submissions with 405. These files must never be deployed.

`setup.mts` reproduces the original test setup in this directory and refuses to overwrite an existing run. `freeze-prompts.mts` records final prompt hashes only while the candidate still matches every baseline hash; it is not an implementation script. Once implementation begins, do not regenerate prompts within the run.

The final implementation and validation sessions start with fresh context. The implementer receives only the generated implementation prompt and environment/authorization instructions; no expected patch, minimum change count or coaching. The validator receives the independent-testing prompt and environment/authorization plus actual resulting files, reopens original evidence, and cannot modify the candidate. See `results/orchestration.json` for provenance.
