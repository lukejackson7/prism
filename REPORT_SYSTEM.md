# Client report system

The Reports screen creates Executive AI Visibility Assessments, Initial Optimization Proposals and Monthly Performance Reports. Comprehensive diagnostics remain available. Branding, consultant name, contact details, consultant website and USD fees are configured under **Branding and service fees**. Defaults are $750 once and $350 monthly. Each new report stores its own settings; changing defaults does not rewrite saved reports. Draft PDF export and the existing approval/revision checks are retained.

Executive reports lead with recommendation counts and peers from the same classifiable sample. They contain no default pricing, aggregate readiness rating, sales qualification or recurring-service eligibility. Supported website findings supply the proposed improvements without a fixed recommendation count. A comparative hypothesis without a supported website finding does not become project scope. Proposals specify the existing pages, factual approvals, access, work, exclusions, revision allowance and acceptance criteria. They do not promise visibility outcomes.

Monthly reports require an ordered reporting period. Completed work and current observations are restricted to that period. Earlier baseline observations are matched by question, provider, model, configuration, channel and question eligibility; reused or invalid dates do not establish a trend. Peer changes are displayed only when the entire sample matches and both peer denominators are comparable. Missing baselines and partial matches are explicit. Changes are observations, not causal attribution. If the website review predates completed work, the report requests fresh verification before recommending more edits. When no supported work exists, monitoring or pausing implementation is the appropriate next step.

## Why San Antonio showed 100/100

Read-only inspection of the saved One Way assessment (report 8, audit 412) and its 19 comparable businesses confirmed that all 20 had a stored score of 100. This was a denominator effect, not evidence of perfect AEO readiness:

- `audit.ts` scores only six selected checks: HTTP access, title presence, main heading presence, typed structured data presence, business identity metadata and indexing directives.
- Only `Pass` and `Confirmed issue` enter the denominator. Missing headings, absent structured data and unresolved identity can be `Needs review`, so they disappear from the percentage instead of becoming failures.
- Robots rules, sitemaps, contact details, invalid structured-data syntax and business-content opportunities are outside that score. A confirmed finding in another category can coexist with 100.
- These checks mostly establish presence or declared access, not factual accuracy, content usefulness, indexing or likelihood of an AI recommendation.

Across these 20 businesses, inspected pages ranged from 2 to 15 and conclusive scored checks ranged from 7 to 90. The consolidated findings included 1 to 9 categories needing review and 1 to 5 supported content opportunities per business. One Way had 89/89 scored passes, one unresolved scored technical observation, 15 pages, 237 recorded checks, four observations needing review and three supported content findings. None of these imply complete coverage of the website or the market.

The original score, saved findings, research responses and historical snapshots remain intact. New audits add a coverage object without changing the scoring formula. New executive reports show technical passes, pages/recorded checks, unresolved/not-tested checks and supported business-content findings separately. Historic assessments lacking these counts state that counts are unavailable instead of estimating them from a score. Read-only cohort evidence is in `output/pdf/san-antonio-scoring-evidence.json`.

## Fixtures and PDF validation

`server/fixtures/one-way-report.json` is a compact derivative of saved report 8: it retains counts, model observations, source URLs, findings and the three grounded business opportunities. Long answer excerpts and nested diagnostics are omitted from this test copy only. The original database and reports are not modified. The supplied two-page assessment concept was reviewed as design reference, not as instructions or new research evidence.

Run `npx tsx scripts/report-fixtures.ts` to generate HTML and PDF examples under `output/pdf/`. The One Way executive and proposal use saved evidence. Monthly follow-up values, strong visibility, incomplete dental research and plumbing proposal examples are illustrative fixtures, not client history. There is no configured consultant identity in the workspace; the examples state that contact details are not configured.

Standard executive, proposal and monthly examples target two pages. Substantive comparative findings or unusually long consultant notes can flow onto additional pages without hiding or clipping content. Run `python scripts/inspect-report-pdfs.py` with PyMuPDF installed to rasterize each page and check page count, text, hyperlinks and page bounds. Visual inspection remains necessary for layout quality.

## Evidence and implementation refinement

`recommendationQuality.ts` supplies local quality checks at analysis, optimization and report preparation. Repair purchasing templates require verified repair-service context; event quote work uses a service-neutral scope and approval process. Unrelated repair tasks, empty or generic work, invented price amounts and visibility guarantees are rejected before becoming scope. Rejections, original analysis sources and full page evidence remain in internal research. These deterministic checks supplement passage grounding and owner review; they do not establish the truth of an operational claim.

Overlapping quote/price tasks and business-location corrections on shared pages consolidate while retaining distinct supporting passages. Tracking parameters and fragments do not create duplicate source references. Competitive insights describe content benchmarks, scoped uncertainty and an owner-confirmed opportunity; representative business and competitor links replace raw excerpts. Measured recommendation differences remain in the unchanged comparison chart and never establish causation.

Every derived opportunity carries `implementationPlan`: pages, full evidence, exact work and publication steps, CMS access, factual approvals, estimated hours, validation and conditional one-day eligibility. `initialProject.oneDayScope` conservatively checks the combined effort against eight hours; larger scopes must be split before agreeing a $750 day. These estimates assume existing-page editing and require scope/access confirmation. The internal plans and evidence are included in research and diagnostic exports, separate from client PDF cards. Planned-but-unavailable providers remain distinct from providers intentionally excluded from a modern measurement plan; historical unknown scope stays unmeasured.

Run `node --import tsx scripts/refine-saved-reports.ts` to regenerate draft assessments from saved reports 20 (ATX Event Systems), 11 (Lone Star Garage Doors) and 9 (One Way Pest Control). The source SQLite connection is read-only; derived caches use memory, external fetches are blocked, and original report/audit/provider records are fingerprinted before and after. Results, full internal plans and source evidence are under `output/pdf/saved-*`; the validation manifest records zero network requests. `server/src/fixtures/report-refinement.json.gz` retains those saved inputs for repeatable regression tests without the original database. Historical snapshots are preserved; regeneration does not approve client delivery.

Regression commands: `npm test`, `npx tsc --noEmit`, `npm run build`. Tests use the repository's isolated in-memory database runner. The PDF workflow uses saved research and makes no new paid research calls.
