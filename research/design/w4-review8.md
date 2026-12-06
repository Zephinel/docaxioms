# Review brief: W4, the governance report and the same-batch intersection (docaxioms, branch w4-governance-report, round 8)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report on top of main b7f02cb; the working tree is the commit and will not change while you read. Spec, design scale and what to look for as in research/design/w4-review1.md. The whole W4 diff of src, test and bin is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff.patch; the round-7 fixes alone (with the W4 note and the guide) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff-r7fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w4-{1..7}.md and pi-w4-{1..7}.md.

## Round 7 and what was done (each fix has a test that fails on 80a211b, but the strengthened history-default test)
- Both: the looser label kept being wrong for a replaced member (a narrower ignore or exemption, a broader prefix or extension), because differences() judges by membership and coverage of globs and regexes cannot be compared in general. One structural rule now: a list setting (ignore, gonePaths, entries, pathPrefixes, log, garden.exempt, codeExtensions), or one budget rule's exemptions, that both gained and lost names this batch has all its lines looser: false. A change in one direction only keeps its label.
- Both: a project's own x- value compares as written (an empty list differs from absent); the absent-equals-empty rule is for docaxioms' own lists only.
- Both: x- settings in core are listed in the core section; they, core.dir, and a pinned copy added to or removed from core.files count for sameBatch (a hash update does not).
- Both: the CLI prints the same-batch settings and paths as JSON arrays; a CLI test asserts that line with a comma in a file's text.
- Both: the history-default test sets origin/main and asserts the profile baseline before the lines.
- Both: the guide's wording on null and on an absent side.

Design decisions you should not reopen unless they are wrong: the same-batch list is not narrowed per setting (round 3), and "looser" is a label in a read-only report, claimed only where membership settles it.

## What to look for
First verify the round-3 fixes and the simpler same-batch design: right, complete, nothing new broken. Then look for new P0/P1. A path named too many times is not a finding unless it makes the report useless in ordinary use; a missing one is. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
