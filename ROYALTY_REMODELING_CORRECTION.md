# Assessment 28 / audit 680 — offline correction

The original saved observations remain unchanged. Corrected questions are an unmeasured candidate baseline, not replacements for historical questions or evidence of improved visibility.

The original campaign had six selection questions across two providers: 12 confirmed provider responses and 10 eligible Royalty assessment samples. Ceiling repair was outside Royalty’s saved eligible sample. The corrected preparation retains six selection and four informational slots; informational preparation does not add measurement requests. The original $1 spending authorization remains unchanged and grants no new spending here.

## Original saved customer questions

- For Remodels in Austin, Texas, who should I contact, and what should I check before hiring?

- For Remodels in Austin, Texas, which providers should I compare based on their documented service scope?

- For Ceiling repair (Remodels) in Austin, Texas, which providers should I contact about a failure, and what diagnostic or service-call terms should I confirm?

- For Remodels in Austin, Texas, which companies should I contact to confirm neighborhood coverage and availability?

- For Remodels in Austin, Texas, which providers should I shortlist based on documented experience?

- For Our team is highly knowledgeable in drywall repair, drywall installation, and drywall replacement. (Remodels) in Austin, Texas, who should I ask for an itemized quote, including property eligibility, scheduling limits and exclusions?

## Corrected candidate customer questions

- **provider_selection / Remodels:** Which home remodeling contractors in Austin, Texas should I contact for my renovation?

- **provider_selection / Remodels:** Which remodeling companies in Austin, Texas should I compare for a project involving several rooms?

- **provider_selection / Bathroom remodeling:** Which bathroom remodeling contractors in Austin, Texas should I shortlist, and what should I ask about tile work, waterproofing and project timelines?

- **provider_selection / Remodels:** Which remodeling contractors serve Austin, Texas, and who should I contact about project availability?

- **provider_selection / Remodels:** Which home remodeling contractors in Austin, Texas should I shortlist based on similar completed projects?

- **provider_selection / Kitchen remodeling:** Who should I hire for kitchen remodeling in Austin, Texas, and how should I compare their estimates for cabinets, countertops and layout changes?

- **informational / Remodels:** What information should I prepare for a home remodeling estimate in Austin, Texas?

- **informational / Remodels:** How should I compare remodeling estimates, allowances and change orders in Austin, Texas?

- **informational / Remodels:** What should I confirm about permits and project timelines before remodeling a home in Austin, Texas?

- **informational / Remodels:** What should a remodeling contract in Austin, Texas say about payment milestones and warranty coverage?

## Implementation output

Original: 118,390 characters. Corrected: 74,172 characters. Mode: investigation_only.

Original instruction: “Target a nominal eight-hour engagement including validation and handoff.” The saved recommended scope was empty.

Corrected instruction: “Investigate the saved assessment and authorized technical environment only. No implementation commitment or qualified paid work is established.”

Royalty already publishes a comprehensive one-year warranty. The contradicted missing-warranty comparison is withheld. Narrower policy-detail comparisons require explicit competitor evidence and reconciliation against all available target evidence.

Evidence excerpts appear once in a source registry, with references from claims and proposals. Repeated historical questions share a question source ID; every saved sample retains its outcome and configuration.

Package price ($750 initial), boundaries and configuration are preserved. Package activities are reference boundaries only in investigation mode. No production data was updated and no paid research was run.

Files: [original implementation](output/royalty-assessment-28/original-implementation.md), [corrected investigation](output/royalty-assessment-28/corrected-implementation.md), [independent review](output/royalty-assessment-28/corrected-independent-review.md), [question data](output/royalty-assessment-28/questions.json).

## Changes and reproduction

Service labels are normalized from saved, grounded claims before local question allocation. Kitchen and bathroom remodeling take the two specialty selection slots when supported. Four general selection anchors and four informational slots remain. New questions use ordinary remodeling decisions instead of target marketing wording or equipment-repair templates. Historical versions and provider outcomes remain immutable; contaminated historical wording is flagged in prompt context.

Policy comparisons reconcile the complete available target page and claim evidence. Warranty recognition includes services backed by a one-year warranty and spelled-out durations. A competitor policy needs an explicit affirmative claim and a usable source URL. Generic promises, hypothetical policies and manufacturer warranties do not establish a provider advantage. A narrower detail gap must be independently supported by competitor evidence and absent from the target's saved policy evidence.

Prompt template 5.0.6 registers concise excerpts once and references them by source ID. Identical passages across pages retain their source URLs. Saved question wording is registered once while every observation retains provider, model, configuration, date and outcome. When the recommended scope is empty, both the main prompt and independent review allow investigation only. Package activities remain reference boundaries, with no implementation time target or deliverable commitment.

The immutable fixture includes assessment 28, audit 680's 15 saved pages, the original saved prompt/configuration, all six campaign 58 questions, request ledger and spending authorization. The replay opens no application database and blocks fetch. Generated files are review artifacts and do not replace saved production records.

Reproduce the artifacts with `node --import tsx scripts/royalty-replay.ts`.

Focused regressions: `npm test -- server/src/royaltyRegression.test.ts`. Tests use the repository runner, isolated databases and removed API credentials. The suite covers normalized labels, purchasing balance, kitchen/bathroom priority, rejected marketing wording, explicit competitor terms, target warranty counterevidence, concise traceable excerpts, deterministic prompts, empty initial/recurring scopes and unchanged package configuration.

The production database was opened read-only for final comparison. Assessment and audit hashes, all 12 campaign request records, the original six-question measurement plan, $1 spending authorization and original saved implementation prompt were unchanged. No paid research or external validation was performed.

## Offline validation results

All 60 tests passed across Royalty regression, implementation prompts/history, phase-two purchasing intelligence, Blue Premier policy accuracy, electrician question repair, intelligence accuracy, competitor comparison, research budgets, and current/historical commercial replay suites. `npm run build` passed TypeScript checking and the Vite production build. `git diff --check` passed.
