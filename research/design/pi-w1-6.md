# W1 round 6 review

## What I checked

**Round‑5 findings, against their own inputs** (hand‑traced, no execution):

1. **codex P1 / Pi P2 (decoded labels).** Fix holds for the reported inputs. `asTable` (`src/decisions.mjs:43‑47`) now writes `[...md.definitions]` (lowercased match keys, insertion order = source order, first‑wins as in `markdown.mjs:55‑59`) and `node.identifier` for footnotes. Traced:
   `[a&amp;b]` / `[a&b]` stay two definitions, and `[here][a&b]` still lands on `missing.md#x` — identifiers are the *raw* label (mdast `normalizeIdentifier(this.sliceSerialize(token))`, `mdast-util-from-markdown/lib/index.js:633`; footnote `mdast-util-gfm-footnote/lib/index.js:86`), so entities and escapes survive verbatim and the entity‑bearing footnote call keeps resolving → `status` stays `active`.
   Case‑folded keys: written text is `identifier.toLowerCase()`; the synthetic parse re‑computes `fold(key).toLowerCase()`. `fold(x)=x.toLowerCase().toUpperCase()` is idempotent on its own output for the characters that can occur in a key (`ß`/`ẞ` → `SS` → `ss`, `ŉ`, ligatures, final sigma, `İ`→`I\u0307` all stable), so a cell reference matches. Since a `resume()`‑decoded label is what broke, and identifiers are raw, writing the key is the right key.
2. **Pi’s alternative (slice the raw label out of the source) correctly not taken.** Raw labels inside quotes/lists carry continuation prefixes, and those prefixes *are* part of the parser’s identifier for a multi‑line label (`[a\n> b]:` has identifier `A > B`). Writing the identifier as one line reproduces that key, so parity holds where slicing the source would not.
3. **Trailing‑space rule.** `label()` (`:43`) fires only on an odd trailing backslash run; `/[\t\n\r ]+/→" "` plus `/^ | $/→""` drops exactly one appended space, so `[tag\ ]` reproduces `TAG\`; 1, 3, 5 backslashes and a key ending `" \\"` all round‑trip. A key with an even run needs no space and already re‑parses.
4. **Footnote identifiers.** GFM rejects space and tab inside a footnote label (`micromark-extension-gfm-footnote/dev/lib/syntax.js:417`, `markdownLineEndingOrSpace` → `nok`) and `labelEscape` always consumes the escaped character, so a footnote identifier can never end in an odd backslash run — the space branch is unreachable there (see P3).
5. **Table‑row offset set.** BOM: `at = start + 1` matches the +1 shift `treeOf` gives every AST offset, header included. CRLF: one line ending per CR, so AST lines and LF indices agree and the offsets are identical. Header rows are in `tableRows` (they are `node.children[0]`), which is right: a body‑row‑shaped *header* is not a decision row under either branch. Rows inside quotes/lists can never be fallback candidates (`^\| ` fails on the `>`/indent), so collecting only `md.tree.children` tables is sufficient. A row the AST read via `toString` but the raw regex misses (`| <!--x-->D-1 |`) cannot double‑add. Indented top‑level rows are in no candidate either. All callers re‑read: `check.mjs:461`, `check.mjs:696`, `relaxations.mjs:134`, `onboard.mjs:295`, `index.mjs:2`; `landing` is only tested for definedness, `cells`/`by`/`width`/`columns` have no consumer yet, and `by`/`cells` are read for rows above `landedSection`, as W11 needs.
6. Justification dest: `\ < > &` escaping plus `&#10;`/`&#13;` round‑trips (enclosed destinations decode entity/escape content, `micromark-factory-destination/dev/index.js:160‑200`), a URL ending in `\` becomes `\\>` before `>`, and an empty URL stays `<>` and stays invisible to `linksIn`.

## Findings

**P2 — `src/decisions.mjs:76` with `:102` and `:133`: a table row and a fallback row can share one map key, and the later one silently replaces the earlier.**

