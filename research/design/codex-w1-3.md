# W1 round 3 (codex)

**One P1 remains at `aa5e819`.** A headerless row can pass the landing gate even though the same row under a header correctly fails it.

### Findings

1. **P1 — A closing pipe can hide an external landing.** Consider this headerless row, with no space before the closing pipe:

   ```markdown
   | D-1 | q | d | active | [local](rules.md#x) https://example.com/a|
   ```

   In the document paragraph, the GFM autolink consumes the final `|`. Its end offset is therefore one character beyond the landing cell, and `within` drops the entire URL. `landingTargets` contains only `rules.md#x`. If that passage mentions `D-1`, the gate passes. Under a header, the table parser removes the separator before parsing inline content, so both targets reach the gate and it reports `landing-external`.

   The same extraction also drops `www&#46;example.com` even with normal padding. GFM creates that link without a position, and the surrounding paragraph extends outside the cell. A code span or inline HTML comment crossing a separator can likewise hide a local link that the headed row recognizes. Parse the headerless landing in GFM table-cell context with the document’s definitions available during inline parsing. Pin the exact target list for both forms of the row. [src/decisions.mjs:112](/Users/rexxin/Development/docaxioms/src/decisions.mjs:112) · [autolink tokenizer](/Users/rexxin/Development/docaxioms/node_modules/micromark-extension-gfm-autolink-literal/lib/syntax.js:567) · [landing gate](/Users/rexxin/Development/docaxioms/src/check.mjs:707)

2. **P2 — The raw and visible matches can identify different rows.** In this input, the second line begins inside a comment:

   ```markdown
   <!-- hidden
   | D-1 | q | d | active | [wrong](wrong.md) | -->| D-2 | q | d | active | [right](right.md) |
   ```

   The visible line starts with `| D-2 |`. The raw line passes the separate prefix test with `| D-1 |`. The emitted row consequently has `name === "D-2"`, `cells[0] === "D-1"` and `landing === "[wrong](wrong.md)"`. Under the documented selection rule this line should emit no row, because its source opening pipe is inside the comment. Check visibility at the raw opening pipe’s offset and derive the ID and cells from that same source occurrence. Comparing the two ID strings alone would still fail when both spellings use the same ID. [src/decisions.mjs:106](/Users/rexxin/Development/docaxioms/src/decisions.mjs:106)

3. **P2 — Bare CR still merges or drops headerless rows.** With `intro\r| D-1 | q | d | active | [x](x.md) |` and a literal CR, the fallback sees one line beginning with `intro` and returns no decision. If the file starts with a decision instead, a second CR-separated row can become extra cells of the first. The round‑2 **headed** input is fixed by slicing `rowNode.position`. Use CR, LF and CRLF boundaries consistently for fallback line starts and visibility, including when masking comments or fences. [src/decisions.mjs:98](/Users/rexxin/Development/docaxioms/src/decisions.mjs:98) · [src/markdown.mjs:133](/Users/rexxin/Development/docaxioms/src/markdown.mjs:133)

4. **P2 — Headerless landing extraction now does quadratic work.** For 1,000 headerless decisions with one ordinary local link each, `within` starts 1,000 full-document traversals. It descends into unrelated rows on every traversal. Parsing each landing once in cell context, as in finding 1, also removes this cost. This is a source-level complexity finding; elapsed time was not measured. [src/decisions.mjs:124](/Users/rexxin/Development/docaxioms/src/decisions.mjs:124)

### Round‑2 verification

I traced the original inputs against `760a045..aa5e819` on a clean `w1-decision-rows` worktree. The single-line `<!--old-->| D-1 |` input is rejected. A pipe inside a comment splits the raw cells as it does under a header, and a status comment reaches the whitelist as documented. An inline comment followed by `[here](rules.md#x)` in the landing now preserves that link. Reference landings use the document’s parsed definition, including a decoded newline in the URL. The fallback no longer appends definitions after an open fence or comment. The public `extractLinkTargets` implementation is identical to `main` and has no remaining in-repository production caller.

I hand-traced `splitRow` for odd and even backslash runs, optional outer pipes, a single pipe, an empty line, tabs, all-padding cells and U+00A0. A single pipe and an empty line cannot emit a decision. The empty sixth cell gives `width === 6` under a five-column header while normalized `cells.length` stays five. The two-backslash fixture now puts the pipe immediately after the backslashes. BOM and CRLF offsets align with the parser’s adjusted positions. For a linked image wholly inside a cell, `within` selects the outer link once and `md.linksIn` visits both targets.

I checked both decision checks, onboard’s `oldRows`, relaxations’ `recorded`, and the package re-export. I did not run a build, tests, the parser, or the reported 2,700/588 comparisons. For the repository-file comparison, the base matters: against round 2, the headed rows retain the same extraction logic for this LF file. Against `main`, public `landing` deliberately differs even for `AD-1`, because `main` included the cell delimiters. [Repository decision row](/Users/rexxin/Development/docaxioms/docs/decisions.md:7)

P1 or worse: 1