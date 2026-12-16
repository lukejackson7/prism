# Saved research accuracy review

Reviewed operation `f4dbba5b-4331-4155-88e0-99058f7f413c`, lawn care in Austin, Texas, on December 16, 2026. Used the complete local export: eight businesses, ten successful shared AI answers (response IDs 172–181), 86 saved pages and 77 business assessments. No new provider requests or website crawls were made.

The existing worker, authorization, reservation accounting, saved responses, diagnostic exports and recovery paths remain in place. Interpretation is recalculated from saved evidence. Validation opens the production database read-only and works on an isolated backup. It checks that the source operation and provider ledger are unchanged.

## Verification corrections

| Business | Before | Corrected assessment |
|---|---|---|
| ATX Lawn Co. — atxlawnco.com | Rejected for material identity conflict | Identity, lawn services and Austin relevance independently supported. The saved assessment says “a page-scope distinction, not a different identity”; negation must not become a conflict. `/services` describes residential work and explicitly links commercial services. `/commercial` documents grounds maintenance, seasonal cleanup, commercial quote terms and bounded Austin coverage. These are compatible service scopes. |
| House to House Lawncare | Identity evidence rejected; targeted crawl found no new evidence | Recovered **House To House Lawn Care** from repeated official `companyName` fields corroborated by homepage and service-page titles. Mowing and South Austin coverage are separately supported. Body extraction omitting a logo name does not negate corroborated metadata. |
| Lawn-Mat Lawn Care Services | Unresolved crawl and missing analysis | Remains unresolved. Audit 205 has no saved pages. Identity, services and geography cannot be reconstructed. No visibility denominator or outreach proposal. |
| Just Right Lawns, ATX Lawn, Grass Works, 50K, Top Choice | Verified | Remain verified. Operational details and service boundaries needing owner confirmation remain visible; verification does not certify every website statement. |

House to House's `/everything-else` refers sprinkler repair to Clyde Combs / Combs Property Maintenance and names Real Green Pest & Lawn for treatments. Those are excluded from its own services. Its separate statement about using an organically based fertilizer remains supported. Fence construction retains its **January only** constraint. Referral filtering applies to the actual service passage, so another sentence referring work elsewhere does not erase the business's own mowing claim.

## Manual review of all ten answers

S = shortlist inclusion, D = direct recommendation, N = neutral mention, A = absent. Recommendations aggregate D + S. Citations are tracked separately and never establish a recommendation. A directory-backed shortlist is still a shortlist; its factual quality is a separate verification question.

| Response | Just Right | ATX Co. | ATX Lawn | Grass Works | 50K | House to House | Lawn-Mat | Top Choice |
|---|---|---|---|---|---|---|---|---|
| 172 | A | A | S | S | A | A | A | A |
| 173 | A | S | S | S | A | A | A | A |
| 174 | A | A | N | N | A | A | A | A |
| 175 | A | A | S | S | S | A | A | A |
| 176 | A | A | A | A | A | A | A | A |
| 177 | A | A | A | N | A | A | A | N |
| 178 | S | A | A | A | S | A | A | A |
| 179 | A | N | A | A | A | A | A | A |
| 180 | A | A | S | D | A | A | A | A |
| 181 | A | A | N | A | A | A | A | A |

Each row was checked against the entire answer, including its introduction, table, headings and conclusion:

- **172:** “providers worth comparing” and “research shortlist” establish inclusion. The ranking/endorsement disclaimer does not remove shortlist membership. Previously both relevant rows were uncertain.
- **173:** “providers to consider” applies to the table. ATX Lawn Co. and ATX Lawn have separate names, contacts and official domains. Neither should inherit the other's passage.
- **174:** The service comparison and quick takeaway describe what the businesses list. They do not explicitly recommend hiring them. Previously neutral rows were uncertain.
- **175:** The answer explicitly calls itself a “starting list.” All three target rows are shortlist inclusions. 50K is identifiable without the legal LLC suffix. Previously all three were uncertain.
- **176:** The process table and concluding best matches name other providers. None of these eight businesses appears.
- **177:** A fact table of advertised estimates. Grass Works resolves through its official row link; Top Choice has an estimate entry. Both are neutral, previously uncertain. The table does not recommend hiring either business.
- **178:** The heading explicitly says lawn-care shortlist. Just Right and 50K are included through directory listings. Previously both were uncertain solely despite clear shortlist context.
- **179:** ATX Lawn Co. provides examples of included work, costs and cancellation. It is neutral. ATX Lawn at atxlawn.com is absent; its previous recommendation was a false identity inheritance.
- **180:** The conclusion says to start with Hess Lawns and Grass Works: a direct recommendation. It separately includes ATX Lawn among businesses to compare for a home. The shortened Grass Works name resolves through its full identity elsewhere in the answer.
- **181:** A public-contact table. ATX Lawn is a neutral contact mention, previously uncertain. The instructions for comparing quotes do not endorse every contact.

