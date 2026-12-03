# Review brief: W4, the governance report and the same-batch intersection (docaxioms, branch w4-governance-report, round 13)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report on top of main b7f02cb; the working tree is the commit and will not change while you read. Spec, design scale and what to look for as in research/design/w4-review1.md. The whole W4 diff of src, test and bin is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff.patch; the round-12 fixes alone (with the W4 note and the guide) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff-r12fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w4-{1..12}.md and pi-w4-{1..12}.md.

## Round 12 and what was done (the label fix has a test that fails on 987a1cc)
- codex: a rule of several parts (a budget rule over a pattern, the stage card) is judged looser only when the whole rule went one way: the same files (or card file), no exemption gone, no cap lower or newly set. Otherwise every line of it is changed. This replaces the round-11 "stricter in any part" check, which did not compare the rule's files and did not cover the card.
- Pi: the first-onboarding note says "settings compared with the template"; the guide says the settings and core are compared with the base's profile (the settings with the template in a first onboarding) and old rows with the base's rows; the onboard comment says governance is there when the profile could be read.
- Tests: a budget rule widened to new files with an exemption, a card with a new character cap, an exemption added alone (looser), a maxChars raised alone (looser).

Design decisions you should not reopen unless they are wrong: the same-batch list is not narrowed per setting (round 3), and "looser" is a label in a read-only report, claimed only where membership settles it.

## What to look for
First verify the round-3 fixes and the simpler same-batch design: right, complete, nothing new broken. Then look for new P0/P1. A path named too many times is not a finding unless it makes the report useless in ordinary use; a missing one is. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
