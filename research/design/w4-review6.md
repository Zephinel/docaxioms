# Review brief: W4, the governance report and the same-batch intersection (docaxioms, branch w4-governance-report, round 6)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report on top of main b7f02cb; the working tree is the commit and will not change while you read. Spec, design scale and what to look for as in research/design/w4-review1.md. The whole W4 diff of src, test and bin is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff.patch; the round-5 fixes alone (with the W4 note and the guide) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff-r5fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w4-{1..5}.md and pi-w4-{1..5}.md.

## Round 5 and what was done (each fix has a test that fails on a5d6275)
- codex: a budget line for a pattern no rule names now is looser only when no budget rule is left; else it is changed (another pattern may cover the files).
- codex: core.dir counts for sameBatch in every state with a comparison, against the default docaxioms in a first onboarding.
- codex: each core field is compared on its own validity (an invalid core.version leaves core.dir and the hashes compared).
- Pi: an empty object is not a leaf; a set of names absent reads as an empty one (presence still matters for x- and other values).
- Pi: the guide says when from/now are left out, that the same-batch files appear when there are any, and that an added code extension is not listed.

## What to look for
First verify the round-3 fixes and the simpler same-batch design: right, complete, nothing new broken. Then look for new P0/P1. A path named too many times is not a finding unless it makes the report useless in ordinary use; a missing one is. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
