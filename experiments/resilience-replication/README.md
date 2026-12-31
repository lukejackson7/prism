# Isolated Resilience operational replication

The original experiment is read-only input. This directory contains a separate runner and prospective protocol; it is not connected to Prism's production research engine. Paid smoke tests and main execution require new explicit user authorization. The old authorization is not reused.

Preparation and verification require no credentials or paid requests:

```powershell
node --test experiments/resilience-replication/replication.test.mjs
node experiments/resilience-replication/prepare.mjs
```

Preparation is write-once at `output/resilience-replication-v2/`; it freezes code, prompts, corpus, original-file hashes, protocol and quote. Read `PROPOSAL.md`, `PROTOCOL.md` and `quote.json` there before approval. New versions must use a separate output directory; never delete or overwrite an existing run to refresh a quote or reset spending.

After explicit spending authorization, use the exact quote-specific approval command shown in the generated proposal. `--scope smoke` authorizes only the $0.25 compatibility phase; `--scope smoke-and-main` authorizes up to $6 inclusive of smoke, main, null controls and bounded retries. The CLI approval flag records real user approval and is not authority to self-approve. Scope upgrades need explicit user approval and the same quote's validity; journals remain cumulative.

Run smoke first, then main only if all six smoke checks pass and approval includes main. Resume with the same command and output directory. Completed requests are skipped; ambiguous/timeout/crash-intent requests are unavailable, not resent. Failed explicit transient HTTP attempts can be retried at most twice, with at most eight extra attempts per provider. A dead-process lock requires explicit `recover-lock`; live-process locks cannot be displaced. Never run lock recovery concurrently. No provider API idempotency guarantee is assumed.

After observations, create review packets and summaries offline:

```powershell
node experiments/resilience-replication/analysis.mjs review-pack
node experiments/resilience-replication/analysis.mjs summarize
```

Review packets conceal provider/condition labels and retain exact supplied evidence. Fill the structured rubric for every complete response and audit the full prose. A different reviewer must complete required second review. Automated lexical matching never becomes a semantic-support score. Schema-valid but unreviewed answers are explicit pending observations. Summaries are timestamped, preserve missingness bounds and separate provider, comparable pooled, main, identical and smoke observations. Every output remains exploratory because independent question/business breadth is small.

The compatibility smoke tests are paid model calls; local mock tests do not demonstrate live API compatibility. Actual smoke results must not be claimed before authorization and execution.
