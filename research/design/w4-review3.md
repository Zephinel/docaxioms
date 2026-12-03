# Review brief: W4, the governance report and the same-batch intersection (docaxioms, branch w4-governance-report, round 3)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report on top of main b7f02cb; the working tree is the commit and will not change while you read. Spec, design scale and what to look for as in research/design/w4-review1.md. The whole W4 diff of src, test and bin is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff.patch; the round-2 fixes alone (with the W4 note and the guide) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff-r2fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w4-1.md, pi-w4-1.md, codex-w4-2.md, pi-w4-2.md.

## Round 2 and what was done (each fix has a test that fails on 3fe6920)
Round 2 found more settings whose change the report missed (a command rule, research.openUntil, a role the base did not have, an explicit history.base) and more mappings that did not reach the files a check reads (a removed decisions role, an added entry). Listing looser settings one kind at a time kept missing kinds, so the design changed:
- Every setting that changed is a line. What `differences()` judges looser (and a removed code extension) has `looser: true`; any other change, a tightening included, has `looser: false` and prints as "changed". Settings are opened key by key; core is its own section; an added code extension only adds checks. Both profiles are filled with the checks' defaults first (reachable, log, history.base). In a first onboarding only the looser lines against the template are shown, as before.
- Same-batch: only settings that name the files they let through are narrowed as their check reads them (ignore, garden.exempt, budget caps and exemptions through measures, the three exempt regexes, a removed extension; gonePaths is exempt). Every other line names every base file this batch touched but docaxioms.json.
- The batch is base-to-HEAD, HEAD-to-index and index-to-work-tree, each on its own.
- An invalid setting counts as unchanged (the checks drop it), is named, and marks the report incomplete; core is skipped only for an invalid core setting, rows only for an invalid decisions setting (by path, so `decisionss` does not count).
- `complete` tells whether every part was compared; the CLI says "nothing changed" only then. The baseline's degraded reason is a note.
- Tests: the cancelled change, core beside an invalid budget, `decisionss`, an incomplete comparison, the CLI line, changed-not-looser settings, the effective history.base.

## What to look for
First verify the round-2 fixes and the new design: right, complete, nothing new broken. Then look for new P0/P1. A path named too many times is not a finding unless it makes the report useless in ordinary use; a missing one is. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
