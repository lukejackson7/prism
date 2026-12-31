# Interpretation of the local component experiment

The authorized paid campaign concentrates on original versus fully optimized fixtures. It provides no paid one-at-a-time intervention estimates. The earlier offline experiment evaluates all 21 conditions; its complete results, including null and adverse outcomes, are preserved in the campaign's `local-ablations.json` and `LOCAL-REPORT.md`.

These are exploratory results for a small TF-IDF corpus with investigator-authored relevance labels, not model recommendations or production search rankings. All component comparisons below use 12 paired answerable questions; intervals resample questions. The semantic baseline is a declared synonym map, not learned embeddings. The two baselines share questions and documents, so agreement is not independent replication.

| Component | Local evidence, enriched channel | Further investigation |
|---|---|---|
| Schema | Reciprocal-rank improvement +4.2 percentage points in both baselines, exploratory 95% interval 0 to +12.5. Recall and passage hit unchanged. | Candidate for a future repeated, fact-matched model ablation; current interval includes zero. |
| Answer formatting | Passage hit +8.3 points in both baselines, interval 0 to +25.0. Synonym-baseline recall +8.3, interval 0 to +25.0; keyword recall unchanged. | Candidate for further study, including token-length and document-truncation controls. |
| Experience placement | Keyword recall +8.3, interval 0 to +25.0; passage hit -8.3, interval -25.0 to 0. Synonym baseline unchanged. | Mixed signal, lower priority. This repeats existing experience; it does not test verified credentials or new facts. |
| Metadata | Recall -11.1 in both baselines, interval -30.6 to 0. Passage effects differ. | Investigate potential relevance dilution before assuming benefit. |
| Entity consistency | Synonym-baseline recall -8.3, interval -25.0 to 0; passage hit +8.3, interval 0 to +25.0. Keyword passage hit -8.3. | Mixed; investigate attribution and salience. No recommendation benefit established. |
| Service list formatting | Document metrics unchanged; passage hit -8.3 in both baselines, interval -25.0 to 0. | No positive local signal; retain as a reported null/adverse result. |
| Geography heading | No change in reported local metrics. | No positive local signal; geographic question breadth is insufficient. |
| Heading structure | No change in reported local metrics. | No positive local signal. |

The matched full package changes passage hit by +8.3 points (keyword interval -33.3 to +41.7) and +16.7 (synonym interval -16.7 to +50.0), while recall falls 2.8 points in both baselines. Reciprocal rank changes 0.0 points (keyword interval -2.1 to +2.1) and -0.4 (synonym interval -1.2 to 0.0). This is mixed evidence, insufficient to establish improvement of the full package.

No local or controlled-context result establishes live search visibility, traffic, leads or revenue improvements. No component is a confirmed positive effect. The raw original/optimized paid comparison also changes source/schema facts, so it cannot attribute an observed difference solely to presentation or any individual component.
