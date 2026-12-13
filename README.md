# PRISM

Local agency workspace for market research, prospect screening, evidence-based assessments and client delivery.

## Start on Windows

Use Node.js 22 LTS with npm. From the repository directory run:

```powershell
npm.cmd ci
npx.cmd playwright install chromium
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd run dev
```

Open http://127.0.0.1:5173. The Vite server proxies API requests to Express on loopback port 3001. Stop an older development server before restarting. On macOS or Linux use npm and npx without the .cmd suffix. SQLite opens and migrates data/aeo.db on startup. To back up an existing workspace, stop the server and copy the entire data directory before upgrading.

## Analyst workflow

1. Create a market with its location, services and customer intent. Review its generated prompts and save versions.
2. Review websites in Discover, or enter them directly in Prospects. CSV requires a website column. Use market_id or market_name and pipe-separated service_categories. Verify service and location assignments to establish eligibility.
3. Run a prospect audit. Review the page evidence and crawler limitations. Record qualification and commercial factors in the prospect detail.
4. Create a named measurement campaign from reviewed prompts. Add consumer responses to an entry batch and save together, or select prompts/providers and approve the campaign reservation. Historical campaigns and legacy observations remain separate. Record a search-enabled consumer observation, or configure a provider, review its estimate and approve a market request. Eligible prospects share the result. API and consumer observations retain their source labels. A new UTC day starts a fresh paid-request cache period.
5. Select the business, campaign and executive or comprehensive format in Reports. Set consultant contact information; optionally choose a client reporting period for completed work and baseline comparisons. Create a draft, review its evidence, edit its summary and plan, approve it and download the PDF. The technical-only report uses the Website Readiness Assessment title.
6. Review the outreach draft and follow-up in the prospect record. Convert a won prospect in Clients and select its approved baseline. Record agreed fees, payments, tasks and completed work.

## Configuration

The free workflow needs no environment variables. DATABASE_PATH overrides the SQLite file. Set crawler limits in Settings. For paid measurements set the applicable backend key in .env and restart: OPENAI_API_KEY, GEMINI_API_KEY, PERPLEXITY_API_KEY, ANTHROPIC_API_KEY or XAI_API_KEY. In Markets enter the exact enabled model and its current token and search prices. Confirm the entered pricing before enabling each provider. Review the per-request reservation and daily cap (initially $2). Provider invoices determine actual charges. Timeouts can leave uncertain charges reserved. A compatible custom Chromium executable for report export may be selected with PRISM_CHROMIUM_PATH.

## Verification

```powershell
npm.cmd test
npm.cmd run build
```

Tests use isolated databases, controlled website fixtures and mocked paid requests. The production build type-checks the server and client, and writes the client bundle to dist. Run npm start for the API only. The default development command starts both processes.
