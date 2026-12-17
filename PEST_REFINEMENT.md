Prism pest-control operation refinement
======================================

Operation `4b28b778-b23e-4b36-ba3e-8a25cb7d6366` researched residential pest
control in Austin, Texas, with a $1.25 authorization. The recorded checkpoint
contained 36 candidates, 20 verified/measured businesses, 14 pitchable prospects
and nine successful shared searches. The ledger committed $0.754946, leaving
$0.495054. Provider-reported charges were unavailable; the committed amount
includes retained reservations and must not be described as invoiced spend.

Why coverage stopped
--------------------

The old supplemental limit was `ceil(requested / 10) + 1`: four passes for a
25-business operation. Runs 345, 354, 364 and 368 exhausted that limit after
initial discovery 337. This was a bounded-pass stop, not exhausted authorization.
One generated question required capabilities no verified business supported;
measurement correctly skipped it before reserving money. Historical questions,
the nine successful answers and their eligibility rules are preserved.

The new bounded limit is `min(8, ceil(requested / 5) + 1)`: six supplemental
passes for 25 businesses. Empty passes advance to another distinct search focus
automatically. Every request still checks its quote, existing commitments and
protected measurement reserve against the original authorization. Saved failed
passes retain their reservations and diagnostics; they are not silently retried.
Idle saved operations do not dispatch new requests merely because code changes.

Question preparation
--------------------

New campaigns evaluate every prepared question against the final verified
cohort before any measurement dispatch. A supported specialty must cover at
least `ceil(cohort / 4)` businesses. Unsupported or narrower questions are
replaced locally with distinct questions of the same purpose. Full coverage
remains six selection and four informational questions, with at least four
general selection questions. Diagnostics retain original questions, supported
business IDs, repair reasons and replacements. Existing per-business eligibility
continues to exclude unsupported specialties from recommendation denominators.

Identity and commercial evidence
--------------------------------

The Bug Master was rejected because the generated identity appended “Pest
Control” to a passage saying “The Bug Master”. Official titles and repeated
company metadata corroborate the shorter literal brand. Recovery now uses that
brand and retains the provider's original claim. Offline recovery increases the
cohort to 21 verified/measured businesses without another request.

Prospects 202 and 214 share the normalized A-Tex Pest Management name but have
different domains (`atexpestmanagement.com` and `atexpest.com`). The latter has
no successful saved website evidence. This is a possible duplicate, not proof
of common ownership. It remains excluded and diagnostic. Independently saved
redirect/canonical evidence or the same domain can establish a confirmed
duplicate for primary-result suppression; neither historical record is deleted.
Sentence-like names such as “Just Call Mayer brings ...” are trimmed to the
literal company label while original aliases and evidence remain available.

Referral, partner-matching and third-party delivery passages do not establish
direct service delivery. Multidisciplinary businesses remain eligible when
first-party evidence establishes the requested service and market; insurance or
real-estate services do not themselves invalidate pest-control coverage.

Commercial planning retains material contact, inquiry, credibility and service
issues ahead of cosmetic maintenance. Location tasks citing other markets are
retained for diagnostics but excluded from Austin commercial priorities. A mixed
Austin/Charlotte task stays secondary until it can be scoped to supported Austin
work. Findings retain confirmed-defect/content-improvement distinctions and
visibility hypotheses; no correction is claimed to cause AI recommendations.

Exports and validation
----------------------

The normal workspace displays qualified businesses. Optional technical
diagnostics show excluded candidates/reasons. Full evidence exports retain all
candidates and histories. See `RESEARCH_EXPORTS.md` for compact schema v2,
content-addressed references, reconstruction and optional gzip archives.

`node --import tsx scripts/replay-pest-research.mts --fixture` replays an isolated
SQLite backup with every external request blocked. `--apply` also backs up the
database before refreshing only local derived evidence/plans on the saved
operation. The script asserts unchanged provider responses, usage/reservations,
request ownership, historical prompt versions, reports and authorization.
`server/src/fixtures/pest-full-research.json.gz` and its SHA-256 manifest are
additive regression evidence; all previous industry fixtures remain unchanged.

`pestReplay.test.ts` covers identity recovery, historical measurement denominators,
cohort preparation, canonical identity, referral roles, market priorities, exact
compact reconstruction and gzip round trips. Existing discovery tests now assert
automatic bounded recovery after an empty pass, without new operator approval.

For this fixture, minified full JSON is 79,753,023 bytes and compact JSON is
41,217,674 bytes (48.3% smaller), with 91,095 shared content records. Lossless
gzip archives are 9,619,995 bytes for full evidence and 8,679,572 bytes for compact
evidence. Round-trip reconstruction compares every field, including diagnostic
events and historical differences, against the captured full export.

Final validation: all 135 regression tests passed with no skips. Standalone
TypeScript checks and the production build passed. Offline replay and application
both recorded zero external calls and unchanged historical financial records.
