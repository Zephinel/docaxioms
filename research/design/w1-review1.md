# Review brief: W1, the decision-table parsing module (docaxioms, branch w1-decision-rows, round 1)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check.

## What changed
The diff is not kept; see commit 528e478 on top of main 760a045 (repo: /Users/rexxin/Development/docaxioms).

- `decisionRows()` and `citing()` moved from src/check.mjs to a new module src/decisions.mjs. `parseDecisionRows(md, { id, landedSection })` parses an already parsed document (`parseMarkdown` from src/markdown.mjs); `decisionRows(p)` reads the project's decisions file. check.mjs, onboard.mjs and relaxations.mjs import from the new module; src/index.mjs (the package export) re-exports decisionRows from it.
- Each row keeps number, name, line, status, landing, landingTargets, and gains `cells` (each cell's Markdown source, trimmed, without the empty cells at the end, so a missing cell and an empty cell read the same) and `by` (the sixth cell, "" when missing or empty).
- For GFM table rows (AST), a cell's text is sliced from its first child's start offset to its last child's end offset. Before this change `landing` for AST rows was a slice of the whole cell node, which in this parser includes the pipes (e.g. "| [x](x.md) |"); only `landing !== undefined` was ever used. Now `landing` is the clean cell text; when it is undefined did not change.
- `status` is still computed as before (mdast toString of cell 4 for AST rows, the raw text for fallback rows), so an empty status cell is still "" and a missing one still undefined.
- Tests: test/decisions.test.mjs (new); test/docaxioms.test.mjs imports citing from the new module.

## Spec
research/design/modes-impl.md, section 2, paragraph "W1" (it now ends with an implementation note dated 2026-12-02). Related: research/design/mode-agreed.md section 8 (decision table, id literal matching), research/design/principle-agreed.md section 4 (header), research/迭代方案.md section 六 "决策表防改写" (W3 will compare rows by id: only the question and decision cells of rows with a status column; rows before landedSection whole except link targets; trim and strip link targets before comparing; missing and empty cells normalised).

One deliberate deviation, please judge it: the spec says id literal matching should become `(?<![\w-])<escaped id>(?![\w-])`. The code already used `citing()` = `(?<!\w|\w-)<id>(?!\w|-\w)` in both check.mjs and relaxations.mjs since 2026-11-30 (test: "See D-1--D-3, D-4. Not foo-D-5, D-6-beta or D-7x." cites 1, 3, 4). It was kept and only moved. Is that wrong for any input the spec cares about (id prefix `#`, `foo-D-1`, and so on)?

## What to look for
Sweep everything in one pass and list all findings at every level; do not stop at the first.
- Behaviour change for any existing caller (check's two decision checks, onboard's oldRows, relaxations' recorded): any input where rows, status, landing or landingTargets differ from main.
- Whether `cells` and `by` are right and the same between the AST branch and the headerless fallback, for: 5 and 6 cell rows, a 6-cell header with a 5-cell row, a padded empty sixth cell, escaped pipes, inline code, links and reference links, a byte order mark, CRLF, rows above landedSection, rows in other tables of the same file, a row with more cells than its header.
- Whether `cells` as defined (Markdown source, trailing empties dropped) serves W3's comparison and W11's By rules as the spec describes them, or will force a later change of contract.
- Tests: do they hold what they claim; what is missing from the W1 test list in the spec.
- Anything else wrong: imports, exports, dead code, comments that no longer hold, docs that describe the moved code.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
