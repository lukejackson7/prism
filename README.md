# PRISM

Local agency workspace for market research, prospect screening, evidence-based assessments and client delivery.

Business assessments now connect saved customer questions, service/intent/geographic visibility, grounded competitor passages and website findings to commercial qualification, implementation scopes and conditional monthly monitoring plans. Maintenance is separated from business opportunities; uncertainty and missing external evidence remain explicit. See [actionable intelligence validation](ACTIONABLE_INTELLIGENCE.md) for the actual saved ATX Lawn review, evidence boundaries and reproducible offline checks.

## Start on Windows

Use Node.js 22 LTS with npm. From the repository directory run:

```powershell
npm.cmd ci
npx.cmd playwright install chromium
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run doctor
npm.cmd run dev
```

Open http://127.0.0.1:5173. The Vite server proxies API requests to Express on loopback port 3001. Stop an older development server before restarting. On macOS or Linux use npm and npx without the .cmd suffix. SQLite opens and migrates data/aeo.db on startup. To back up an existing workspace, stop the server and copy the entire data directory before upgrading.

## Operator workflow

Add `OPENAI_API_KEY=your_key` to `.env` and restart PRISM. No model identifiers or prices need to be entered during normal setup. On Research enter industry, geographic market, a target of **10, 25 or 50 businesses** (default 10), and the authorized budget, then click **Run research**. The separate website tab supports an individual business.

Home guides one authorized operation through discovery, website validation and deduplication, automatic market reuse, free crawls, grounded analysis, evidence-based verification, shared customer-intent searches and optimization planning. Businesses with failed audits remain visible alongside successful results. Search responses are shared across eligible businesses rather than paid for per business. The results table ranks supported opportunity evidence and offers **View findings**, **Generate report**, and **Prepare outreach**. Website readiness, observed visibility, confirmed deficiencies and comparable competitor gaps use existing assessment calculations. Commercial value, buyer relevance, qualification and uncertain findings require operator judgment; missing evidence leaves the score provisional.

The budget entered when starting or continuing research is its **sole application spending authorization**. Each additional discovery, website analysis, retry or shared visibility request must fit that operation's remaining budget. SQLite reserves and assigns charges to the operation transactionally, including concurrent requests. Historical expenditure from other operations cannot block new research. **Reservations are estimates, not guaranteed billing limits.** Actual provider charges can exceed them. The Research page records one scope and budget authorization for discovery, evidence analysis and shared visibility searches. Server-owned SQLite jobs continue without a browser. Restart recovery reuses completed work and retains uncertain charges; uncertain requests require review before a replacement is dispatched. Reports remain drafts until reviewed and approved; reports containing uncertain findings require an explicit review acknowledgement before approval and PDF export.

Discovery uses independent OpenAI Responses web search, up to three search tool calls and the configured output limit. Only returned search-source URLs are accepted; official sites are checked through the existing pinned public-network transport. Candidates remain unverified until supported by website evidence; accepting a candidate does not confirm its services or location for scoring. Fewer than the target count may be returned. Equivalent requests are cached per UTC day; failed and interrupted requests are saved without automatic retries, and uncertain charges remain reserved in the shared usage ledger.

Research, Businesses, Reports and Clients are the primary navigation. Markets, campaigns, Discover, Prospects, Auditor, Settings, provider overrides, raw responses, manual entry and CSV imports remain available under **Advanced workspace**. Guided research uses the existing tables, endpoints and services; operation checkpoints and validated discovery candidate sets use the existing settings table, with SQLite research_jobs and research_tasks tables recording execution claims and per-business stages. Website transport protections and local-origin checks remain in place.

Provider request deadlines default to **300 seconds for discovery**, **120 seconds for AI visibility**, and **180 seconds for website evidence analysis**. Override `PRISM_DISCOVERY_TIMEOUT_MS`, `PRISM_VISIBILITY_TIMEOUT_MS`, or `PRISM_ANALYSIS_TIMEOUT_MS` in `.env` (integer milliseconds, 1000?1800000), then restart. These cover response headers and body consumption; an earlier transport timeout is also recorded as `provider_timeout`. Website crawling retains its separate 90-second crawl deadline and per-resource limits. Research starts asynchronously and polling returns immediately, so the API's inbound HTTP and frontend proxy timeouts do not shorten paid provider requests.

Autonomous discovery requests at most ten businesses per batch, deduplicates against saved businesses, and retains successful batches. It uses at most `ceil(target / 10) + 2` batches, within the operation's authorized research budget. Timeouts are never automatically resubmitted: **Continue research** explicitly authorizes a replacement for a saved timed-out discovery, analysis or visibility task. Aborted requests may still have completed or been billed, so their reservations and any saved output remain in the ledger. Successful requests and policy rejections are not repeated. The existing progress panel shows the current provider activity and elapsed seconds.

