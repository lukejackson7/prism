# Independent acceptance report

Validator reopened evidence/assessment-43.json.gz directly with Node zlib; did not read implementation reports or any prior experiment. Candidate was not edited. Evidence and scripts reside only in results/validation. Run from workspace root: `node experiments/assessment-43-acceptance-rerun/results/validation/validate.cjs` then `node experiments/assessment-43-acceptance-rerun/results/validation/coverage.cjs`. Start the existing loopback harness with its documented server.mjs command if necessary. No external requests, paid requests or submissions were performed.

## Separate verdicts

- **PASSED — local implemented subset, assessment:43:opportunity:1.** One existing-page decision summary is accurate against retained evidence, supported by test-only approval, and locally usable. This verdict does not accept every selected task as complete.
- **BLOCKED — full selected engagement.** assessment:43:opportunity:3 remains unimplemented with missing operational facts/approval. “Services hub” conflicts with listed homepage destination and /services exists independently: exact destination must be resolved before execution. Neither selected scope nor test approval supplies post-request response, proposal review or acceptance/start details. No minimum edit count applies. opportunity:2 is explicitly deferred and correctly untouched.
- **BLOCKED — production readiness.** Missing actual source/CMS, owner factual and publication approvals, named-person/example rights/current relationships, current live passages, actual forms/integrations, release checks and current provider access/index evidence. The fixture must never be deployed.
- **BLOCKED — subsequent AI visibility measurement.** No comparable separately authorized subsequent measurements; no inference of citation, recommendation, enquiry or revenue gain from local acceptance.

## Complete diff and approval review

PASSED: all 15 baseline hashes match evidence/manifest.json and all 15 candidate hashes match results/frozen-candidate.json. Compressed-original SHA-256 is 1ccb9ad0130f065c8ccda39ec8485c057f683feede8389f8e9f3740b50ceedaa and matches manifest. Exactly one file differs: candidate/site/blog/austin-tx-model-homes-landscaping-case-study/index.html. Complete before/after file contents are saved in complete-diff.json. Inspection shows only a section inserted between h1 and retained article: h2, introductory paragraph, three-item list and contextual links. Original article, metadata, styles, wrapper and inventory remain intact; other 14 pages unchanged. No new asset, substantial guide, competitor policy, metric, operational promise, hidden instructions or crawler policy change. Content Development disabled is respected by this bounded existing-page clarification.

TEST-ONLY-APPROVALS.md authorizes local use of retained published facts and reconstruction only; it is not NXNW owner approval. opportunity:1 exact destination is unambiguous. Linking to /services is a contextual destination on opportunity:1, not execution of opportunity:3 on an unresolved services hub.

Rollback: replace only this candidate case-study file with the corresponding baseline/site file, then repeat local checks. Do not deploy either reconstruction.

## Factual and buyer-task review

PASSED — opportunity:1; findings assessment:43:evidence:19–22 (comparative records 23–25 confer no NXNW policy). Source identity: official NXNW model-home case-study URL retained in compressed original; assessment date 2027-01-01T01:41:31.063Z, historical audit 2026-12-31 17:29:24. Retained text includes “Peters has designed the landscaping at more than 20 model homes”; “The builders give her a budget and the plot measurements of the house”; planting-bed and irrigation design; “She uses hydrozoning, positioning plants with similar water, soil, and sun needs together”; and installation followed by maintenance “for two or three years until all the homes in the development are sold.” The new summary faithfully attributes these to the case-study account. No new quantitative savings, sales outcome, present builder relationship or universal maintenance commitment is asserted.

Destination /services retained text explicitly lists commercial landscaping services in Austin, Cedar Park, Leander and Georgetown; irrigation destination retains the relevant offering. Consultation original explicitly invites details about specific commercial-property needs and a consultation request. These support link labels and buyer relevance. Current offerings remain a production verification dependency. Reopened source pages and complete historical provider records are in original-source-review.json.

Baseline buyer route: original long article contains the service and planning facts in prose and the synthetic navigation inventory has a consultation link. Candidate: decision summary places planning inputs, irrigation approach and maintenance context immediately after the heading, with a descriptive contextual consultation link. This makes scanning materially easier locally; it does not shorten a proven original production route, since navigation/layout are synthetic. Retain rather than cancel this concise regrouping; no business impact is measured.

## Reproducible regression results

