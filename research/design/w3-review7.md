# Review brief: W3, the guard against rewriting decisions and logs (docaxioms, branch w3-decision-guard, round 7)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w3-decision-guard on top of main db88092; the working tree is the commit and will not change while you read. Spec and scope as in research/design/w3-review1.md (its "Spec" section). The whole W3 diff of src and test is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff.patch; the round-6 fixes alone are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff-r6fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w3-{1..6}.md and pi-w3-{1..6}.md; the briefs w3-review2..6.md list what each round changed and what was left.

## Round 6 and what was done (each fix has a test that fails on the commit before it)
- codex P1 (a profile spelling the decisions file in another case on a volume that ignores case) and P2 (a submodule whose index and disk spellings differ): one rule replaces the submodule set and the real-path lookup. A file that is there is the repository's own only if it is not a link and `git ls-files --cached --others --exclude-standard` lists it under exactly that name. A file under a folder that is a link or a submodule, a file git ignores and does not track, and a name spelled in another case are not listed, so they are not the repository's own; the decisions gate reports one of them where the base had a regular file, the log aid reports a base log that is now one.
- codex P1 (a footnote's angle autolink) and P2 (nested footnote calls), Pi P2 (a repoint to a footnote with the same text): carrying the footnote's text in the call's mark grew a new case each round, so it is dropped. A footnote call is a reference, a mark like a link's reference label; its footnote is compared where it is written. Pointing a call at another existing footnote is not reported, as pointing a reference at another definition with the same title is not (stated in the W3 note).
- Pi P2: a title's line endings are one mark, so converting a file to CRLF or back is no change to a multi-line title.
- Pi P3: a stale comment removed; the note's clause rewritten.

## What to look for
First verify the round-6 fixes: right, complete, nothing new broken (for example: `notOwnFile` for a new untracked decisions file, a file under a folder that is a link to elsewhere in the project, paths with non-ASCII names in `ls-files -z`, a project inside a larger repository, and without git). Then look for new P0/P1 anywhere in W3. Do not report again what earlier rounds found or what the W3 note states as a deliberate limit, unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
