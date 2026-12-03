# Review brief: W4, the governance report and the same-batch intersection (docaxioms, branch w4-governance-report, round 2)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report on top of main b7f02cb; the working tree is the commit and will not change while you read. Spec, design scale and what to look for as in research/design/w4-review1.md. The whole W4 diff of src, test and bin is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff.patch; the round-1 fixes alone (with the W4 note) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff-r1fix.patch. Read those instead of running git. Round-1 findings: research/design/codex-w4-1.md and pi-w4-1.md.

## Round 1 and what was done (each fix has a test that fails on 464aff5)
- Both: the report never fails onboard: `governanceReport` catches its own errors (`baseline: "unread"`, a note) and onboard calls it outside the failing steps. Every state returns the same keys.
- codex: an invalid setting in the current profile leaves the looser lines unknown, with a note naming the settings; the decision rows still compare unless the decisions setting is the invalid one.
- codex, Pi: the batch is the union of base-to-index and index-to-work-tree diffs (committed, staged, and work-tree changes; a rename counts its old path).
- codex: a base profile without `reachable` or `log` is compared as the checks take it (`^docs/`, no log), so setting them is a line.
- codex, Pi: the path mapping follows the checks: budgets through `measures` (agent file names), every setting of a role reaches that role's files and folders before and after (history banner, erratum, base), `decisions.id` reaches every file, a removed code extension is a looser line and reaches files ending with it.
- Pi: a decisions file or id prefix changed, or no decisions file now, is one note instead of a line per row. Rows compare parsed cells as they are (codex).
- CLI: the summary says what was compared with; "nothing looser or changed" only when a comparison was made. The guide names the template and the no-base cases.
- Tests: a project inside a larger repository, a committed change, a staged change undone in the work tree, a rename, six setting kinds, a removed extension, an invalid setting, a report that cannot be made, onboard's failures unchanged by a looser setting.

## What to look for
First verify the round-1 fixes: right, complete, nothing new broken. Then look for new P0/P1. Do not report again what round 1 found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
