# Review brief: W1, the decision-table parsing module (docaxioms, branch w1-decision-rows, round 3)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check.

Repo: /Users/rexxin/Development/docaxioms, branch w1-decision-rows (head is the round-3 fix commit; round 2 reviewed ba36dc7, round 1 528e478). Whole change: `main..w1-decision-rows`. Spec: research/design/modes-impl.md section 2, paragraph "W1", with its implementation note (rewritten in this fix). Earlier records: research/design/codex-w1-1.md, pi-w1-1.md, codex-w1-2.md, pi-w1-2.md.

## Round 2 findings and what was done (all reproduced first)
Two causes, fixed once each:
1. Headerless rows were chosen from the comment-blanked text but read from the raw line (codex P2 `<!--old-->| D-1 |` shifted every field; Pi P2 a pipe inside a comment). Now a headerless row is a line that is written `| <id> |` both in the raw source and in the blanked text (so not in a fence or comment), and it is read as a table row would be: cells split from the raw line by the table rules. GFM also parts cells at a pipe inside a comment, so the headed and headerless readings agree. A comment in a headerless status cell now reaches `status`, as it already did for headed rows (Pi P2): kept deliberately, stated in the note.
2. Headerless landing links came from reparsing the cell as a document of its own (codex P1: a cell starting with `<!--` opened an HTML block that swallowed the link; codex P2s: appended definitions lost after an unclosed fence or comment, and a URL with a newline). Now the links are the document's own: `md.linksIn` of the outermost nodes of the document's tree written wholly inside the landing cell's source span (function `within` in src/decisions.mjs). The change to `extractLinkTargets` is reverted; src/markdown.mjs equals main.
Separate small causes:
- Bare-CR line endings threw (codex P2, Pi P2): table rows are now read by their source offsets (`rowNode.position`), not by line index.
- `trim()` removed a no-break space that GFM treats as cell content (codex P2): padding is now only spaces and tabs, for the line and for each cell; `splitRow` returns each cell's text with its offsets.
- An empty cell past the header could not be told (codex P2): rows gain `width`, the written cell count.
- Test fixture with a space after two backslashes (codex P3): the space is removed. Doc comment and note wording (codex P3, Pi P3): rewritten to the actual selection rule and to "status is toString text for table rows, raw for headerless rows".
- Pi P3 (`md.lines`): the fallback now computes its own line starts on md.text, so it is not used.

My own checks (please do not trust them, verify): for 2,700 headed-row spellings the split cells equal the source spans of the parser's own cell children; for 588 headerless spellings (comments, references, images, escaped pipes, code spans with pipes, no closing pipe, an escaped closing pipe) cells, landing, landingTargets and width equal those of the same row under a header; old and new parsers agree on every old field for this repository's decisions file.

## What to do
First verify each fix against its round-2 input. Then look for new P0/P1 and anything the fix introduces, in one pass: `splitRow` (shift and pop conditions, offsets, a line of a single pipe, an empty line, tabs), the line-start computation with a byte order mark and CRLF, `within` (nodes without position, nested links and images, a link that crosses a cell boundary, inline HTML), whether `lineIdRegex` on the raw line can disagree with the visible line in a way that matters, and every caller. Do not report again what earlier rounds found unless the fix is wrong.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
