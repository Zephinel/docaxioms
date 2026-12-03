# Review brief: W3, the guard against rewriting decisions and logs (docaxioms, branch w3-decision-guard, round 3)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line.

Repo: /Users/rexxin/Development/docaxioms, branch w3-decision-guard on top of main db88092 (a later commit may only add review records). Spec and scope as in research/design/w3-review1.md (its "Spec" section). The whole W3 diff of src and test is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff.patch; the round-2 fixes alone (src, test, the W3 note in research/design/modes-impl.md) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff-r2fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w3-1.md, pi-w3-1.md, codex-w3-2.md, pi-w3-2.md; the round-2 brief research/design/w3-review2.md lists what round 1 changed and what was left.

## Round 2 and what was done (each fix has a test that fails on e2fb659)
- Both reviewers, P1 (a working reference link made into prose read the same): `linkTargetRanges` finds the targets; `withoutLinkTargets(text, ranges, from, to)` takes them out and leaves the mark U+0001 in their place, so `[Map][p]` and the prose `[Map][]` differ. History gate test added.
- Logs: targets are found in the whole log and the head and records are cut from it (a reference in a record finds its definition in the head); blank lines around a part are dropped but not leading spaces (an indented dated heading); base files in `ignore` are skipped; a `log` item that names a file of the base (or of the project) stays that file when deleted; a base log that is a link now is reported.
- Decisions: a decisions file that is a link now is one gate finding; a path that leads outside the repository is not compared; a profile that no longer names a decisions file (or names an invalid one) while the base has rows is one finding `decisions-unset`; a row moved above `landedSection` has its status read as the status check reads it (`statusText` on every row) and must stay valid; the status check says "it has no status cell" for a landed row without one.
- Tests: a real first onboarding (no profile in the base); a missing cell inside a row and at its end, with the widths asserted.
Not acted on: Pi's note that the log aid drops the baseline's notes (it reads only the base tree, not the base profile's settings).

## What to look for
First verify the round-2 fixes: right, complete, nothing new broken (for example: the mark in every caller of `withoutLinkTargets` and in `bareCells`, which splits on blank lines; ranges that cross the cut; `isLink` for a file under a linked folder; `decisions-unset` when the base profile also had none; the cost of `logFiles` with a set of base files). Then look for new P0/P1 anywhere in W3. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
