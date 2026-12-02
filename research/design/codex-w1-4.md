# W1 round 4 (codex)

At `5411488`, the round-3 closing-pipe case is fixed by inspection. I found one P1 in the new headerless status handling and three P2s.

1. **P1 — A footnote on `active` changes the gate result when the header is removed.** Given the row below, the headed parse recognizes `[^why]` as a footnote reference. `toString` contributes no text for that node, so `status` is `active`. The synthetic document receives only ordinary link definitions. Its status is therefore `active[^why]`, which triggers `decision-status` and causes `relaxations` to skip the row. Carry recognized footnote labels into the synthetic parse and pin the status and gate result for both forms. [src/decisions.mjs:116](/Users/rexxin/Development/docaxioms/src/decisions.mjs:116) · [status gate](/Users/rexxin/Development/docaxioms/src/check.mjs:702) · [relaxations](/Users/rexxin/Development/docaxioms/src/relaxations.mjs:134)

   ```markdown
   | D-1 | q | d | active[^why] | [x](rules.md#x) |

   [^why]: Confirmed at review.
   ```

2. **P2 — Serializing a normalized reference label can invalidate its definition.** In the example below, the space after each backslash is significant. The original label is valid and normalizes to `tag\`. Line 42 emits `[tag\]: <rules.md#x>`, where the backslash now escapes the closing bracket. The headed row resolves `rules.md#x`. The headerless row gets `landingTargets: []` and a false `landing-none`. Preserve the original label spelling when writing definitions. This also handles a valid 500-character label made of `ß`, whose normalized spelling expands to 1,000 characters and exceeds the parser’s 999-character limit. [src/decisions.mjs:42](/Users/rexxin/Development/docaxioms/src/decisions.mjs:42)

   ```markdown
   | D-1 | q | d | active | [here][tag\ ] |

   [tag\ ]: rules.md#x
   ```

3. **P2 — The comment check scans every comment for every source line.** For 1,000 decision rows each containing one trailing `<!-- note -->`, every row start lies outside every comment. Those row lines alone cause 1,000,000 range checks per `decisionRows` call. This also happens on headed rows already collected by the AST pass. Check candidate eligibility first and advance a cursor through source-ordered comment ranges as line offsets increase. [src/decisions.mjs:109](/Users/rexxin/Development/docaxioms/src/decisions.mjs:109)

4. **P2 — The width calculation can throw on a large headerless file.** For 200,000 headerless lines of the form `| D-1 |`, `Math.max(...lines.map(...))` attempts a call with 200,000 arguments. Once V8’s argument limit is exceeded, parsing throws before it returns any rows. A fixed one-column synthetic header removes the limit and the extra split of every row. The installed GFM body tokenizer reads written cells past the header width. [src/decisions.mjs:40](/Users/rexxin/Development/docaxioms/src/decisions.mjs:40) · [GFM body tokenizer](/Users/rexxin/Development/docaxioms/node_modules/micromark-extension-gfm-table/lib/syntax.js:510)

**Round-3 verification.** I hand-traced the closing-pipe input to both `rules.md#x` and `https://example.com/a`, so the external landing reaches the gate. The raw `<div>` row, positionless `www&#46;example.com`, and link following a code span or comment opened in an earlier cell now use the landing cell’s own tree. The mid-line comment-end input emits no row. The comment-pipe input is present in the parity fixture. The per-row whole-tree walk is gone. Bare-CR headerless behavior remains deferred as documented.

I also checked width one, mixed widths, missing and empty cells, line mapping, fences, BOM, CRLF, destination escaping, both decision checks, `oldRows`, `recorded`, and the package export. For LF and CRLF, every admitted candidate starts in column one with a literal pipe, so I found no candidate that interrupts the synthetic table. The repository’s headed rows follow the same extraction as `aa5e819`. Against `main`, the public `landing` value deliberately changes because it now omits the table delimiters.

This was a static review of `760a045..5411488`. I did not run the parser, build, tests, benchmarks, or the reported 2,700/588 comparisons, and did not create files or temporary folders.

P1 or worse: 1