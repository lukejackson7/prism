# Final experimental assessment — December 22, 2026

All **144 outstanding required independent semantic reviews are complete**, with adjudications integrated into all 375 primary-reviewed main/control answers. No additional paid requests were made. Separate assistant reviewers audited the concealed-label packets; this is not independent human validation. Three source-scope ambiguities remain explicitly uncertain and their affected scores unavailable. No reviewer disagreement remains pending. The final classification requires 142 second reviews, but all 144 originally flagged packets were reviewed and retained.

The full results, paired denominators, question-cluster intervals, missingness bounds, identical-input controls and evidence trail are in [FINAL-REVIEWED-REPORT.md](output/resilience-replication-v2/FINAL-REVIEWED-REPORT.md). It supersedes the provisional replication interpretation; earlier reports remain preserved. The original stopped pilot and local retrieval benchmark remain separate and unchanged.

**The optimization package does not demonstrate a general improvement beyond identical-input control variability.** This is insufficient evidence of benefit in this experiment, not proof that optimization cannot work.

| Outcome | Final finding | Comparison with identical inputs |
| --- | --- | --- |
| Recommendation frequency | 100% original and optimized in every complete selection pair; change 0 pp. | AC null drift 0; both treatment and null are saturated. |
| Citation quality | Entailed structured-claim/recommendation fraction: OpenAI −0.24 pp, Claude +0.04 pp, Gemini −0.66 pp; comparable-provider change −0.81 pp, interval [−1.93, +0.26]. | Claude null mean absolute drift 1.67 pp, maximum 6.67; OpenAI/Gemini observed drift 0. No quality improvement established. |
| Recommendation position | OpenAI mean position 1.10 → 1.15, slightly later; Claude 1.13 → 1.13; Gemini 1.00 → 1.00. | One AC null pair per provider, drift 0. No position improvement; list order is not live search rank. |
| Factual completeness | Strict all-required-facts accuracy: OpenAI +4.17 pp, Claude −5.56 pp, Gemini 0; comparable-provider change 0. | Phone null drift 0, but main differences concern form answers. No form-specific stochastic control; mixed effects do not establish general improvement. |
| Entity recognition | 100% in both conditions; legal-name extraction also unchanged at 100% in complete entity pairs. | Observed broad-identity null drift 0; no legal-name-specific null. No demonstrated gain. |
| Geographic accuracy | Claude +12.50 pp, interval [0,25]; OpenAI/Gemini 0. Comparable-provider +8.33 pp, interval [0,16.67]. | Available geographic null drift 0. Claude gain comes from one Dallas pair; only Austin/Dallas tested and Gemini Dallas null unavailable. A positive difference above observed zero drift is not reliable statistical separation. |

Citation frequency is distinct from citation quality: Gemini's +2.08 pp valid target-reference change does not establish better entailment. Comparable-provider citation frequency changes +0.69 pp. Unsupported-claim fractions are also mixed: OpenAI +0.39 pp and Gemini +0.93 pp deteriorate; Claude −0.93 pp improves, compared with 7.14 pp mean absolute null drift and 28.57 pp maximum. Uncertain and claimless responses are excluded from that fraction, with raw counts retained. Appropriate uncertainty improves for Claude (+6.25 pp), deteriorates for Gemini (−8.33 pp), and stays unchanged for OpenAI.

The recommendation ceiling is a measurement limit: an original score of 100% cannot improve. Four supplied target pages with explicit service/coverage evidence and two curated competitor passages can make closed-context selection easy. This is a plausible design explanation, not a demonstrated mechanism. Five selection questions and one business provide little independent breadth; repeated answers do not create new businesses. Zero-width ceiling intervals do not establish certainty about other settings.

The local retrieval benchmark tests document/passage ranking using TF-IDF and a fixed synonym map. The generation experiment supplies fixed evidence independently of those rankings and has no search tools. Therefore answer-generation changes cannot establish better retrieval, crawling, indexing or live AI visibility. Raw packages also differ in facts/schema, salience and truncation, so package differences cannot identify the effect of an individual strategy.

| Strategy | Evidence status | Implication within the existing service |
| --- | --- | --- |
| Fact provenance, business/service scope and source alignment | Observed errors directly support specific accuracy/QA needs. Efficacy of a particular corrective implementation is untested. | Validate owner career start versus legal founding, contact-form fields, source attribution, warranty scope and coverage boundaries when supported findings warrant it. |
| Accurate schema and direct answers | Limited exploratory local retrieval support: schema MRR +4.17 pp; answer-format passage hit +8.33 pp. Both intervals include zero and baselines are correlated. | Retain existing evidence-gated options; do not claim isolated recommendation or live-search benefit. |
| Expertise placement | Mixed local metrics; no verified-new-expertise intervention tested. | Retain verified facts; no basis for manufactured credentials or blanket expansion. |
| Metadata expansion and entity-name repetition | Metadata recall −11.11 pp in both baselines; entity expansion has mixed results, including synonym recall −8.33 pp. | Reconsider blanket expansion as an experimental hypothesis; inspect relevance/truncation when justified. This does not establish harm in live search. |
| Service formatting, geographic headings and heading structure | No positive local signal for these tested arms; generation component effects untested. | Inconclusive efficacy; ordinary accuracy and usability work still follows existing requirements. |

Keep **Initial Optimization at $750 one time**, its one-working-day target and methodology 5.0.1. Deliver the existing scoped implementation, mandatory provider-accessibility inspection, delivery ledger and independent validation. Prioritize evidenced defects, preserve correct implementations, and defer unsupported work under current scope rules. Do not add schema, FAQs, repetitive names or content solely because a format is absent. Position the service around documented work and validation; recommendation gains, rankings, traffic, leads, revenue and ROI remain unproven. A one-time correction or this study alone does not justify recurring monitoring.

Production code, package prices/configuration, implementation prompts and methodology were not modified. The frozen package prioritization criteria remain unmet: no recommendation gain, incomplete Gemini paired breadth and deterioration in some secondary endpoints.

Replication accounting remains 400 attempts, $0.51159743 known usage-priced cost and $4.982339 retained reservations, with 17 billing-unknown attempts. Original pilot accounting remains separate: $0.0374693 known and $0.268392 reserved. These are not final invoices. All finalization was offline; the replication mock/analysis suite passed 10/10 and original/frozen evidence hashes were verified.

Audit: [review integration](output/resilience-replication-v2/independent-reviews/INTEGRATION.json), [final analysis and control audit](output/resilience-replication-v2/FINAL-REVIEWED-AUDIT.json), [final evidence manifest](output/resilience-replication-v2/FINAL-REVIEWED-EVIDENCE-MANIFEST.json).
