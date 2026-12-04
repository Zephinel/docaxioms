# Review brief: W4, the governance report and the same-batch intersection (docaxioms, branch w4-governance-report, round 15)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report on top of main b7f02cb; the working tree is the commit and will not change while you read. Spec, design scale and what to look for as in research/design/w4-review1.md. The whole W4 diff of src, test and bin is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff.patch; the round-13 and round-14 fixes (with the W4 note and the guide) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff-r13r14fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w4-{1..13}.md and pi-w4-{1..14}.md (codex did not run round 14: usage limit).

## Round 13 and what was done (each fix has a test that fails on cf40f29)
- codex: an invalid setting may have changed, so it counts for sameBatch: the files this batch changed are named beside it even when its own lines are unknown (A6 still keeps its lines out and the report incomplete; the surviving sibling rule of an invalid list is not compared, as invalidSettings reports the whole list).
- codex: the three exemption patterns not set read as "^$" (the checks' default); writing "^$" is no change.
- Pi: a profile that stops naming its decisions file gets its own note; comments, the onboard doc comment and the guide's "nothing can be told" sentence match the code.
- Tests: a budget rule narrowed beside a raised cap, a card moved beside a raised cap, a card cap raised alone with its from.

## Round 14 (Pi only; codex was out of usage) and what was done
- Pi found no P1. An exemption pattern moved from its default "^$" to a real one is looser (from "^$"); an unused helper is gone; the guide says an invalid setting is named beside the same-batch files.

Design decisions you should not reopen unless they are wrong: the same-batch list is not narrowed per setting (round 3), and "looser" is a label in a read-only report, claimed only where membership settles it.

## What to look for
First verify the round-3 fixes and the simpler same-batch design: right, complete, nothing new broken. Then look for new P0/P1. A path named too many times is not a finding unless it makes the report useless in ordinary use; a missing one is. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
