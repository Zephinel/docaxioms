# Review brief: W4, the governance report and the same-batch intersection (docaxioms, branch w4-governance-report, round 4)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report on top of main b7f02cb; the working tree is the commit and will not change while you read. Spec, design scale and what to look for as in research/design/w4-review1.md. The whole W4 diff of src, test and bin is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff.patch; the round-3 fixes alone (with the W4 note and the guide) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff-r3fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w4-{1,2,3}.md and pi-w4-{1,2,3}.md.

## Round 3 and what was done (each fix has a test that fails on 80581ce, except where said)
- Both: invalid settings were joined into dotted strings, split again and restored from the base, which misread dotted keys and could write outside the clone; one invalid rule restored a whole list. Now governance takes the key paths `invalidSettings` gives (as onboard's steps do) and treats an invalid setting as unknown, not absent (A6): the sanitized profiles are compared, no line is given under an invalid path (either way round), it is named in a note and the report is incomplete. Nothing is restored, so nothing is written.
- Both: one looser line hid other changes to the same setting. A changed setting is now left out only when the looser lines name every member it added or removed, give its new value, or remove it whole; sets of names compare as sets (order and one-name spelling are no change); `x-` settings compare whole; absent and `null` differ.
- Both: the per-setting narrowing of same-batch paths missed reaches in each round (an ignore changing how code references are read, a budget measured through an agent-file link). It is gone: when settings changed (gonePaths alone is exempt) and this batch changed base files, `sameBatch` is one `{ sets, paths }`, the paths being every base file this batch changed but docaxioms.json. That is the fact the same-batch rule of mode-agreed §3 asks to show.
- Pi: scope and role-place changes from `differences()`, and a budget rule set that replaces the template's, are `looser: false` (printed "changed").
- Both: a first onboarding with nothing looser prints "nothing looser than the template". A degraded baseline is not complete (a missing base is the "none" state with its reason, tested; it passes on 80581ce too).
- Guide sentence on the two labels and the same-batch list.

## What to look for
First verify the round-3 fixes and the simpler same-batch design: right, complete, nothing new broken. Then look for new P0/P1. A path named too many times is not a finding unless it makes the report useless in ordinary use; a missing one is. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
