# Review brief: W4, the governance report and the same-batch intersection (docaxioms, branch w4-governance-report, round 5)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report on top of main b7f02cb; the working tree is the commit and will not change while you read. Spec, design scale and what to look for as in research/design/w4-review1.md. The whole W4 diff of src, test and bin is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff.patch; the round-4 fixes alone (with the W4 note and the guide) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff-r4fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w4-{1,2,3,4}.md and pi-w4-{1,2,3,4}.md.

## Round 4 and what was done (each fix has a test that fails on 0359ef3)
- Both: a changed core.dir alone named no same-batch files; it now counts as a changed setting for sameBatch (its value stays in the core section).
- Both: a replaced exemption regex (pathExempt, codeDocExempt, decisions.citeExempt, when the base had one) and any change of decisions.landedSection are looser: false; a new exemption where the base had none stays looser.
- Both: key paths are lists inside the report (each line carries its path while it is built; explained() and the invalid filter compare lists), so x-policy and "x-policy.strict" are two settings; a dotted key is written as a JSON list in a set name and in the invalid note.
- Both: a changed line leaves out the side where the setting is absent, so absent and null read apart.
- Pi: a changed log is one line (explained() reads the members of list-valued from/now); ./ is stripped only for log, as the checks do.
- Pi: the guide defines looser (lets more through) and changed (any other change).

## What to look for
First verify the round-3 fixes and the simpler same-batch design: right, complete, nothing new broken. Then look for new P0/P1. A path named too many times is not a finding unless it makes the report useless in ordinary use; a missing one is. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
