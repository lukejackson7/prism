# Focused correction of 03adad5

Competitive purchasing reports now identify each provider's saved response, recommendation outcome, mention and website citation independently. Opportunity response IDs identify only the responses that did not recommend the business. Other responses to the same question remain visible as counterevidence, including recommendations and citations. A negative recommendation outcome is no longer described as absence from every saved answer. The internal evidence output and implementation prompt preserve the same distinctions.

The estimate-detail comparison requires explicit itemization or separation of parts-and-labor costs, prices or charges. Itemized scopes, task lists, bundled estimates and parts-and-labor warranties do not establish that pricing detail. Existing target evidence is reconciled using the same rule. Affirmative written quotes and explicitly separate parts/labor prices remain valid evidence.

New purchasing preparation normalizes service whitespace and recognized categories, rejects marketing and generic service labels, and keeps qualified multi-part scopes intact. Ambiguous specialties such as heater repair retain their HVAC or pool context. Recognized electrical, heat-pump and other industry wording is preserved. Historical questions and answers are unchanged.

The compact retrieval registry retains first-party host references before truncating source examples. Regression assertions now inspect structured response records and sample/question references introduced by 03adad5 rather than expecting the older repeated prose format.

## Offline replay

Run `node --import tsx scripts/replay-focused-correction.mts` from the repository root. It uses only committed fixtures, blocks fetch, does not open the application database, verifies fixture hashes, and writes reviewable HTML and a JSON sidecar under `output/focused-correction/`.

| Saved case | Result |
| --- | --- |
| Royalty Remodeling, assessment 28 | Investigation only; contradicted warranty comparison withheld; Research further |
| Blue Premier, assessment 24 / audit 643 | Unsupported comparisons withheld; Research further; one competitive investigation, zero qualified |
| Alamo, audit 79 | Four competitive investigations, zero qualified; provider outcomes remain distinct |
| Strategic Air, audit 650 | Three competitive investigations, zero qualified; sampling gaps remain unknown |
| Resilience, audit 645 | No supported competitive intervention |
| ATX Clima, audit 671 | Three competitive investigations, zero qualified; unsupported geography remains excluded |

Every case retains ten prepared question slots and six selection slots. These are unmeasured candidate questions, not replacement historical measurements. Replay records zero network requests and unchanged fixture hashes. Pricing, package definitions, Content Development boundaries, authorizations and research budgets are unchanged.

## Validation

Full offline regression suite (`npm.cmd test`): 241 passed, zero failed. Final targeted regressions: 15 passed, zero failed. Production build (`npm.cmd run build`): passed. Full-suite results are recorded in `tmp/focused-correction-tests-final.log`; replay evidence is in `output/focused-correction/replay.json`.
