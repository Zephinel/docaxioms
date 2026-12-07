# Review brief: W9, the stage-2 checks reported once on a Dex copy (docaxioms, branch w9-dex-reports, round 2)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w9-dex-reports on top of main c104868; the working tree is the commit and will not change while you read. No code changed in W9.

Round 1 (research/design/pi-w9-1.md, research/design/gemini-w9-1.md) found: the natural log aid is a head change, not an earlier record; `core.version` removed and many message codes not shown; the governance report's core and decision-row sections not shown; the CHANGELOG recommendation without its cost; 14 rows where W2–W8 added 13; the old code's extra row misnamed; the shared hint's fit misstated. What changed in round 2:
- Every message of the 13 rows was made up once more where round 1 had none (an earlier dated record, a deleted log, `core.version` removed, a document there but unread, the four other floor-4 settings, floor 6 by a folder, by `log` and `md-unread`, floor 7's `core.dir` and a same-version pin, floor 8 by `ignore`, the landed-section move, the governance report's core and decision-row sections). The status that only moves forward was not made up; the record says why.
- The CHANGELOG point: how the log check splits, Dex's real layout, and three options with their cost measured on the copy (the `changelog-out` run); the recommendation is now to keep reporting.
- The old code's extra row is the commit pin; the record says probes run after this branch's commits show it too.
- New point 5: an `ignore` entry written as a glob matches nothing and says nothing (it predates W).

Round 1 could not read the outputs outside the repo. research/design/dex-w9-outputs.md (new) is an excerpt of every run the record cites: the rows each run is about, and the per-commit rows of the natural batch.

Read: research/design/dex-w9-record.md (rewritten), research/design/dex-w9-outputs.md, the W9 note in research/design/modes-impl.md, and the code each claim rests on (src/check.mjs, src/floors.mjs, src/governance.mjs, src/onboard.mjs, src/onboarding.md, bin/docaxioms.mjs).

## Decided (not findings)
- The base is `init` plus a light onboarding Claude made, not an agent run; W9 does not ask for a new onboarding (that is W20).
- No code changes in W9. The five points for the owner are report data under AD-7, not fixes in this package.
- Do not propose inferring more than the spec asks (for example detecting an "unreleased" section by its title).

## What to look for
- A claim in the record or the note that the excerpt does not support, or that the code says cannot be so.
- A message of the 13 rows, a section of the governance report, or a case of `--require-base` still not shown, other than the one the record names.
- Whether the five points are stated rightly, and whether the CHANGELOG recommendation is sound.

List all findings in one pass.

## Severity and output
- P0: data loss or security.
- P1: a wrong claim the owner would act on, or a check the record says was reported and was not.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
