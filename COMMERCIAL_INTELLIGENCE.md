# Commercial intelligence pipeline

Recommendation classification receives the original question and evaluates each identity-bearing passage in its local section. Candidate rows and list entries answering a provider-selection request count as shortlist inclusion. Explicit non-endorsements, source sections, examples, and mentions inside another provider's row remain distinct. Negation, uncertainty, official-domain attribution, known competing identities, and saved human corrections remain enforced. Each automatic result exports its question purpose, matched identities, passage decisions, uncertainty and final conclusion.

Competitor research ranks cited candidates by distinct shared provider-selection responses, excluding uncertain classifications and known directory domains. The worker inspects the top three domains, reuses successful crawls across prospects, and collects up to four linked pages per site using the existing robots, origin, request and timeout safeguards. These free crawls add no provider charges. Any existing paid research continues to use the authorized operation budget and reservation ledger.

Comparisons no longer require a pre-existing prospect opportunity. Independently matched official-site identities can establish purchasing-information differences for written estimates, repair pricing, emergency availability, same-day service and warranties. The rules check relevant service passages against all saved target pages. A gap is explicitly scoped to the inspected pages; it never proves that the business lacks the service or that its entire website lacks the information. Owner confirmation is required before publishing service or pricing claims. The finite comparison rules can be extended as more offline cases are collected; they do not establish AI ranking factors.

Evidence validation retains each finding independently, including multiple findings in one category. Failed excerpts trigger an automatic exact normalized passage search over at most 50 saved same-site pages. Recovered URLs and rejected excerpts remain in `evidenceValidation`; unrelated or approximate text cannot replace the original claim. Partially supported findings retain their verified passages, receive reduced confidence, lose speculative draft materials, and are separated as plausible hypotheses. Unsupported findings remain incomplete research. Planning rebuilds content findings from saved responses so stale findings cannot bypass the current validation.

Qualification separates visibility, evidence completeness, competitive disadvantages, feasible scope and commercial relevance. A supported customer-facing improvement can be ready to pitch even when AI visibility is good. Missing recommendations without a supported defect lead to research further. Completed research with no supported project can justify monitoring; completed research supporting only maintenance can be low priority. Missing or informational-only measurements require investigation. These decisions are provisional sales qualification, with buyer value, access and factual implementation scope still requiring confirmation.

Confirmed implementation opportunities explain observations, comparative evidence, implementation work, customer relevance, completion checks and matched-question measurement. `experimentalAeoStrategies` separately describes unproven visibility hypotheses; `plausibleHypotheses` contains partially supported findings. A recurring monitoring proposal requires independently observed changes across dated samples of the same question, provider, model, channel and configuration. Repeated competitor names within one sample and one-time corrections alone do not justify a subscription. Continued optimization depends on new evidence; neither a subscription nor implementation promises rankings or recommendation increases.

Garage door research uses repair purchasing intent: emergencies, broken springs, opener failures, same-day availability, written estimates, pricing, warranties and provider selection. It does not substitute generic ongoing service plans.

The full local research export includes classification reasoning, comparisons, evidence validation and recovery, scoped opportunities, hypotheses, implementation and monitoring plans, and independent qualification reasoning alongside saved sources and responses. Existing privacy redaction and historical evidence retention remain in place.

## Offline verification

`npm run test:replay` replays `server/src/fixtures/commercial-replay.json` against classification, comparison, qualification, evidence recovery and industry-intent logic. The suite also replays the exact latest full export in `server/src/fixtures/latest-full-research.json.gz`, validated against its SHA-256 manifest. It checks all generated question purposes, the real Markdown answers, semantic service claims, commercial decisions and completion. These saved-response cases make no provider or network requests. A separate worker case injects the real saved emergency answer through mocked provider and crawl transports to prove that up to three external official sites are researched and reused without additional paid analysis. The runner uses an in-memory database and strips provider API credentials. Add anonymized real saved responses to the corpus when investigating new classification failures.

Run `npm test` for all regressions and `npm run build` for TypeScript and production bundling.

## Validation results — December 16, 2026

- Full offline suite: **100 passed, 0 failed** (435 seconds), including one-click 10/25/50-business workflows, spending authorization, shared-request reuse, recovery, restart, verification, reports and exports.
- Final affected regression run: **27 passed, 0 failed**, covering classification, independent comparisons, all four qualification outcomes, finding-level validation and recovery, hypothesis separation, industry intent and complete export reasoning. This run follows the full suite and includes the final scope-separation and strict-identity refinements.
- Standalone `npm run test:replay`: **5 passed, 0 failed**, using the saved JSON corpus and no provider requests.
- `npm run build`: **passed**, including strict TypeScript checking and Vite production bundling.
- `git diff --check`: **passed**.

Windows sandbox restrictions initially blocked tsx's Windows user lookup and esbuild's parent-directory lookup. Validation was rerun successfully outside those filesystem restrictions. No paid provider requests or live prospect research were made. Existing unrelated changes in `.env.example` and `server/src/oneClick.test.ts` were preserved.


## Latest full-export regression ? December 17, 2026

See [LATEST_COMMERCIAL_REGRESSION.md](LATEST_COMMERCIAL_REGRESSION.md) for the reproducible operation, before/after results, score investigation, evidence limits and build provenance. Successful qualification and measurement of the requested businesses is reported separately from additional excluded candidates and incomplete content dimensions. Sales scores expose missing factors and provisional ranges; unavailable buyer evidence is never silently scored as zero.
