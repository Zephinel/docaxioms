# Review brief: W1, the decision-table parsing module (docaxioms, branch w1-decision-rows, round 7)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check.

Repo: /Users/rexxin/Development/docaxioms, branch w1-decision-rows (head is the round-7 fix commit; round 6 reviewed 3bf9163 and found no P0/P1). Whole change: `main..w1-decision-rows`. Spec: research/design/modes-impl.md section 2, paragraph "W1", with its implementation note. Earlier records: research/design/codex-w1-{1..6}.md and pi-w1-{1..6}.md.

This round confirms the small round-6 fixes; it should be the last.

## Round 6 findings and what was done (all reproduced first)
- codex P2 (a link label ` ^why` was written as `[^why]:`, a footnote definition): a link identifier that starts with `^` is written with a leading space, which the parser trims before matching.
- codex P2 (the offset set also held header rows, so a decision-shaped line the parser takes as a header was no longer read, though main read it) and codex P2 / Pi P2 (rows keyed by line could collide when lone CRs make the AST and LF line counts differ; `landedSection` compared AST and LF line numbers): one cause, two line conventions. Rows are now keyed, deduplicated and sorted by their start offset in `md.text` (`rowsAt`), and landing is judged by offset against the `landedSection` heading node's start offset. The separate offset set is gone, so only rows read as decisions are skipped by the fallback, and a header-shaped decision line is read as on main. `line` stays each branch's own line number.
- codex P2 (a 999-character multiline label grows by one when its line ending becomes a space): not changed; stated in the note with the case-folding gap.
- Pi P3 (wording; the backslash space branch was dead for footnotes): the doc comment now says the written label matches the same way, and the space rules apply to link labels only; footnote identifiers are written as they are.
- Known and unchanged: with lone CRs before a `landedSection` heading, `parseMarkdown`'s sections (outside W1) do not find the heading by its LF line; the tool splits lines on LF only (stated in the note).

## What to do
Verify each fix against its round-6 input. Then look for new P0/P1 that the fix introduces: the offset keys (byte order mark, CRLF, a heading inside a container named by `landedSection`, a `landedSection` that matches no heading, rows before and after it), the caret and backslash rules together (an identifier that both starts with `^` and ends in a backslash), and every caller. Do not report again what earlier rounds found unless the fix is wrong.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
