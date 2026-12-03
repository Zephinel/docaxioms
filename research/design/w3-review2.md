# Review brief: W3, the guard against rewriting decisions and logs (docaxioms, branch w3-decision-guard, round 2)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line.

Repo: /Users/rexxin/Development/docaxioms, branch w3-decision-guard, commit e2fb659 on top of main db88092 (a later commit may only add review records). Spec and scope as in research/design/w3-review1.md (its "Spec" section). The whole W3 diff of src and test is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff.patch; the round-1 fixes alone (src, test, the W3 note in research/design/modes-impl.md) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff-r1fix.patch. Read those instead of running git. Round-1 findings: research/design/codex-w3-1.md and research/design/pi-w3-1.md.

## Round 1 and what was done (e2fb659; each fix has a test that fails on ee39580)
- Status moves: `partly superseded` adds parts only past a mark that is no part of an id (`by D-4` to `by D-40` fails); each side's status is read with its own id prefix; a status cell that reads the same is no move, also when the row is now above `landedSection`; the status check now selects rows by `landed`, so a landed row without a landing cell has its status checked.
- Cells: every row gets `bare`, its cells without link targets, computed for the whole table in one parse, each cell put after a word so nothing in it starts a block, with the document's definitions. `withoutLinkTargets` (shared with the history gate) now also removes the label of a full reference link and of a definition, so relabeling a reference is a link target change (a history test added).
- Logs: the cut is at the start of the line of the first dated heading (quotes, list items); white space at line ends is ignored; with equal heads, the base's records may stay first or last; the base's logs are listed from the base tree with the current `log` setting (new `files()` on the W2 baseline, one git call), and a base log that is gone is an aid `log-deleted`.
- A6 and messages: a decisions path that is there but is no file is left to the decision numbers check; a note when the base has no rows but the current table has; messages say what to do and do not advise a move AD-21 forbids; a changed file or prefix is named as the cause of gone rows.
- Tests: the helper checks levels and that a passing guard has no notes; a real missing cell; first onboarding and an unusable base profile; an overlapping prefix change; reference relabels; duplicate ids swapped; logs with trailing spaces, a blank line before records, a quote, a setext heading, a BOM, deletion, a move, a glob over two logs.
Not acted on, with reasons (in the W3 note):
- codex 3, first half (a log with no dated heading whose whole text stays as the prefix while a first dated record is appended): kept. Nothing of the base is lost, and AD-22 read literally would report the first record of every template log, whose title and intro have no date.
- codex 9 (`withdrawn (?)`): the when and why are free text; the tool does not judge their content.
- Pi (a `landedSection` that names no heading): as before W1, not reported separately.

## What to look for
First verify the round-1 fixes: right, complete, and nothing new broken (for example: `bare` for headerless rows and rows of several tables, a cell that holds a pipe or a footnote, the cost of one parse with many definitions; the shared `withoutLinkTargets` change in the history gate; `files()` in a project inside a larger repository; the status check now reading rows it skipped before). Then look for new P0/P1 anywhere in W3. Do not report again what round 1 found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
