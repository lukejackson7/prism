# AEO Intelligence

Local-first prospecting, technical auditing and reporting workspace for an AEO consulting agency.

## Stack

React + TypeScript + Vite, Material UI, Node + Express, SQLite (`better-sqlite3`), Cheerio and Playwright fallback.

## Run locally

Requirements: Node.js 20+.

```bash
npm install
copy .env.example .env
npm run dev
```

Open http://localhost:5173. The API runs on http://localhost:3001 and initializes `data/aeo.db` automatically. For a production client build use `npm run build`; the server can be started with `npm start`.

## Acceptance flow

1. Open Markets and create a market with service categories and non-branded prompts.
2. Open Prospects and import a CSV. Required columns are `business_name,website`; optional columns include `industry,location,contact_name,contact_email,contact_phone,notes`.
3. Run an audit from a prospect row or directly from Auditor. Audits are limited to 15 same-origin relevant pages by default, use request timeouts and delays, validate redirects, block private-network targets, and honor basic `robots.txt` disallow rules.
4. Inspect the deterministic findings in the Auditor report. Confirmed deficiencies and observations requiring manual review are intentionally distinct. The result is stored in SQLite and linked back to the prospect with technical and opportunity scores.

## Safety and scope

The auditor does not fabricate missing content and does not call paid AI APIs. It stores raw page findings, supporting URLs, crawl limitations and historical audit records. Credentials for future providers belong in backend environment variables only; no authentication, billing, cloud deployment or customer portal is included yet.

CSV export is available from Prospects. Crawler limits can be changed in Settings and are also configurable via `.env` for the initial process startup.
