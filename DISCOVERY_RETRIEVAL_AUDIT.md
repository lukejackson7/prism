# Discovery and retrieval audit — December 22, 2026

Audit completed before application changes. The reviewed Resilience replication supplies fixed documents without search. Recommendation frequency is saturated; it establishes neither improved retrieval nor the cause of real-world omissions. See EXPERIMENTAL_RESULTS_FINAL.md and the preserved final reviewed report.

## Existing system

- `intelligenceProviders.ts` preserves raw responses and separates citations from returned sources. OpenAI requests its expanded source list only during discovery, not visibility measurement. Claude search-result blocks and Gemini grounding chunks are available when returned. Search queries and claim-to-citation mappings are not projected into assessments.
- `intelligenceStore.ts` stores native responses, but `evidence()` does not select them and business observations carry only citations and answer text. Full exports retain native responses separately.
- `optimization.ts` already grounds findings, rejects generic optional formats and uses bounded competitor evidence. Accessibility inspection separates declared policy, auditor HTTP, verified crawler traffic and indexing. Those safeguards should be reused.
- Commercial snapshots feed PDF HTML and deterministic implementation/testing prompts. Their current evidence model lacks a retrieval diagnosis. Pricing, scope gates, owner authorization and independent validation already exist.

## Justified bounded change

Project existing native metadata locally into observations, with queries, returned URLs, citation mappings and explicit evidence availability. Request the existing OpenAI source inclusion for visibility too, within the existing tool-call/budget limits. No new endpoint, provider, subscription, experiment, database schema or research phase.

Derive per-response diagnosis: cited target; target URL present in returned sources but not recommended; or retrieval unknown. A returned search result establishes source exposure, not a full page fetch or business-level understanding. Never classify an uncited target as not retrieved. Never claim competitor evidence is stronger from counts, titles, domain types or model citation attachments. Source support remains unassessed without an actual source/claim review. Third-party means a different host, not independent corroboration.

Attach observed website deficiencies and provider-policy restrictions separately from hypotheses about visibility. Preserve question, response ID, URL and saved date. List sampled pages absent from citations as sampled pages, not proven relevant or unretrieved pages. Continue existing task qualification; diagnoses cannot create paid implementation scope automatically.

Render the same bounded evidence in the business assessment, report/PDF HTML and both generated prompts. Legacy reports retain missing-evidence limitations. Revalidate existing findings and prioritize demonstrated access, service/coverage, identity, extractability, links and customer-information defects; third-party work requires attributable evidence and authorization.

## Provider contracts checked

Official documentation checked December 22, 2026: [OpenAI search](https://developers.openai.com/api/docs/guides/tools-web-search), [Claude search](https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool), [Gemini grounding](https://aistudio.google.com/docs/google-search). Queries and sources are conditional metadata. Gemini's current documentation also describes newer response shapes; preserve the existing adapter and support its saved generateContent grounding format, without migrating APIs or re-enabling the paused provider. No compatibility or live access claim follows from offline tests.

## Validation plan

Replay existing commercial fixtures first, then validate the additive projection against provider payloads and saved full research exports with external calls disabled. Test negative conclusions, legacy missingness, source/claim separation and propagation through PDF HTML and prompts. Retain exact fixture hashes and commercial safeguards. No additional paid experiments are justified by the available evidence.

## Implementation and offline results

The bounded projection is implemented in `server/src/retrievalEvidence.ts`. Observations now retain projected native evidence without returning the complete raw payload through the assessment API. OpenAI visibility requests include source metadata within the existing single tool-call limit. Claude and Gemini retain their existing adapters; Gemini remains paused. Full exports also preserve saved provider accessibility observations. No database migration, commercial package change, provider reactivation, paid call or deployment was performed.

The diagnosis flows into the optimization plan/business assessment, a compact PDF addendum and both sanitized implementation/testing prompts. Template version is 5.0.2 so changed generated text has explicit provenance; historical prompt pairs and saved reports are not rewritten. New assessments use the new projection; historical reports without it disclose unavailable evidence when generating prompts. The PDF bounds displayed queries, URLs and saved findings explicitly. Full detail remains in the assessment; prompt projection is explicitly bounded too.

Baseline commercial replay passed **13/13 before application integration**. Subsequent provider/prompt/report checks passed **29/29**, export/report/commercial replay checks **32/32**, and final retrieval-specific checks **6/6**. These suites overlap; do not sum them as independent experiments. Final TypeScript/Vite build and diff whitespace checks passed. Three actual draft PDFs (event production, garage doors and pest control) rendered successfully with a dedicated third-page evidence addendum; text bounds and evidence labels were checked and all three evidence pages visually inspected. Reproduce with `node --import tsx scripts/validate-discovery-report.mts` using an in-memory database; artifacts are under `output/pdf/discovery-validation-*`.

| Historical full-export fixture | Business-answer pairs | Retrieval unknown | Target cited | Native sources / queries available |
| --- | ---: | ---: | ---: | --- |
| Latest | 100 | 92 | 8 | None |
| Roofing | 64 | 61 | 3 | None |
| Plumbing | 117 | 104 | 13 | None |
| Pest | 116 | 102 | 14 | None |
| HVAC | 90 | 79 | 11 | None |
| Electrician | 140 | 117 | 23 | None |
| Total | 627 | 555 | 72 | None |

All six decompressed fixture hashes match their manifests. These are overlapping saved exports and business-answer pairs, not 627 independent searches. None contains native retrieval metadata; it cannot be reconstructed. The 72 cited pairs establish citation presence, not source entailment or complete retrieval history. No historical non-retrieval cause or stronger competitor evidence was verified. The projection also identifies 235 saved website assessment entries with evidence across these exports; these are overlapping candidates, not new validated deficiencies or additional sold deliverables. Existing grounding, relevance and scope checks still decide implementation eligibility.

Mocked provider payloads demonstrate that an uncited target source can be separated from an unknown retrieval history and an uncertain recommendation. A provider quote located verbatim on a saved page is only a quotation screen; semantic support remains unassessed. Tests also verify that adding retrieval hypotheses does not add implementation opportunities, that credential URLs are rejected, and that opaque Gemini grounding redirects do not become attributed business hosts. Mocks do not establish current live API compatibility or improved real-world visibility.

The improvement demonstrated here is more defensible explanation and traceability through existing delivery artifacts, with existing supported commercial outcomes retained. Historical upstream causes remain unresolved, and improved actionability from newly exposed live metadata remains to be evaluated during already-authorized service research. No new paid experiment is proposed. Preserve **$750 Initial Optimization**, the **one-working-day target**, existing subscription definitions, owner authorization, independent validation and evidence-based scope limits.
