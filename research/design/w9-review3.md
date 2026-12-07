# Review brief: W9, the stage-2 checks reported once on a Dex copy (docaxioms, branch w9-dex-reports, round 3)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w9-dex-reports on top of main c104868; the working tree is the commit and will not change while you read. No code changed in W9.

Round 2 (research/design/pi-w9-2.md, research/design/gemini-w9-2.md) both found one P1: four messages of the decision-row gate were neither shown nor named. What changed in round 3:
- The decision-row gate: a row deleted, the id prefix changed, the file deleted, the `decisions` setting removed, the file a link, all shown; a row moved to a second table is shown not to count as a change.
- "Not reported" now says why the status that is gone cannot be reported (an unread status goes to the landing check), and that the shallow-clone edge case was not produced on the copy (git found no merge base, or proved one) and is held by test/require-base.test.mjs.
- `--require-base` without a remote and with `codeToDocs` not valid; the governance report's invalid-setting note and both first-onboarding forms.
- The paths gate's count with CHANGELOG out of `log` is stated (1, as at the base) and kept in the excerpt.
- Pi's P3s: D-1's text, the `ignore` line without `from`, the shared hint's two exceptions, the note's "only one row differs", the excerpt's header.
- A sixth point for the owner: in a first onboarding, `init`'s own core settings make the same-batch list name every base file the batch changed (src/governance.mjs, the comment above `moved`).

Read: research/design/dex-w9-record.md, research/design/dex-w9-outputs.md (rebuilt), the W9 note in research/design/modes-impl.md, and the code each claim rests on (src/check.mjs, src/decisions.mjs, src/floors.mjs, src/governance.mjs, src/baseline.mjs, bin/docaxioms.mjs, src/onboarding.md).

## Decided (not findings)
- The base is `init` plus a light onboarding Claude made, not an agent run; W9 does not ask for a new onboarding (that is W20).
- No code changes in W9. The six points for the owner are report data under AD-7, not fixes in this package.
- The acceptance unit is every message of the 13 rows, the governance report's sections, the old-row note and `--require-base`; a message no input can produce, or one the copy cannot produce and a test holds, is named with its reason instead.
- Do not propose inferring more than the spec asks.

## What to look for
- A claim in the record or the note that the excerpt does not support, or that the code says cannot be so.
- A message, section or case in the acceptance unit neither shown nor named with its reason.
- Whether the six points are stated rightly, the sixth especially.

List all findings in one pass.

## Severity and output
- P0: data loss or security.
- P1: a wrong claim the owner would act on, or a check the record says was reported and was not.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