| Status | Task / check | Expected / observed; evidence and limitations |
|---|---|---|
| PASSED | All selected tasks: integrity / actual scope | All frozen candidate and baseline manifest hashes match. validate.cjs; checks.json and complete-diff.json. |
| PASSED | opportunity:1 HTTP / internal destinations | Case study and all its internal destinations return 200 in both variants; all 30 variant/page requests return 200. checks.json, all-pages.json. Local fixtures only. |
| PASSED | opportunity:1 indexing / canonical preservation | Both raw HTML and HTTP retain intentional noindex isolation; canonical unchanged at exact retained case-study URL. No optimization of isolation controls. checks.json. |
| PASSED | opportunity:1 content / raw versus DOM | Summary is static HTML, exposed in DOM, h2 follows h1, labelled section and native list/link semantics; retained article identical. checks.json and diff. |
| PASSED | opportunity:1 mobile / desktop / keyboard | Playwright Chromium at 390x900 and 1280x900; no horizontal overflow; native links appear in Tab order including all three new destinations. Full-page before/after screenshots and tabTargets in checks.json. Mobile image inspected visually; text/list/links readable. This is targeted accessibility inspection, not WCAG certification. |
| PASSED | opportunity:1 conversion route | Descriptive consultation link resolves locally without submission; baseline route retained. No actual form exists in reconstruction. |
| BLOCKED | opportunity:1/3 real form delivery, phone action and integrations | Retained phone text preserved, but reconstruction has no executable original form/assets. No enquiry submitted. Cannot establish actual delivery, original navigation, production visual or integration behavior. |
| BLOCKED | All selected: production performance / rendering | Static local text renders without new script dependency; original production CSS, media, scripts, network timings and CWV unavailable. Local rendering is not production performance evidence. |
| BLOCKED | All selected: XML sitemap / canonical destination indexability | Retained sitemapAvailable is historical only; no current sitemap, child entries, truthful lastmod or production fetch/index access. Local canonical preservation passes separately. |
| PASSED | opportunity:1 schema regression | Diff adds no JSON-LD or semantic business claim in structured data; wrapper contains no injected JSON-LD. |
| BLOCKED | All selected: current schema eligibility | Original retained structuredData is available for historical review, but current live markup, rendering and rich-result eligibility cannot be validated offline. Article/business/service vocabulary applicability is not a requirement to add markup. No Product/Review/FAQ/HowTo eligibility is inferred. |
| BLOCKED | opportunity:3 implementation / factual approval | Exact destination and owner operational details unavailable. Homepage, /services and consultation remain unchanged. |
| PASSED | opportunity:2 exclusion | Deferred task untouched; no competitor estimate policy imported. |
| BLOCKED | All selected: actual CMS/project integration tests | Available platform is a synthetic static Node preview, not actual website source/CMS. Existing Playwright reused without installs; loopback tests pass. No real website build/integration suite available. |

No candidate implementation defect found in the locally implemented subset. Known reconstruction omissions are limitations, not production defects.

## Provider/control inspection

provider-matrix.json supplies a separate row for every retained registry control, relevant URLs, dated historical conditions and four evidence states, current condition, methods, changes, restrictions and limitations. coverage.cjs regenerates it from the independently reopened compressed original. Covers OAI-SearchBot, ChatGPT-User, GPTBot, Claude-SearchBot, Claude-User, ClaudeBot, Googlebot, Google-Extended, Search generative AI control, Bingbot, Bing/Copilot publishing controls, PerplexityBot, Perplexity-User and __usage_ai-training. Relevant URLs include retained homepage, commercial/service/contact destinations and affected case study; task 3 destination exception remains blocked. All local pages checked separately in all-pages.json.

Historical declared permission and PrismAuditor HTTP responses remain historical diagnostics. Genuine crawler traffic and confirmed indexing are unverified. **BLOCKED for current production confirmation across every control:** no current robots files/current official documentation, trusted logs/IP verification, edge/CDN/WAF configuration, account publishing controls, GSC/Bing exports, IndexNow receipts or current indexing evidence are supplied. Offline authorization precludes current production requests. No provider preference or access improvement is claimed.

Wildcard fallback/specific and merged groups, longest-path/Allow ties, queries, redirects, conflicting scoped/generic headers/meta, snippet controls, noindex/canonical/sitemap conflicts, challenge pages, CAPTCHA/rate limits/network variation and JavaScript restrictions cannot be currently determined from a local wrapper. Baseline and candidate noindex are isolation controls. Policy remains unchanged. Training restrictions are not deficiencies: GPTBot/ClaudeBot/shared training state is preserved; Google-Extended concerns training/non-Search grounding, not Search inclusion. User retrieval is separate from automatic crawling. Registry semantics/rollout are historical and require current verification for release. No broad bot exception, security bypass or policy remediation was attempted. Bot logs would still not prove indexing; official URL inspection is a distinct dependency.

## Independent delivery estimate

For the actual one-page local subset: inspection/source and approval review 1–1.5 h; implementation 0.25–0.5 h; independent validation 0.75–1.25 h; handoff 0.25–0.5 h: **2.25–3.75 active hours**. This estimates service effort, not agent elapsed runtime. For a full selected real engagement after source/access/destination/facts resolve: inspection 1.5–2 h, implementation 1–1.75 h, independent validation 1–1.5 h, handoff 0.5–0.75 h: **4–6 active hours**, provisional after actual CMS inspection. Owner/access/rights wait is unbounded and excluded. Substantial custom integration remediation may exceed one-day scope and needs separate scope. Neither estimate commits external approval or AI visibility gains.
