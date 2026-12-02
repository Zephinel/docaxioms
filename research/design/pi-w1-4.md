# W1 round 4 (Pi)

Read `src/decisions.mjs` (whole file), `src/markdown.mjs` (`parseMarkdown`, `htmlComments`, `withoutPrefixes`, `blankRanges`), the four callers, `src/index.mjs`, `test/decisions.test.mjs`, the W1 paragraph + note, round‑3 records, and the installed `micromark`/`mdast-util-*` sources the fix leans on. Branch ref is `5411488` (matches the reflog's round‑4 commit). Nothing executed.

## Round‑3 fixes, verified against their inputs

1. **codex P1 (closing pipe ate the URL).** `| D-1 | q | d | active | [local](rules.md#x) https://example.com/a|` is now a body row of a synthetic table: the trailing pipe is a `tableCellDivider` (`micromark-extension-gfm-table/lib/syntax.js`, `bodyRowBreak`), so the cell content ends before it and both targets are inline children of `nodes[4]`. Also holds for `www&#46;example.com` (the gfm‑autolink transform runs on any text node, `position`-less link included, and `linksIn` reads `node.url`) and for ``code` `` / `<!--` opened in an earlier cell, because the cell's chunk text is parsed on its own. Fixed; tests pin all three.
2. **codex P2 (raw vs visible naming different rows).** `hidden` (:112) tests the raw start against `md.htmlComments`, whose offsets are `text` offsets (`baseOffset + comment.start`, prefixes blanked in place by `withoutPrefixes`, so offsets survive a quote/list prefix). The round‑3 input now yields `[]`; the visible-prefix test is a second, independent gate over the same ranges, so the two cannot disagree the way they did.
3. **codex P2 (quadratic).** One extra parse of all candidates; `within`/`unist-util-visit`/offset slicing gone.
4. **Pi P2 (row in a raw HTML block found no links).** Fixed by the same cell parse; `<div>` fixture present.
5. **Pi P3 (pipe inside a comment unpinned).** Fixture `| D-1 | q <!-- a | b --> d | metric | …` is in the parity loop.

Mechanics I hand-checked: header `|`+`" |"×w` and delimiter `|`+`"-|"×w` give the same cell count for every w≥1 (leading pipe skipped by `headRowStart`, each later pipe/`-` adds one), so the `size !== sizeB` rejection at `headDelimiterCellAfter` cannot fire; the blank line ends the table because `blankLine` is attempted before `flow` (`micromark/lib/initialize/flow.js`), and the walk-back in `start()` does not skip `lineEndingBlank`; every candidate line starts at column 0 with `|`, so the only ways a line is not continued as a row are a blank line or an extra line ending; definition lines are tried by the `document` construct (91) before `flow`/paragraph, so all of them parse; `md.definitions` keys are already `normalizeIdentifier(raw).toLowerCase()` (raw source with escapes/entities intact), so writing them back reproduces the same identifier, and `\`/`<`/`>`/`&`→`\<char>`, `\n`→`&#10;`, `\r`→`&#13;` round-trip through `factoryDestination`'s `enclosed`/`enclosedEscape` plus `decodeString`. Extra cells are never truncated on parse (`mdast-util-gfm-table` has no such logic; `align.length` is serialization only), and the header is the widest row, so nothing we read can be dropped.

## Findings

**P2 — `src/decisions.mjs:47` with `:116‑117`: a candidate line that the parser splits into two rows gives every later row another row's status and landing targets.**

Input (the `␍` is a lone CR inside the second line; the file otherwise uses LF):

```markdown
# Decisions

| D-1 | q | d | active | [x](x.md#u) |␍| D-9 | q | d | withdrawn | [x](x.md#u) |
| D-2 | q | d | active | [y](y.md#v) |
```

Both LF‑lines are candidates, so `lines.length === 2`. Micromark treats `␍` as a line ending, so the synthetic table has three body rows (lines 3, 4, 5) and `rows` holds the D‑1 fragment at index 0, the **D‑9** fragment at index 1, and D‑2 at index 2 — but the lookup is by candidate index (`rows[index]`). Result: D‑2 is emitted with `status: "withdrawn"`, `landingTargets: ["x.md#u"]` (D‑9's cells) and its own `landing: "[y](y.md#v)"`; D‑9 is emitted at all nowhere. Consequences: `check.mjs:704` returns before the landing loop for a non-active status, so **D‑2's landing is never checked** (a gate silently skipped, not a red message); `onboard.mjs:295‑297` counts the D‑2 line as a record, so its imports and links are exempt; D‑9 vanishes from `decision-number`, `decision-unknown` and `recorded`. A shift the other way (D‑9 active) instead borrows D‑9's targets, which can raise `landing-unmentioned`/`landing-external` against D‑2 while never checking D‑2's own link.

Why only CR: every candidate line is at column 0 and starts `|`, so it is always taken as a body row; the only way one line becomes two rows is an extra line ending inside it, and CR is the only one the LF line split leaves in place. CR‑only files (one LF‑line) keep a single candidate, so they misreport one row's `width`/`by`/`cells` rather than shifting; `\r\r\n` files are fine (stripping one CR leaves `\r` before the join's `\n`, i.e. one CRLF).

Fix: don't identify a row by array position. Either make the candidate condition reject a line the rest of the tool cannot split (`!/\r/.test(line)` at `:113`) and say so in the note, or map `rows` by the node's own start line and track each candidate's synthetic line while building `text`; a cheap guard is to compare `toString(nodes[0]).trim()` with the raw line's `name` and use `[]` when they differ (turns the silent misattribution into the loud `status: undefined` path). Full CR support stays the separate `/\r\n|\r|\n/` change.

**P3 — the W1 note and the `asTable` doc comment (`src/decisions.mjs:36`, `research/design/modes-impl.md:31`) say more than the code does.** The note says a CR‑only file's headerless rows "读不到"; in fact a file whose content begins with a row reads one row, with `width`, `by` and `cells` computed over the whole file, and a mixed file gives the P2 above. The comment says the row nodes come back "in the order of `lines`", which holds only while each line is exactly one row. Suggest: "a line that holds a carriage return the tool does not split on is not one row: a headerless table reads it with the wrong width, and a row after it can read another row's status and landing" and "the table's row nodes, by the line they start on".

## Could not check

I did not run `npm run check`, the tests, or any parse. The head tree is taken from `.git/refs/heads/w1-decision-rows` and the reflog message; I cannot prove the worktree equals that tree. The author's 2,700 headed / 588 headerless comparisons and the "old and new agree on this repository's file" claim are unverified — that file is a headed 5‑column table (`docs/decisions.md:5‑7`), so the fallback branch is not exercised by it at all. All micromark/mdast behaviour above is hand-read from `node_modules` (`syntax.js`, `mdast-util-from-markdown`, `mdast-util-gfm-table`, `micromark-factory-destination`, `micromark-util-normalize-identifier`, `micromark/lib/initialize/flow.js`), not observed. I did not re-derive cell-boundary parity for the whole `splitRow`/tokenizer pair beyond the odd/even backslash-run, leading/trailing-pipe and trailing-`\|` cases, and I could not observe whether `normalizeIdentifier` is idempotent for every Unicode case mapping (it is for the cases I traced: `ß`, `ϴ`, `Ǆ`, `İ`).

P1 or worse: 0