`rowsByLine` is keyed by the AST line index for table rows (`rowNode.position.start.line - 1`) and by the LF index for fallback rows (`lineIndex`). A lone CR anywhere earlier shifts the AST index by the number of CRs; from two CRs on, a fallback candidate can land on a key an AST row already holds, and `rowsByLine.set` overwrites instead of adding. Input (the `\r` are literal CRs, the rest LF):

```markdown
a\rb\rc
| Id | Q | D | Status | Landing |
|---|---|---|---|---|
| D-1 | q | d | active | [x](x.md#u) |

| D-2 | q | d | active | [y](y.md#v) |
```

AST line for `| D-1 |` is 6 → key 5. The fallback candidate `| D-2 | …` is at LF index 5, is not in `tableRows` (the blank line ended the table), so `add(2, 5, …)` overwrites key 5. Result: `parseDecisionRows` returns only `D-2`, with `line: 6` (D‑1’s real line). D‑1 disappears: no `decision-duplicate` for it, every citation of it becomes a false `decision-unknown` (gate), and its status/landing are never checked. `onboard.oldRows` loses the row likewise.

The same mixed convention breaks `landedSection` in the other direction: with the two CRs above and `landedSection: "## Landed"` on a headerless row just below the heading, `isLanded` compares the LF index (3) with the section’s AST start (4) → `status`/`landing` become `undefined`, the landing gate filters the row out (`check.mjs:696`), and `oldRows` counts it as a record — while the identical row under a one‑cell table header is checked. This is the unaddressed second half of round‑5 codex P2 #3 (“use one line‑number convention for reporting and section comparisons”); the offset dedupe fixed the duplicate, not the key.

Fix: key by source offset, which is the one thing both branches already agree on. `add(offset, …)` → `rowsByOffset.set(offset, …)`; call it with `rowNode.position.start.offset` and with `at`; keep the `tableRows.has(at)`/`rowsByOffset.has(at)` skip and drop `rowsByLine.has(lineIndex)`; `return [...rowsByOffset].sort((a, b) => a[0] - b[0])`. Judge landing on offsets too — `const landedAt = landedSection ? (md.sections.find((sec) => sec.line.startsWith(landedSection))?.node.position.start.offset ?? Infinity) : -1;` and `isLanded(at)` — because `md.sections[].node.position.start.offset` is in `md.text` coordinates (BOM shift included). `line` can stay LF‑based for fallback rows; say in the note that a stray CR makes those numbers differ from the AST branch’s until CR handling is done tool‑wide (round 4 already recorded that as out of scope).

**P3 — `src/decisions.mjs:37` and `research/design/modes-impl.md:31`: “writing it back gives the same identifier” is not what the code does, and the backslash branch is dead for footnotes.**

The text written for a link definition is the *lowercased* identifier, and the re‑parsed `node.identifier` is `fold(key)` (uppercase‑folded); only the match key (`identifier.toLowerCase()`) is equal, which is all that matters. And `label()` is applied to footnote identifiers (`:46`) although GFM footnote labels cannot contain a space — the branch can never fire there, and if the parser ever did hand one over, `[^id ]: -` would not be a footnote definition at all (space → `nok`), so the definition would be dropped rather than “the parser drops the space”. Suggest “A definition is written by the identifier such a reference is matched under, so the written label matches the same way; a link label ending in an odd run of backslashes gets a space, which the parser trims before matching, so that the backslash escapes no bracket”, and pass a flag (or only apply the space to the `md.definitions` half) so the branch is honestly link‑only.

## Could not check

Nothing was executed: no `npm run check`, no tests, no parse of any input, no build. Everything above is hand‑read from `src/decisions.mjs`, `src/markdown.mjs` and the installed `micromark*`/`mdast-util-*` sources in `node_modules`. So I cannot confirm that the round‑6 tests pass, that the worktree equals the branch head, or the author’s 168/2,700/588 parity sweeps; the two places a run would settle things fastest are the overwrite case above and the `[a > b]` prefix‑in‑identifier claim, which is the pivot of my “containers are safe” conclusion.

P1 or worse: 0
