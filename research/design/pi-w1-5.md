# W1 round 5 (Pi)

## What I checked

Round‑4 fixes, against their own inputs:

1. **codex P1 (footnote in a headerless status).** `asTable` now collects `footnoteDefinition` nodes (`src/decisions.mjs:45`) and GFM's `document` construct list is combined with `add !== 'after'` inserted *before* core `definition` (`micromark-util-combine-extensions/index.js:88‑98`), so `[^label]: -` is a footnote definition, never a link definition. Definitions are written after the rows, and footnote *calls* are resolved during `postprocess` subtokenization (`micromark-util-subtokenize/index.js:68`, `micromark-extension-gfm-footnote/dev/lib/syntax.js:60‑62`, `236‑240`), i.e. after all block tokenizers ran — so a call in a cell does see a definition written below it. `[^why]` therefore contributes no `toString` text and `status` is `active`, as under a header. Fix holds.
2. **codex P2 (`tag\ ` label).** `\ ` is not a `characterEscape` (`micromark/lib/constructs.js:50‑54`), so `sliceSerialize`/buffer leave the backslash in place and `node.label` really is `tag\ `. Writing it back reproduces the same `normalizeIdentifier` result. The 500‑×‑`ß` label also survives now. Fix holds *for labels without real escapes* — see the finding.
3. **codex P2 (comment scan).** One cursor, advanced only when `comments[next].end <= at`; `at` rises monotonically per line, and `html` nodes and the comments inside one `html` node cannot overlap (`parseMarkdown` offsets are `md.text` offsets, `withoutPrefixes` blanks in place), so the cursor can only be behind. A comment that *starts* before a candidate but ends after it is caught by `start <= at`. Comments on non‑candidate lines are skipped past on the next candidate. Comment on the byte‑order‑mark line: `at = 1` and the html node's offsets are shifted by 1 (`markdown.mjs` `treeOf`), so the range is comparable; a row can never share offset 1 with a `<!--`. Correct.
4. **codex P2 (`Math.max`).** Header is now `| |` + `|-|`. Hand‑traced `headRowBreak`/`headDelimiter*`: `size = 1` (cells), `sizeB = 2 > 1` at the header's line ending, delimiter `sizeB = 1`, so `size === sizeB` and the table parses with one column; `bodyRowStart` is taken after `tableHead`/`tableRow` and `bodyRowBreak` splits on every unescaped pipe with no width check, and `mdast-util-gfm-table` `enterRow` pushes every `tableCell` (no truncation against `align`). Rows of width 1 and width > header both fine; `columns` stays `undefined` for the fallback.
5. **Pi P2 (lone CR).** `line.includes("\r")` after stripping one trailing CR drops the line, so it never enters `lines`, so no index shift. `\r\r\n` lines are dropped too (documented), which is conservative, not wrong.

Also checked and found in order: duplicate identifiers (first wins in `md.definitions` and in the written list, both preorder = source order); definitions and footnote definitions inside block quotes/list items (`visit` finds them; writing at top level keeps the identifier); multi‑line labels (raw↔raw, and identifiers ignore whitespace); destination escaping (`\ < > &` and `&#10;`/`&#13;` round‑trip because `node.url` is *decoded* — subtokenized `string` content, `definitionDestinationString: buffer` + `characterEscape`/`characterReference` handlers); empty destination `<>`; drawn‑out BOM handling (`from` applied to both `md.text` and `visible`); the new `[^label]: -` never being read as a link definition; and every caller (`check.mjs:461,696`, `relaxations.mjs:134`, `onboard.mjs:295`, `index.mjs:2`) plus `citing` (leader `\w`/`\w-`, trailer `\w`/`-\w`).

## Findings

**P2 — `src/decisions.mjs:44‑45` (with `test/decisions.test.mjs:180` and the note at `research/design/modes-impl.md:31`): definitions are written from the *decoded* label, so any label with a character escape or a character reference loses its identifier.**

`node.label` is the *string value*, not the source spelling: mdast-util-to-markdown's own comment (`node_modules/mdast-util-to-markdown/lib/util/association.js:11‑17`) says "the `label` of an association is the string value: character escapes and references work", and mdast-util-from-markdown builds a definition's `label` from `this.resume()` of a buffered `chunkString` that is subtokenized as `string` content, where `characterEscape: onenterdata` + `characterEscapeValue: onexitdata` (`lib/index.js:100‑101,144`) drop the backslash and `characterReference*` decodes entities — while the `identifier` that matching uses is `normalizeIdentifier(this.sliceSerialize(token))`, i.e. **raw** (`lib/index.js:629‑634`). So only `\` + non‑punctuation (the `tag\ ` case) survives; real escapes do not.

Input (headerless, as in the W1 tests):

```markdown
# Decisions

| D-1 | q | d | active | [here][a\]b] |

[a\]b]: rules.md#x
```

Under a header: definition identifier `normalizeIdentifier("a\\]b")`, reference identifier the same → `landing: "[here][a\\]b]"`, `landingTargets: ["rules.md#x"]`. Headerless: `node.label` is `a]b`, so the synthetic document holds `[a]b]: <rules.md#x>`, which closes its label at the first `]`, expects `:` and sees `b` — no definition at all. Result: `landingTargets: []` → `check.mjs:706` reports the gate finding `landing-none` for an active decision; `relaxations.mjs:134‑150` never reads the `docaxioms-allow` block at that landing (the relaxation silently goes pending); `onboard` loses the landing. Same for `[tag\_one]`, `[a&amp;b]`, `[\^a]` (rewritten as `[^a]: …`, which is now a *footnote* definition), and for a footnote label in a status cell, e.g. `active[^a\]b]` → the call is no longer a footnote call, so `status` becomes `active[^a\]b]` and `decision-status` fires.

Note this is a regression against round 4 for this class: writing `node.identifier` reproduced `\]`, `\&`, `&amp;` correctly (its only failures were a trailing `\` and >999 after case mapping). The fix is not to go back but to write the label from the source: pass `md.text` to `asTable` and, for each node, take the raw text from `node.position.start.offset + 1` (definition) or `+ 2` (footnote definition) up to the first `]` preceded by an even run of backslashes; write that. Then "as written" is true for every label the parser accepts, and the `tag\ ` / long‑label cases stay fixed.

**P3 — same cause, two phrases.** `src/decisions.mjs:36` ("by its label as written") and `research/design/modes-impl.md:31` ("按写出的标签") say the label is carried as written; it is carried decoded. Reword after the fix above, or now to "by its label" (no "as written").

## Could not check

Nothing was executed: no `npm run check`, no tests, no parse of any input. All parser behaviour above is hand‑read from `micromark`, `micromark-extension-gfm-table`, `micromark-extension-gfm-footnote`, `mdast-util-from-markdown`, `mdast-util-gfm-table`, `mdast-util-to-markdown` and `unist-util-visit` in `node_modules`. I could not confirm that the round‑5 tests actually pass, that the worktree equals the branch head, or the author's parity sweeps. The `| |` header trace and the `characterEscape` decoding trace are the two places where a run would settle the question immediately; both are the pivot of the finding and of fix #4.

P1 or worse: 0