## Advanced workflow

1. Create a market with its location, services and customer intent. Review its generated prompts and save versions.
2. Review websites in Discover, or enter them directly in Prospects. CSV requires a website column. Use market_id or market_name and pipe-separated service_categories. Verify service and location assignments to establish eligibility.
3. Run a prospect audit. Review the page evidence and crawler limitations. Record qualification and commercial factors in the prospect detail.
4. Create a named measurement campaign from reviewed prompts. Add consumer responses to an entry batch and save together, or select prompts/providers and approve the campaign reservation. Historical campaigns and legacy observations remain separate. Record a search-enabled consumer observation, or configure a provider, review its estimate and approve a market request. Eligible prospects share the result. API and consumer observations retain their source labels. A new UTC day starts a fresh paid-request cache period.
5. Select the business, campaign and executive or comprehensive format in Reports. Set consultant contact information; optionally choose a client reporting period for completed work and baseline comparisons. Create a draft, review its evidence, edit its summary and plan, approve it and download the PDF. The technical-only report uses the Website Readiness Assessment title.
6. Review the outreach draft and follow-up in the prospect record. Convert a won prospect in Clients and select its approved baseline. Record agreed fees, payments, tasks and completed work.

## Configuration

The free website workflow needs no environment variables. The normal paid workflow needs only `OPENAI_API_KEY`. An untouched OpenAI configuration is initialized to `gpt-6-luna` using Responses `web_search`, Standard processing, no reasoning, up to three search tool calls for discovery (one for visibility) and a 4,096 output-token limit. Official prices verified **2026-12-14**: **$0.10 / million input tokens**, **$0.50 / million output tokens**, **$0.01 / web-search call**, plus search-content input tokens. Pricing source, verification date and model/tool documentation are stored with the preset in `server/src/openaiPreset.ts`; active preset provenance is stored in the existing provider table. Sources: [model and web-search support](https://developers.openai.com/api/docs/models/gpt-6-luna), [official pricing](https://developers.openai.com/api/docs/pricing), [web-search contract](https://developers.openai.com/api/docs/guides/tools-web-search). Rates describe Standard short-context processing in USD. Account availability still depends on OpenAI access.

Advanced workspace → Settings supports custom models, prices and other providers. Advanced overrides require confirmed pricing and survive restarts. **Use verified inexpensive OpenAI preset** restores the supplied configuration without changing research authorizations. `DATABASE_PATH` overrides the SQLite file; crawler limits are in Settings. Optional other credentials are `GEMINI_API_KEY`, `PERPLEXITY_API_KEY`, `ANTHROPIC_API_KEY` and `XAI_API_KEY`. `PRISM_CHROMIUM_PATH` selects a compatible Chromium executable for report export.

## Verification

### Evidence analysis and optimization plans

Open saved research and choose **Continue research** to complete its remaining stages through the server worker. Completed crawls, analyses and successful visibility observations are reused. Business identity, services and geographic relevance are verified from source evidence automatically; uncertain businesses retain partial findings while other businesses finish. Manual correction and stage estimates remain available in Advanced research controls.

Next estimate and approve shared visibility searches. Failed requests are excluded from rates; successful answers are reused for eligible businesses. **View optimization plan** shows supported problems, affected pages, source passages, exact proposed work, difficulty, priority, confidence, required client information/access and available implementation drafts. Observed competitors remain unverified and comparisons are hypotheses, not ranking explanations. Executive reports include the leading supported work and draft materials.

Analysis is cached by saved website content and model configuration. It uses no web search tools, reserves a conservative input allowance and 6,144–8,192 output tokens (displayed in the estimate), and records every paid attempt in the existing provider spending ledger. Only the authorized research budget applies; daily, provider and per-request caps are retired. Failed/interrupted attempts retain uncertain charges. Explicit temporary 429 rejections use at most three attempts with Retry-After/backoff; malformed analysis receives at most one cost-accounted repair attempt. Timeouts, unknown 429s and HTTP 5xx responses are not automatically repeated because completion or billing may be uncertain. Tests use fixture responses and never make paid API requests. The analysis request uses the [official Responses JSON format](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses), followed by server-side schema and evidence validation.

```powershell
npm.cmd test
npm.cmd run build
```

Tests use isolated databases, controlled website fixtures and mocked paid requests, including operation approval, budgets, shared searches, partial failures, restart recovery, preset migration and uncertain report review. The production build type-checks the server and client, and writes the client bundle to dist. Run npm start for the API only. The default development command starts both processes. Key availability means only that the backend environment variable is present; no paid connection test is performed.

## Discovery diagnostics

Run `npm.cmd run doctor` before starting research. It loads the project-root `.env` before database/provider initialization, checks key formatting without displaying the key, verifies the active SQLite model/prices/output configuration, initializes required migrations, and launches Playwright Chromium. Existing environment variables take precedence over `.env`; existing provider overrides are preserved. A custom `PORT` is also used by the Vite API proxy. Run development commands from the repository root.

`npm.cmd run doctor -- --live` optionally checks authentication with `GET /v1/models` and model metadata with `GET /v1/models/{model}`. These are non-generation requests. Key presence, authentication, model access and actual web-search execution are reported separately. Doctor never requests generation or web search. `npm.cmd run doctor -- --history` summarizes the five latest saved discovery outputs without displaying their contents. Exit code 1 means at least one failed check; warnings include untested live capabilities and custom configuration that needs verification.

Home displays setup warnings and saved discovery diagnostics: API success, completed search calls, retrieved sources separately from inline citations, raw/parsed/rejected/retained candidates, individual validation reasons, queue insertions, duplicates and estimated usage. Paid answers and available raw Responses output are saved before validation, including failed or empty requests. Inspect them without repeating the API call. Old requests may lack source and rejection details; their saved answer remains available.

Discovery compares normalized source page URLs and accepts directory sources. Public websites follow at most five redirects through the existing DNS-pinned, SSRF-safe transport. Incomplete source checks, missing name matches and unavailable websites retain plausible candidates as unverified for operator review. Unsafe URLs and private redirects remain blocked. No service, location or contact claims become confirmed merely through discovery. Actual services and locations require evidence-based server verification before visibility research.

Unknown billing outcomes are not retried automatically. Authorized research retries explicit temporary rate-limit rejections with bounded backoff. When legitimate results fall short, the worker may make up to two distinct supplemental discovery passes, excluding known websites and previously retrieved sources, when each additional request fits the remaining research budget. No-growth searches stop further discovery. Replacement requests with uncertain billing require explicit review in Advanced controls. Every earlier reservation stays in the operation's budget and shared ledger, including uncertain charges. Up to three search calls and an estimated search-content allowance are reserved for discovery; reservations are estimates, not guaranteed billing caps. A genuinely successful live discovery must be verified separately by an operator-approved paid request, such as roofing contractors in Austin, Texas.

## Autonomous research and recovery

Use **Run research** after entering the industry, geographic scope, business count and authorized expenditure. Creation with `approved: true` saves scope authorization and queues the server job atomically; the browser never advances stages. Discovery output allowances and reservations scale with the selected count. The default target is ten diverse observations per relevant service, shared across verified businesses; POST /api/research/:id/authorize accepts coverage from 4 to 10. Requests are admitted individually against the remaining research budget; completed work is retained when further requests cannot fit. Increase the authorized total and select Continue research to finish remaining work. Original evidence and geographic excerpts remain separate from normalized labels. Office addresses and requested scope do not prove service coverage.

The worker checkpoints discovery, crawling, analysis, verification, shared searches and optimization planning. It finishes complete, partially_complete or paused. The activity panel shows saved events, budgets and grouped exceptions. **Continue research** upgrades a legacy operation or resumes existing work; increase the authorized total to cover unfinished stages. Completed crawls, analyses and campaign answers are retained. Unverified businesses receive a bounded targeted website verification attempt and do not prevent other businesses from being measured.

Unknown billing outcomes remain reserved and require review in Advanced research controls before a replacement request. Temporary rate-limit rejections are retried within authorization; exhausted credits and credentials pause the job. Targeted verification currently covers the official site's relevant service, service-area, contact and about pages. When discovery supplied authority listings, targeted verification also checks up to two retrieved government, BBB or ChamberOfCommerce.com pages, and requires corroboration of the business name and official website before retaining their evidence. Geographic and industry equivalences are deliberately conservative; ambiguous matches remain in the review group. Consumer observations retain separate channel labels from API measurements.

`node --import tsx scripts/ux-smoke.mts` runs a mocked Playwright workflow against an isolated in-memory database, including authorization, refresh, every business tab, materials, outreach and report generation. No real provider calls are made.


### Mocked workflow verification

Run `npm.cmd test` for lifecycle, 10/25/50-business coverage, bounded discovery, legacy correction, budget, malformed-response, duplicate-request and real-process restart checks. Run `npm.cmd run build`, then `node --import tsx scripts/research-workflow-smoke.mts` for the rendered one-click workflow, refresh recovery and all four business workspace tabs. The browser harness uses an in-memory database, blocks external browser traffic and mocks all provider requests; screenshots are written to `tmp/one-click-*.png`. No paid API requests are made.

## Runtime diagnostics and visibility calculations

Research writes allowlisted structured events to SQLite `research_diagnostics`, with the initial application version/commit in `research_runtime_build`. Task timestamps use the existing `research_tasks` records. Provider spans record elapsed time, timeout settings, response IDs, HTTP status, model, usage and error category. Configuration events retain the rates, token allowance and reservation used for each request. Local calculation spans distinguish classification, aggregation, database loading, snapshot generation and optimization planning from provider execution.

The existing Research page offers **Export diagnostics** (JSON) and **Diagnostic summary** (text). Bundles contain operational identifiers, numeric configuration, task history, request accounting, cohort membership, eligibility reasons and visibility inputs. Exports deliberately omit queries, business names, contacts, client data, raw responses, website evidence, headers and credentials; safe generic error descriptions replace arbitrary service messages. Up to 1,200 recent events are exported, with a truncation flag; request summaries and accounting cover all saved attempts. Older operations may lack timings recorded before this update. Exports never write into the source repository, and export or publication failures do not change research state.

GitHub publication is optional and disabled by default. In **Settings**, select a dedicated **private** `owner/repository`, enable publication, and authorize the sanitized-runtime-only scope. Create a fine-grained GitHub token restricted to that repository with **Contents: write**, store it only as `PRISM_DIAGNOSTICS_GITHUB_TOKEN` in the server `.env`, and restart. The browser receives only credential availability, never the credential. Each publication additionally requires an explicit checkbox and button action on the selected research. The server checks repository privacy before creating a uniquely timestamped file and returns its GitHub file URL. The source repository, public repositories, classic tokens, redirects and stale scope approvals are rejected. [GitHub Contents API permission contract](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents).

Visibility uses shared cohort caches and incrementally reuses unchanged response/business classifications. SQLite revision triggers invalidate derived results when observations, analyst corrections or business scope change; ordinary polling reuses unchanged snapshots. Query-plan regression checks cover the campaign/version/provider lookup index. One business's calculation failure is retained as an exception while other results remain available. Recommendation rates use only classifiable recommendations; mention and citation metrics retain their separate completed-observation denominators. Competitor gaps require matching classifiable observations. Assessment groups and findings start collapsed, retain their expansion across polling, and expose full wrapped text and copyable materials.

For the isolated rendered regression after a build: `node --import tsx scripts/runtime-refinements-smoke.mts`. It uses an in-memory fixture, mocks every provider request, blocks external browser traffic, and saves representative desktop/mobile screenshots under ignored `tmp/`.


## Compact research and verification consistency

Research progress now uses a 72px desktop summary in normal document flow. Expand details for activity, exceptions, accounting, shared answers and diagnostic actions. Completion collapses it once; polling preserves the operator's subsequent choice. Blockers and recovery controls remain visible outside the collapsed area. The business workspace leads with discovered facts, supported improvements and proposed implementation work. Visibility shows separate recommendation, mention and website-citation counts, with exploratory matches kept outside verified rates.

Verification version 4 uses one grounded assessment path, including recovery of explicit service-area passages from saved pages. Persisted confirmation and metadata cannot override current unsupported identity, services or geography. Idle snapshots and authorized execution reconcile stale confirmations and cohort membership; visibility and competitor/report consumers also check current evidence directly. Successful provider responses, usage and historical reports are retained. Reports whose former verified measurements no longer qualify require a fresh draft before sharing. Creation commits remain in `research_runtime_build`; each execution/recovery records its commit separately in `research_execution_build`. Older unrecorded execution commits remain unknown.

The readable diagnostic summary includes total duration, requested/discovered/analyzed counts, verified/exploratory/unresolved counts, search completion, each business's numerators and denominators, supported opportunities, expenditure/reservations, explicit unresolved reasons, eligibility warnings and slowest stages. Technical traces remain in sanitized JSON.

After `npm run build`, run `node --import tsx scripts/compact-research-smoke.mts` for compact progress, polling, scrolling, summaries and 1366/1920/390px layout checks. `scripts/runtime-refinements-smoke.mts` additionally stresses full text and materials. Both use in-memory storage, mocked providers and blocked external browser traffic. `scripts/inspect-consistency.mts` reproduces the saved operation's business 16/67 export discrepancy on an offline database copy, verifies unchanged responses/accounting, and writes sanitized evidence under `tmp/compact-research/`. No live requests are made.

Spending migration retains deprecated cap values privately for database compatibility and preserves all accounting history. A durable request-to-operation ledger imports saved ownership once and records new ownership in each reservation transaction. Cached shared results carry no new charge; uncertain attempts keep their reservations, and actual reported charges replace reservations when supplied. Provider authentication, confirmed pricing, connectivity, billing restrictions and bounded authorized retries remain enforced.

Spending authorization, safe ownership migration, partial progress and validation are documented in [SPENDING_AUTHORIZATION.md](SPENDING_AUTHORIZATION.md).

Latest HVAC evidence recovery, dynamic purchasing questions, three-stage commercial proposals and the offline HVAC/plumbing/garage-door replay results are documented in [HVAC_REFINEMENT.md](HVAC_REFINEMENT.md).
