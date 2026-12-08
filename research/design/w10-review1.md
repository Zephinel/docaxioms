# Review brief: W10, the profile's `autonomy` key (docaxioms, branch w10-autonomy, round 1)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w10-autonomy on top of main 0a0d8d2; the working tree is the commit and will not change while you read. The change is `git diff main` (3 source files, 3 test files, the W10 note).

Spec: the W10 paragraph in research/design/modes-impl.md, which implements in full mode-agreed §8 "profile" (research/design/mode-agreed.md) and the first item of balanced-agreed §1 (research/design/balanced-agreed.md). Where they conflict the order is principle-agreed, balanced-agreed, mode-agreed (modes-impl.md head); balanced-agreed adds `balanced` to mode-agreed's two values.

Read: src/profile.mjs, src/relaxations.mjs (`differences()` and what reads it: `recorded()`, N in src/check.mjs, src/governance.mjs), src/governance.mjs (`DEFAULTS`, `unchanged`, `looserThanTemplate`), the new tests in test/check.test.mjs, test/onboard.test.mjs, test/governance.test.mjs, and every other reader of `SCHEMA`, `invalidSettings()` and `notCompared()`.

## Decided (not findings)
- W10 only adds the key, its validation and its line in `differences()`. What a mode does (By column, gates, floors, the must-ask list, init's menu) is W11–W15; GUIDE, README and template text is W14 and W17. Do not report those as missing.
- Under every mode N is still an aid at this stage (W13 makes it a gate).
- `direct` is never a difference, whatever the template holds: it lets the agent decide nothing more.
- An invalid `autonomy` is an invalid setting (A6): dropped, reported, and it leaves the comparison with the template unknown, as for any compared setting.

## What to look for
- A value that is accepted or rejected wrongly, or a path by which a misspelt value is read as a mode.
- A reader of the profile or of `differences()` whose result is now wrong (onboard's pending and recorded lines, N, the governance report's lines and first-onboarding lines, the floors, `invalidSettings`).
- Something the spec paragraphs ask for that is not done.
- A test that would pass on the old code or does not hold what its name says.

List all findings in one pass.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, or a reader giving a wrong result.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
