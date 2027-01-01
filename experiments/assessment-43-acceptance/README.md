# Assessment 43 closed-loop implementation acceptance test

This is an isolated acceptance test of the existing generated implementation and independent-testing prompts. It is not a production implementation or a Prism redesign. Final independent verdict and consolidated findings are in `ACCEPTANCE-REPORT.md`.

The test uses North By Northwest assessment 43, revision 1, audit 1335, with corrected template 5.3.2. The generated prompts are byte-identical to the corrected prompts retained in `output/assessment-43-review`. Initial Optimization is selected; Content Development is disabled. The selected provisional batch was estimated at 4–6.5 hours including inspection, implementation, validation and handoff.

- `TEST-ONLY-APPROVALS.md`: exact local-only authorization, missing approvals and environment limits.
- `evidence/assessment-43.json.gz`: unchanged original retained fixture copy.
- `evidence/retained-pages.json`: 15 extracted pages, not original HTML/CSS.
- `evidence/manifest.json`: source, prompt and baseline hashes.
- `prompts/implementation.md` and `prompts/independent-testing.md`: unmodified generated prompts.
- `baseline/site`: escaped retained-text reconstruction with a generic test wrapper.
- `candidate/site`: autonomous agent's implementation against that reconstruction.
- `results/implementation/REPORT.md`: implementation agent handoff and evidence.
- `results/validation/`: separate independent review and reproducible checks.
- `results/orchestration.json`: session separation and initial repository provenance.
- `results/frozen-candidate.json`: candidate hashes before independent validation.

Run from the workspace root:

```powershell
node experiments/assessment-43-acceptance/server.mjs
```

Then open `http://127.0.0.1:3043/baseline/` and `http://127.0.0.1:3043/candidate/`. Local noindex controls are deliberate; submissions return 405. No production assets or backend are used. Stop with Ctrl+C. The setup script refuses to overwrite an existing run.

The baseline is reconstructed from text, metadata and a synthetic inventory of retained internal destinations. It provides no evidence of original visual layout, original link placement, working forms, crawl policy or production performance. Never deploy these files. Comparison screenshots show only this reconstruction.

The implementation agent and validation agent used separate fresh sessions (`fork_turns: none`). The implementer received the implementation prompt plus environment and authorization only, with no prescribed patch or implementation coaching. The validator received the independent-testing prompt, environment and actual resulting files. The operator corrected a Windows URL-decoding bug in the preview harness, communicated it as an environment correction, and supplied no implementation direction. Validation does not alter the candidate.