None of these passages contains a negative recommendation of the eight targets. Negative recommendations, conflicting positive/negative passages, unresolved shared aliases, source-only references and bare URLs have separate regression coverage. The absence of uncertain attributions in this reviewed sample does not remove uncertainty support elsewhere. Lawn-Mat's A entries describe only answer text, not eligibility or measured zero visibility.

## Recalculated visibility and competitor comparison

| Business | Before recommendations / classifiable answers | Before uncertain | After recommendations / classifiable answers | After mentions / citations |
|---|---:|---:|---:|---:|
| Just Right Lawns | 0 / 9 | 1 | 1 / 10 | 1 / 0 |
| ATX Lawn Co. | Unmeasured | 0 | 1 / 10 | 2 / 2 |
| ATX Lawn | 3 / 6 | 4 | 4 / 10 | 6 / 6 |
| Grass Works Lawn Care | 1 / 5 | 5 | 4 / 10 | 6 / 6 |
| 50K Professional Lawn Services LLC | 0 / 8 | 2 | 2 / 10 | 2 / 1 |
| House to House Lawncare | Unmeasured | 0 | 0 / 10 | 0 / 0 |
| Top Choice Lawn Care | 0 / 9 | 1 | 0 / 10 | 1 / 1 |
| Lawn-Mat | Unmeasured | 0 | Unmeasured | Unavailable |

Verified and measured counts both rise from five to seven; unresolved businesses fall from three to one. ATX Lawn and Grass Works tie at 4/10, followed by 50K at 2/10. The recovered ATX Lawn Co. is 1/10, rather than lending its pricing example to ATX Lawn. These are ten saved API samples, not market share or evidence that content differences caused selection. Historical questions and provider configurations are preserved.

Competitor evidence is recalculated offline using saved official sites. Incomplete coverage fragments and navigation-only “related services” lists are excluded as advantages. Non-geographic comparisons require shared service evidence. The export contains 20 grounded comparison records; these are observed content differences, not 20 proven competitive advantages. For example, Grass Works' saved service-area page explicitly names Austin subdivisions and nearby cities, while ATX Lawn's contact text ends at “and surrounding.” This supports a coverage-clarity comparison. It does not prove why the AI selected either provider.

## Revised commercial decisions and concrete scopes

| Business | Revised decision and business-specific rationale | Page work and limits |
|---|---|---|
| Just Right Lawns | Potential bounded project: distinct mowing, treatment and pet-waste markets create a real service-routing question. | One combined service/coverage project across `/areas-we-service`, `/services/lawn-care`, `/contact`, `/services/pet-waste-removal`. Build an owner-approved service-by-city matrix; clarify same-day versus treatment-program claims. Do not sell a founding-year or phone-label discrepancy as an AEO engagement. |
| House to House | Potential bounded project: South Austin map coverage needs an accessible address-check method; named landscaping pages contain little decision-support text. | Keep the homepage map and add an owner-confirmed address-check route. On `/landscaping/designed-and-installed` and `/landscaping/walkways`, draft scope, exclusions and estimate steps. Lawn-care questions support the coverage inquiry; landscaping pages need a separate specialty baseline before visibility claims. |
| ATX Lawn | Potential bounded project: visitors cannot tell whether named Northwest Austin neighborhoods are examples or the complete service boundary. | Complete `/contact` with owner-confirmed limits and a way to check an address. The relevant saved comparison question is response 179. Use Grass Works' explicit coverage text as an observed difference, not a ranking explanation. Footer metadata is maintenance. |
| 50K | Potential scope-clarity project: published tree-trimming heights and cleanup inclusions differ. | Combine `/yard-clean-up-service.html` and `/tree-and-shrub-service.html`; confirm equipment-dependent limits with operations, then publish matching inclusions, exclusions and FAQ wording. General lawn-care comparison evidence is provisional; establish tree-service questions before claiming specialty improvement. Central versus South Austin emphasis alone is not a qualifying project. |
| Grass Works | Validate customer demand before outreach. The questionable expansion names Temple and Waco, while the saved questions concern Austin. | Provisional city-by-city coverage check on `/maintenance/commercial-landscape-services/` and `/service-area/`. Do not turn a distant-market uncertainty into an observed Austin visibility weakness. Its prior automatic monitoring-pilot recommendation is removed. |
| Top Choice | Validate customer demand before outreach. The product page is unclear about sourcing versus installation, but the saved lawn-care questions do not establish demand for that change. | Provisional `/landscaping-products/` purpose, title and scope edits after owner confirmation. Collect product/service intent evidence first. Its neutral estimate mention is not a negative recommendation. |
| ATX Lawn Co. | No supported AEO proposal yet. Residential/commercial pages are compatible and the business already appears in the shortlist. | Rating/guarantee claims may merit owner fact checking, but the evidence does not establish an AEO project or justify outreach. |
| Lawn-Mat | No supported proposal. | Recover the crawling failure or inspect official evidence manually before qualification. |

