# Review brief: W9, the stage-2 checks reported once on a Dex copy (docaxioms, branch w9-dex-reports, round 4)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w9-dex-reports on top of main c104868; the working tree is the commit and will not change while you read. No code changed in W9.

Round 3 (research/design/pi-w9-3.md, research/design/gemini-w9-3.md): Gemini found nothing; Pi found two P1s. What changed in round 4:
- The acceptance claim. Rounds 1–3 each found message texts the record neither showed nor named, because the record had claimed more than W9 asks. W9 (research/design/modes-impl.md, the W9 paragraph) asks that each new check report once on a real project; that is now the unit, and all 13 rows did. Each message is held by the unit tests; the many messages made up here are extra data, said not to be exhaustive. Do not report a message missing from the extra data.
- Point 6, restated: whenever a setting changed, the same-batch list names every base file the batch changed (W4's decision not to narrow it by setting, research/design/modes-impl.md W4); in a first onboarding init's core settings count, and on Dex `log` alone would too; in an onboarding the list would hold thousands of paths; the option offered is a cap.
- Pi's P3s: the excerpt's header, a duplicate block dropped, what is not excerpted, the wiring wording, a bare cross-reference.

Read: research/design/dex-w9-record.md, research/design/dex-w9-outputs.md, the W9 note in research/design/modes-impl.md, and the code each claim rests on.

## Decided (not findings)
- The base is `init` plus a light onboarding Claude made, not an agent run (W20 does the agent runs).
- No code changes in W9; the six points are report data under AD-7.
- The acceptance unit is the one above.

## What to look for
- A claim in the record or the note that the excerpt does not support, or that the code says cannot be so.
- One of the 13 rows not shown reported.
- Whether the six points are stated rightly.

List all findings in one pass.

## Severity and output
- P0: data loss or security.
- P1: a wrong claim the owner would act on, or one of the 13 rows said reported and not.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
