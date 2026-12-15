# Saved verification failure and recovery

Operation `901e2100-5274-404c-94e5-1e3264a9dd6c`, pool care in Austin, Texas. Inspected the local SQLite operation, original paid provider responses, saved website pages, targeted crawl tasks and optimization plans before changing the verification rules. No live provider requests were made.

## Business-specific findings

All nine analyzed identities survived the old grounding code. Identity extraction was not the common failure. Every saved analysis had `eligible=false`.

| Business (prospect ID) | Specific previous rejection | Corrected evidence outcome |
| --- | --- | --- |
| Hill Country Pools (33) | No retained coverage claims; unrelated ownership-generation and date uncertainties vetoed eligibility. Sister-company construction attribution needs review independently. | Relevant cleaning/maintenance and an explicit Austin coverage passage support this market; construction is not needed to establish eligibility. |
| Flow Pool Care (37) | Literal labels dropped four composite service claims. ?greater Austin, Texas? could not match the requested city. Prices, license placeholders and trade-name/legal-name uncertainty vetoed everything. | Grounded specialty services and Greater Austin coverage support the market. Preserve the discovered display name rather than replacing it with the extracted full identity sentence. |
| Bluebonnet Pools (40) | ?Austin, Texas? was absent literally from an excerpt saying ?Austin?; no coverage survived. A credential uncertainty vetoed otherwise supported identity/services. | Saved page explicitly describes providing pool cleaning/repair in Austin; legal-name suffix remains source evidence. |
| Austin Cool Pools (46) | Provider extracted no geographic areas, so the global eligibility boolean failed despite 13 grounded service claims. | Another saved passage explicitly says the business provides swimming pool cleaning and maintenance in Greater Austin. |
| Pool Authority LLC (48) | All 14 area labels were discarded because ?Providing pool service for? did not match the coverage-expression regex. Residential/commercial scope, email and place-spelling uncertainties also vetoed all eligibility. | Explicit Austin coverage and supported pool services establish the requested general market. Do not assert commercial-pool eligibility or correct place spellings automatically. |
| Big Tex Pool Service (60) | ?Servicing Austin, Texas and Surrounding Areas? failed the coverage regex. | The original passage directly supports Austin service coverage. |
| Sullivan?s Pool Service (35) | All nine composite service labels and geographic labels were rejected by literal matching/coverage filtering. | A verbatim weekly pool-service specialty and explicit saved Austin coverage support the market. |
| Austin Pools (61) | Website crawl failed; no website analysis or grounded identity/services/coverage. | Remains ineligible for verified comparison; failed crawling does not block independent market searches. |
| Aqua Clear Pool Care (62) | Six coverage claims and three services survived, but unrelated conflicts vetoed eligibility; ?Austin area? also failed exact market matching. Provider output was truncated. | Supported identity, services and Austin coverage survive independently. Keep the incomplete-analysis limitation. |
| Levity Premium Pool Care (63) | No service labels survived literal grounding; the sole geographic claim lacked explicit coverage; two assessment uncertainties also vetoed eligibility. | Identity supports exploratory matching only. Service/coverage evidence remains unresolved; no recommendation rate or negative visibility inference. |

The saved targeted tasks for all nine analyzed businesses were marked review with ?Targeted website pages did not add sufficient evidence.? The previous adoption condition required strictly more pages; it did not compare useful evidence. Recovery now reuses those already-saved targeted crawls before considering another crawl.

## Corrections

Verification now records independent identity, official-site, service, geography, evidence-quality, conflict, exploratory and commercial outcomes. Normalized service families distinguish specialties, adjacent suppliers and unrelated businesses; unfamiliar categories remain unresolved. Geographic matching handles equivalent metro descriptions for named markets and explicit statewide coverage without assuming that an office address proves a service area. Broader unnamed regional relationships remain unresolved unless the supplied evidence supports coverage.

Grounding compares normalized source passages directly, avoiding JSON newline/quote escaping artifacts. Original provider claims remain in `analysisSource`; verbatim source evidence and normalized classifications remain separate. Unsupported claims continue to be rejected. Nonmaterial assessment uncertainties no longer veto every dimension; material identity/scope contradictions still exclude verified assessment.

Authorized market research creates shared unbranded questions from the operator's industry and market, independent of individual verification. Verified cohorts contain only confirmed businesses. Exploratory observations show positive identity matches separately, never an eligibility denominator or recommendation rate. Market answers and sources remain useful even if zero businesses qualify. Missing or deferred website analysis does not prevent market research within the remaining budget.

Targeted verification merges evidence by content and source URL, retains successful analyses/findings, keeps source versions, and prevents repeated attempts against unchanged evidence. A single useful page can resolve a dimension without increasing page count.

Diagnostic exports now include allowlisted reason arrays and before/after claim/confidence counts while keeping business names, excerpts, contacts and raw responses local.

## Exact-operation recovery

`node --import tsx scripts/inspect-verification.mts` performs offline inspection. Add `--apply` once to save corrected analysis/verification metadata and merged saved targeted evidence, with an original-findings backup under `tmp/verification/`. The script refuses active research jobs and checks that provider accounting, operation history and saved optimization plans are unchanged.

Offline reevaluation supports commercial market relevance for eight businesses, exploratory matching for Levity, and no grounded eligibility for Austin Pools. The existing 31 saved opportunities, reports, provider reservations and research history are preserved. No recommendation rate is created by this recovery.

Restart the backend with the updated code, open this saved operation and use **Continue research**. It reuses completed discovery and saved analyses, evaluates the corrected dimensions, prepares shared market searches and enforces the existing $0.50 authorization and remaining budget before each provider dispatch. Successful paid requests are not repeated.

## Validation

The regression suite includes trade/legal names, metro descriptions, specialties, multiple services, address-only evidence, truncated analyses, unrelated uncertainties, contradicted geography, equal-page-count evidence recovery, positive unresolved mentions, unrelated providers, ten saved businesses with zero verification, and market searches with zero eligible businesses. Tests use an in-memory database and mocked providers. Production TypeScript/Vite build is also required.
