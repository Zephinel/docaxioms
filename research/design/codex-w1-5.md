# W1 round 5 (codex)

I found one P1 at `e2e1a17`. Removing a table header can make the landing gate validate a different document from the one the decision cites.

1. **P1 — The synthetic table writes decoded labels, which can change a link’s target or a decision’s status.** Consider this input:

   ```markdown
   | D-1 | q | d | active | [here][a&b] |

   [a&amp;b]: approved.md#x
   [a&b]: missing.md#x
   ```

   With a header, the two definitions have distinct identifiers and the landing resolves to `missing.md#x`. Without a header, `asTable` emits `[a&b]` twice. The first definition wins, so the gate checks `approved.md#x` and can pass if that passage mentions `D-1`, even when `missing.md` does not exist.

   The same cause affects footnotes. With `active[^a&amp;b]` and `[^a&amp;b]: checked`, the headed status is `active`. The synthetic definition becomes `[^a&b]: -`, so the headerless status retains the text `active[^a&b]`. That produces `decision-status` and makes `recorded` skip the row.

   **Fix:** carry the parser’s raw label token spelling and preserve definition order. The installed compiler assigns decoded text to `label` and derives `identifier` separately from the source token. Add headed/headerless assertions for the two distinct targets above and for an entity-bearing footnote. [Serialization](/Users/rexxin/Development/docaxioms/src/decisions.mjs:45) · [Link-label compiler](/Users/rexxin/Development/docaxioms/node_modules/mdast-util-from-markdown/lib/index.js:629) · [Footnote-label compiler](/Users/rexxin/Development/docaxioms/node_modules/mdast-util-gfm-footnote/lib/index.js:82)

2. **P2 — The comment cursor fixes the range scan, but the synthetic parse still does quadratic work on the round‑4 input.** For 1,000 headerless rows with one trailing `<!-- note -->` each, the cursor advances past each comment at most once. During `parseMarkdown(text)`, however, each comment’s line number is computed by slicing and splitting the entire prefix before it. The synthetic pass alone processes roughly half a million preceding row lines. Compute comment line numbers from a shared line-start index, or use a table parse that only collects the row nodes and link targets needed here. [Synthetic parse](/Users/rexxin/Development/docaxioms/src/decisions.mjs:49) · [Repeated prefix scan](/Users/rexxin/Development/docaxioms/src/markdown.mjs:118)

3. **P2, also present on `main` — A lone CR in earlier prose can duplicate a later headed row.** Take `intro\rmore\n\n`, where the escapes denote actual line endings, followed by a one-column table `| Id |`, `|---|`, `| D-1 |` on successive LF lines. The AST records `D-1` on line 6. The fallback sees the same source row on LF line 5 and adds it again, producing a false `decision-duplicate`. The round‑5 guard fixes the reported CR *inside a candidate*, but this candidate contains no CR. Deduplicate by source offset and use one line-number convention for reporting and section comparisons. [AST insertion](/Users/rexxin/Development/docaxioms/src/decisions.mjs:99) · [Fallback lookup](/Users/rexxin/Development/docaxioms/src/decisions.mjs:118)

**Round‑4 verification.** By inspection, `active[^why]` now yields `active`, `[tag\ ]` retains its target, and the 500-`ß` label stays within the input-length limit. The one-cell header removes the `Math.max` argument-limit failure. The installed body tokenizer reads cells past the header width, including empty trailing cells. On Pi’s exact mixed-CR input, the malformed candidate is skipped and `D-2` keeps its own status and target. The cursor handles comments on skipped lines, comments spanning a candidate start, and first-line BOM offsets. [Parser and cursor](/Users/rexxin/Development/docaxioms/src/decisions.mjs:103) · [GFM body tokenizer](/Users/rexxin/Development/docaxioms/node_modules/micromark-extension-gfm-table/lib/syntax.js:510)

I also traced definitions inside quotes and lists, ordinary multiline link labels, case and Unicode normalization, and duplicate precedence. An ordinary multiline label such as `[two` followed by `words]` retains the normalized key `two words`. GFM footnotes reject literal label whitespace, though encoded whitespace can encounter finding 1. I checked both decision checks, onboard’s `oldRows`, relaxations’ `recorded`, and the package export across `760a045..e2e1a17`. This was source inspection only. I did not execute the parser, build, tests, benchmarks, or historical comparison corpus, and created no files or temporary folders.

P1 or worse: 1