Projects retain exact source URLs and excerpts, owner requirements, draft implementation materials and related saved question IDs. Overlapping page work is combined. The initial-scope interface displays the materials and validation steps. Owner approval, published-page inspection, consistent service facts and recorded publication dates determine implementation completion. Any visibility assessment must repeat the exact baseline question/provider/model/channel/configuration and disclose variation; improved visibility is not a completion criterion.

**Recurring service is not justified for any of these eight businesses from this one sample.** Five businesses previously received automatic monitoring-pilot recommendations. After a useful initial project and repeated comparable samples, an owner may choose separately authorized monitoring; continued optimization requires new actionable evidence.

## Future customer questions and presentation

New requested-market cohorts generate a shared set covering hiring, price drivers and quote inputs, local boundaries, basic versus full-service scope, verified specialties, expertise and scheduling. Every question carries its actual service, intent and location. Specialty questions come only from supported service categories relevant to the requested industry. Scoring checks each business's verified offerings and current chosen scope; an irrigation question cannot penalize a mowing-only business. Shared answers remain shared, empty historical cohorts are not dispatched, and equivalent prompts are deduplicated for new campaigns. Existing prompts, paid answers and historical dimensions are retained for matching comparisons; new questions start new baselines.

Business headers use concise, deduplicated service labels while keeping the original claims and excerpts in evidence. The overview synthesizes scope, visibility and commercial fit; detailed changes and draft materials remain in Optimization. It no longer repeats the executive-assessment block above the same summary.

## Reproduce and inspect

Run `node --import tsx scripts/validate-research-export.mts`. It asserts the reviewed 80 business/answer pairs, seven corrected verification outcomes, referral exclusions, unresolved Lawn-Mat, unchanged source operation/provider ledger and zero external requests. It writes an isolated database and:

- `full-research.json`: complete saved evidence and corrected interpretation;
- `passage-review.json`: all ten review rationales, 80 classifications and supporting excerpts;
- `corrections.json`: eight before/after metric records, verification, commercial decisions and page projects;
- `validation.json`: counts, costs and preservation checks.

The final review artifacts are under `tmp/export-regression-1797444815707`. The before values were captured before code changes in `tmp/export-regression-1797443137342` and recorded in `scripts/saved-answer-review.ts`. Artifacts are intentionally local and ignored by Git; the manual expectations and this report are versioned. The source authorization remains $0.50, committed reservations $0.270641 and remaining authorization $0.229359. Provider-reported charges remain unavailable. No saved responses, authorization or reservations were reset.

Validation passed: `npm test` (85 tests, zero failures), `npm run build`, the saved-operation validator (80 reviewed passage pairs, zero external requests), and `git diff --check`. The suite includes recovery, spending authorization, exports, diagnostics and the new accuracy regressions. Local test/build logs are `tmp/intelligence-accuracy-tests.log` and `tmp/intelligence-accuracy-build.log`. Remaining limitations are the failed Lawn-Mat crawl, owner-unconfirmed operational details, no independent workmanship verification, unverified external listings, and a small single saved sample.
