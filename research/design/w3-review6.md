# Review brief: W3, the guard against rewriting decisions and logs (docaxioms, branch w3-decision-guard, round 6)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w3-decision-guard on top of main db88092; the working tree is the commit and will not change while you read. Spec and scope as in research/design/w3-review1.md (its "Spec" section). The whole W3 diff of src and test is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff.patch; the round-5 fixes alone are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff-r5fix.patch. Read those instead of running git. Earlier findings: research/design/codex-w3-{1..5}.md and pi-w3-{1..5}.md; the briefs w3-review2..5.md list what each round changed and what was left.

## Round 5 and what was done (each fix has a test that fails on 584b3bd)
- codex P1 and P2s, Pi P2 and P3: the title a link's end mark carries now comes from the parse tree (`treeOf`, mdast): an inline link's or image's `title`, or for a reference the title of its definition looked up by the parser's own `identifier` (first definition wins). Character references and escapes are thus read once; no own label normalization remains. A footnote call's mark carries its footnote's text (`footnoteText`: `toString`, white space runs as one space), so pointing a call at another footnote is a change, renaming both is not. Text a mark carries has its line breaks written as marks, so a decoded blank line in a title cannot split `bareCells`. `definitionsOf` writes titles and footnote text with ASCII punctuation escaped and line breaks as character references, so the cell parse reads them back unchanged.
- codex P2: the decisions file the base has is `(baseline.profile ?? p.profile).decisions?.file`, as W2 reads it.
- codex P2: a submodule on the way is matched by the folder's name on disk (`realpathSync.native`), for volumes that ignore case.
- codex P3, Pi P3: `decision-unlanded` names the base's landed section and, if different, the current one.

## What to look for
First verify the round-5 fixes: right, complete, nothing new broken (for example: positions of mdast nodes against token starts, with a byte order mark, in tables, in a quote or list; a footnote whose text holds a link or another footnote call; the cost of the extra parse per call; `realpathSync.native` for a path under a link, a missing path, and a project inside a larger repository). Then look for new P0/P1 anywhere in W3. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
