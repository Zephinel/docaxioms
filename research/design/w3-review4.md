# Review brief: W3, the guard against rewriting decisions and logs (docaxioms, branch w3-decision-guard, round 4)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line.

Repo: /Users/rexxin/Development/docaxioms, branch w3-decision-guard on top of main db88092 (a later commit may only add review records). Spec and scope as in research/design/w3-review1.md (its "Spec" section). The whole W3 diff of src and test is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff.patch; the round-3 fixes alone (src, test, the W3 note in research/design/modes-impl.md) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff-r3fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w3-{1,2,3}.md and pi-w3-{1,2,3}.md; the briefs w3-review2.md and w3-review3.md list what each round changed and what was left.

## Round 3 and what was done (each fix has a test that fails on 0517d8a)
- Both, P1 (shortcut and collapsed references made into text; an empty destination filled; a literal U+0001): the cause was comparing source with target pieces cut out. `linkTargetRanges` now works from the link structure: of every `link` and `image` token, all but its `labelText` and its title is replaced by a mark (an opening mark for a link or an image, a closing one); a definition, less its title, and an autolink are each one mark; a literal U+0001 is written twice, and every mark is U+0001 followed by another character, so the result is unambiguous. A link stays a link whatever its form or target; text that looks like one does not read as one.
- Both, P1 (a folder on the way made into a link): `isLink` checks every folder from the project's root. The decisions gate reports it only when the base holds that file (Pi: a file that was always a link is not reported).
- Pi: a deleted decisions file is one finding `decision-file-deleted` naming the file and the number of rows (not when the profile moved the file).
- Both: a row moved above `landedSection` must have a valid status even if its status cell did not change.
- Both: literal log names are decided from all the base's files before `ignore` is applied.
- Tests: a missing cell inside a landed row against an empty and a written one, with the widths asserted.

## What to look for
First verify the round-3 fixes: right, complete, nothing new broken (for example: nested images in links, a link inside an image's text, footnotes, GFM literal autolinks, an image versus a link with the same text, a title that moves between link and definition, the history gate's existing cases in test/check.test.mjs, `bareCells` splitting on blank lines, `isLink` cost per file, `decision-file-deleted` versus a moved file). Then look for new P0/P1 anywhere in W3. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
