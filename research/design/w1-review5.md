# Review brief: W1, the decision-table parsing module (docaxioms, branch w1-decision-rows, round 5)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check.

Repo: /Users/rexxin/Development/docaxioms, branch w1-decision-rows (head is the round-5 fix commit; round 4 reviewed 5411488). Whole change: `main..w1-decision-rows`. Spec: research/design/modes-impl.md section 2, paragraph "W1", with its implementation note. Earlier records: research/design/codex-w1-{1..4}.md and pi-w1-{1..4}.md.

## Round 4 findings and what was done (all reproduced first)
- codex P1 (a footnote reference in a headerless status cell, `active[^why]`, read as text: the synthetic table had only link definitions) and codex P2 (a label rewritten from its normalized identifier, e.g. `[tag\ ]` written back as `[tag\]`, no longer parsed; long labels could exceed the limit after normalization): one cause, the synthetic table rewrote definitions instead of carrying them. Now `asTable` walks the document tree and writes every `definition` by its `label` as written (mdast keeps it) with its URL, and every `footnoteDefinition` as `[^label]: -`, each followed by a blank line. A test pins footnote status and the `tag\ ` label, and that the headerless row equals the same row under a header.
- codex P2 (every comment scanned for every line): only candidate lines are checked, with one cursor over the comments sorted by start (comments do not overlap).
- codex P2 (`Math.max(...lines)` could exceed the argument limit): the synthetic header is now one cell (`| |`, `|-|`); a body row keeps the cells past the header (mdast does not truncate).
- Pi P2 (a lone CR inside an LF line made two synthetic rows, so later rows took another row's status and landing): a line that still holds a carriage return after its line ending is stripped is not a candidate (the tool splits lines on LF only); test added. The note and the doc comment now say this; the doc comment says rows are returned by the line they start on.

## What to do
First verify each fix against its round-4 input. Then look for new P0/P1 and anything the fix introduces, in one pass: footnote definitions with labels the parser accepts (spaces, escapes, case, Unicode), definitions inside block quotes or list items, a definition whose label as written contains a line ending, duplicate definitions (first wins in both parses?), the one-cell header with rows of every width, the comment cursor (comments on lines that are not candidates, a comment that starts before a candidate and ends after it, comments in the byte order mark line), and every caller. Do not report again what earlier rounds found unless the fix is wrong.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
