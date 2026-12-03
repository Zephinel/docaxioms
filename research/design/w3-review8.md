# Review brief: W3, the guard against rewriting decisions and logs (docaxioms, branch w3-decision-guard, round 8)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w3-decision-guard on top of main db88092; the working tree is the commit and will not change while you read. Spec and scope as in research/design/w3-review1.md (its "Spec" section). The whole W3 diff of src and test is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff.patch; the round-7 fixes alone are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff-r7fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w3-{1..7}.md and pi-w3-{1..7}.md; the briefs w3-review2..7.md list what each round changed and what was left.

## Round 7 and what was done (each fix has a test that fails on b907bc7)
- Both, P1 (a folder on the way renamed and replaced by a link, not staged, so the index still lists the old paths): `notOwnFile` checks every folder on the way, and the file, for a link before the exact-name listing test.
- Pi P3: a landed row whose status is made invalid is reported by the status check only; the rewrite gate does not repeat it. A row moved above `landedSection` is still `decision-unlanded`.
- Both, footnotes in decisions: wording. The decisions gate compares the rows; a footnote definition written outside them is outside this gate (stated in the note and the test name). A footnote in a log or history file is compared with its text there.

## What to look for
First verify the round-7 fixes: right, complete, nothing new broken. Then look for new P0/P1 anywhere in W3. Do not report again what earlier rounds found or what the W3 note states as a deliberate limit, unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
