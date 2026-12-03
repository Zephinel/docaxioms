# Review brief: W4, the governance report and the same-batch intersection (docaxioms, branch w4-governance-report, round 7)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report on top of main b7f02cb; the working tree is the commit and will not change while you read. Spec, design scale and what to look for as in research/design/w4-review1.md. The whole W4 diff of src, test and bin is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff.patch; the round-6 fixes alone (with the W4 note and the guide) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff-r6fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w4-{1..6}.md and pi-w4-{1..6}.md.

## Round 6 and what was done (each fix has a test that fails on 67b7048)
- Both: core.dir is compared as written on both sides (not set is no core folder, in the template too), so setting the default folder where the base had none counts for sameBatch.
- codex: budget lines are compared pattern by pattern, and a rule over another pattern may cover the same files; so no budget line is looser while more than one rule is left, and a rule's removal only when none is. This replaces the round-5 rule, which covered only lines named exactly budgets.
- codex: old rows are skipped only when decisions.file or decisions.id is invalid (an unknown key inside decisions leaves them compared).
- codex: an x- key is one whole value at any depth.
- Pi: an empty list and an absent one read the same for every list; a name in a set respelt as the checks read it (a log's ./, a gone folder's trailing /) is no change, also among the lines differences() gives.
- Both: the guide says null is "none", that a changed line leaves out an absent side, and that the core is listed only against a base profile.

## What to look for
First verify the round-3 fixes and the simpler same-batch design: right, complete, nothing new broken. Then look for new P0/P1. A path named too many times is not a finding unless it makes the report useless in ordinary use; a missing one is. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
