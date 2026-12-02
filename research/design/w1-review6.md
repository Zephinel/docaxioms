# Review brief: W1, the decision-table parsing module (docaxioms, branch w1-decision-rows, round 6)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check.

Repo: /Users/rexxin/Development/docaxioms, branch w1-decision-rows (head is the round-6 fix commit; round 5 reviewed e2e1a17). Whole change: `main..w1-decision-rows`. Spec: research/design/modes-impl.md section 2, paragraph "W1", with its implementation note. Earlier records: research/design/codex-w1-{1..5}.md and pi-w1-{1..5}.md.

## Round 5 findings and what was done (all reproduced first)
- codex P1 / Pi P2 (definitions written into the synthetic table by `node.label`, which is the decoded value: `[a&amp;b]` and `[a&b]` collided, `[a\]b]` and `[\^a]` were broken, an entity-bearing footnote label stopped being a footnote): one cause, the written label must reproduce the parser's matching key. Now `asTable` writes link definitions from `md.definitions` (identifier -> URL, document order, first wins, as `parseMarkdown` builds it) and footnote definitions from `node.identifier`, i.e. the normalized raw spelling the parser matches references by. An identifier that ends in an odd run of backslashes gets a trailing space (the parser trims it), which keeps round 4's `tag\ ` case. The one known gap is a label whose case folding grows past the parser's 999-character limit (about 500 `ß`); stated in the note. Pi suggested slicing the raw label from the source instead; not taken, because raw labels inside block quotes or list items carry line prefixes, while the identifier needs none.
- codex P2 (a lone CR in earlier prose made the AST and the LF line count disagree, so a headed row was read twice): the fallback skips a line whose start offset is the start of a table row the AST pass saw.
- codex P2 (parseMarkdown computes each HTML comment's line from the start of the text, quadratic in comments): pre-existing in src/markdown.mjs, not changed in W1; stated in the note.

My own probe (verify, do not trust): 168 combinations of link labels (escapes, entities, case, Unicode with case-folding changes, spaces, a definition inside a block quote) and footnote labels give the same status and landing targets with and without a header; the earlier 2,700 and 588 spelling sweeps still match.

## What to do
First verify each fix against its round-5 input. Then look for new P0/P1 and anything the fix introduces, in one pass: the identifier round trip (identifiers from definitions inside containers, with line endings in the raw label, with leading or trailing whitespace, starting with `^`, containing `[`, `]` or backslashes, after case folding), the trailing-space rule, footnote identifiers, the table-row offset set (byte order mark, CRLF, rows in tables that are not decision rows), and every caller. Do not report again what earlier rounds found unless the fix is wrong.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
