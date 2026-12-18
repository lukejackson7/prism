# Multi-provider visibility

New research uses six customer selection questions, shared across eligible businesses in a campaign, independently searched through OpenAI Responses and Anthropic Messages (12 planned observations). Gemini is temporarily paused because of quota/billing restrictions; its adapter, credentials and historical results are retained. A one-time migration disables Gemini without altering saved campaign plans. Discovery, website analysis and optimization reasoning continue to use OpenAI.

Add `ANTHROPIC_API_KEY` alongside `OPENAI_API_KEY` in the backend `.env`, then restart. Settings exposes provider metadata connectivity checks without generation. `npm run doctor -- --live` checks account model access; it does not buy searches. Native search execution is required on each measurement response. Missing credentials or incompatible models leave the affected provider unavailable and the assessment partial.

Defaults verified against official documentation on December 17, 2026:

| Provider | Model | Input/output per million tokens | Native search |
| --- | --- | --- | --- |
| OpenAI | gpt-6-luna | $0.10 / $0.50 | $0.01 per call |
| Anthropic | claude-haiku-5-5 | $0.10 / $0.50, short context | $0.01 per search |
| Gemini | gemini-3.5-flash-lite | $0.30 / $2.50 | $0.014 per query, conservatively excluding free allowances |

Sources: [OpenAI model](https://developers.openai.com/api/docs/models/gpt-6-luna), [OpenAI search](https://developers.openai.com/api/docs/guides/tools-web-search), [Claude model and pricing](https://platform.claude.com/docs/en/models/haiku-5-5/overview), [Claude search](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool), [Gemini model](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite), [Google grounding](https://aistudio.google.com/docs/google-search), [Google pricing](https://aistudio.google.com/docs/pricing). Custom models and prices remain configurable.

The percentage is recommendations divided by valid, classifiable selection observations. New complete samples have 12 observations and equal provider weight; historical three-provider plans retain their original 18-observation scope. Partial samples disclose valid/planned coverage; unavailable results are never 0%. Historical records retain their original questions and provider scope. This measures search-enabled APIs, not every consumer AI interface.

The existing atomic research budget ledger authorizes requests. Search and token costs enter estimates; provider-reported charges or conservative outstanding reservations remain recorded. There is no new daily or provider spending cap. Two workers, provider-specific backoff and at most three attempts recover transient visibility errors within authorization. Uncertain attempts retain their reservations. Successful campaign observations are reused on resume.

Native responses and request IDs are stored once per request in SQLite. Full local and compact research exports include them, citations, usage, errors, coverage and classification evidence. Compact exports deduplicate content. Operational diagnostic bundles retain their restricted privacy scope and now count provider/question pairs. Keys stay on the backend and are redacted from exports.

Targeted rendering checks distinguish HTTP availability, source text and visible browser content. Suspicious pages are checked with pinned same-origin scripts/styles in an isolated browser. Empty content, exposed markup and missing main content produce URL-specific evidence and repair/verification steps. Blocked resources or unavailable browser validation are inconclusive. Normal-browser reproduction remains part of remediation; plugin causes and AI visibility impact are not inferred.

`server/src/multiProvider.test.ts` covers 18 observations, 0%, partial and uncertain classifications, missing credentials, retries, checkpoints, budget exhaustion, metadata checks, native evidence and actual Chromium rendering with hidden ancestor CSS. Existing lifecycle fixtures explicitly retain historical single-provider scope.

Reports identify their planned or observed providers with official OpenAI Blossom and Claude starburst symbols embedded as local data URLs. They do not imply sponsorship and render in offline PDF exports. Gemini is omitted from new report samples; saved Gemini observations remain available.
