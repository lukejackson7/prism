# AEO implementation prompts

Open a saved business assessment under Reports. **Generate Implementation Prompt** appears directly beneath **Download PDF**. Save any assessment edits first. The expandable viewer supports copy, Markdown download, regeneration and saved version selection. Generation is local deterministic template assembly with no network or paid AI requests.

The input is the selected saved assessment revision and the analysis attached to its source audit, not a new crawl or a new paid analysis. Create a new assessment to incorporate newer research. Historical prompts retain their original text; regenerating identical inputs reuses the same saved prompt. A changed assessment revision, selected evidence or template produces a new version. No report approval or PDF behavior is changed.

`server/src/implementationPlaybook.ts` owns the standard methodology, constraints, validation and completion requirements. Publish a new semantic template version when changing it. `server/src/implementationPrompt.ts` independently projects business context and supported tasks, filters unsupported/irrelevant work, and assembles Markdown. Every prompt includes the entire methodology as inspections, never presumed deficiencies. Six hours of conservative task estimates plus at least two hours of inspection/testing/handoff bound the provisional initial scope; larger work, external authority and experiments are deferred.

`implementation_prompts` stores Markdown, template version, content hash, creation time and source report/revision/audit IDs. The table and index are added idempotently at startup. Saved evidence is allowlisted and bounded; raw responses, research logs, CRM notes, consultant notes, contacts and provider configuration are excluded. Text is filtered for instruction payloads and recognizable credentials; URL credentials are rejected and query strings/fragments omitted. Assessment fields remain untrusted data and never grant website access or production approval.

API (existing local workspace origin restrictions apply):

- `GET /api/reports/:id/implementation-prompts`: saved history metadata.
- `POST /api/reports/:id/implementation-prompts` with `{ "revision": 1 }`: generate from server-saved data, rejecting stale revisions.
- `GET /api/reports/:id/implementation-prompts/:promptId`: retrieve an associated version.
- Add `?format=markdown` to download its exact saved Markdown.

Verification: run `npm run build`, then `npm test -- server/src/implementationPrompt.test.ts server/src/implementationPromptUi.test.ts server/src/commercial.test.ts server/src/clientReports.test.ts server/src/reportRefinement.test.ts`. The browser test serves the production build and skips if no build exists.

Tests cover saved event-production, garage-door and pest-control assessments, saved plumbing research, and a landscaping fixture stored as a saved assessment. Browser coverage exercises placement, generation, clipboard, download, regeneration, reload, revision changes and historical selection. Generation tests forbid network access and check that billing records remain unchanged. Existing report/PDF tests cover regression behavior.
