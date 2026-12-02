# W1 round 1 (Pi)

## What I checked

Read the whole diff, `src/decisions.mjs`, `src/markdown.mjs` (`parseMarkdown` return shape, `linksIn`, `definitions`, `extractLinkTargets`, BOM/offset handling), the three call sites (`check.mjs:461-466`, `check.mjs:696-717`, `onboard.mjs:295`, `relaxations.mjs:134-152`), `src/index.mjs`, `package.json` (`exports`, `files`), `docaxioms.json`, the mode/agreed docs, and the cell-token positions in `node_modules/micromark-extension-gfm-table/lib/syntax.js` + `mdast-util-gfm-table/lib/index.js`.

Verified by line-by-line equivalence of both branches against `main`:

- **No caller-visible behaviour change.** AST branch: `landing` was `undefined` iff `!landed || !cells[4]`; now iff `!isLanded || texts[4] === undefined` — same predicate (`texts` maps every cell). The only used predicate is `row.landing !== undefined` (`check.mjs:696`), so `check`'s two decision checks, `onboard`'s `oldRows` (status, line) and `relaxations`' `recorded` (name, status, landingTargets) see identical values. Fallback branch is character-identical logic.
- `status` for AST rows still `toString(cell 4)`; headerless still raw cell 4 — unchanged.
- Cell positions: mdast `tableCell` spans include the leading pipe (and the trailing pipe on the last cell), children cover only content — so the old `landing` really was `"| [x](x.md) |"` and the new slice is the right fix.
- mdast keeps *all* cells of a row (no padding, no truncation; padding/truncation exists only in the HTML renderer and to-markdown), so `cells.length` is the true written count and `cells[5] === undefined` for a 5-cell row under a 6-cell header. The tests pass either way because trailing empties are trimmed — that makes them robust.
- Escaped pipes: AST slice and fallback split both give the raw `\|`; links, reference links, images, inline code inside a cell, multi-link landings: consistent and covered by `test/decisions.test.mjs`.
- BOM: `md.text` keeps the mark and `treeOf` moves every offset by 1, so the slice is on the text as written. CRLF: children end before `\r`, fallback's trailing `"\r"` segment is dropped by `slice(1,-1)`.
- Rows above `landedSection`, rows in other tables, non-decision tables: unchanged.
- Imports/exports: no cycle (`decisions → markdown` only), `toString` no longer imported in `check.mjs` and unused there, `parseMarkdown`/`withoutLinkTargets`/`clash` still used, `package.json` ships `src/`, `exports` only `.` so dropping `citing` from `check.mjs` breaks only internal deep imports (both updated), README/docs name no moved symbol.
- The walkthrough pages still say `check.mjs:205 decisionRows`; they are commit-pinned snapshots (banner test, `test/docaxioms.test.mjs:764`), so that is correct for their commit — not a finding.

Could not check: I did not run tests, the build, or git (so I cannot verify the "since 2026-11-30" claim, or that all 795 tests pass). Cell-position claims come from reading micromark/mdast sources, not from observing output.

## Findings

**1. P2 — `src/decisions.mjs:70,75` (fallback): `cells` is not the cell's Markdown source when a cell holds an HTML comment.**
`lines` come from `md.withoutFencesAndComments`, which blanks comments (filler `""`), so the text is cut out of `texts` (and out of `status`/`landing` — pre-existing there, new for `cells`).
Input (headerless row, e.g. an old decisions table): `| D-1 | q <!-- why --> d | metric | active | [x](y.md) |`
Wrong result: `cells[1] === "q  d"` (comment gone, two spaces left), while the same row under a header gives `"q <!-- why --> d"`. Contradicts the W1 note ("各格的 Markdown 原文") and the "same in both branches" claim.
Fix: use `md.withoutFencesAndComments` only to decide *which* lines are rows and to skip fenced/commented ones, then split the raw line (`md.text`/`md.lines` at the same index) so cells keep comments. Same change fixes `status`/`landing` here.

**2. P2 — `src/decisions.mjs:43`: `by` takes the 6th *cell*, not the By *column*, and nothing reports the header width — W11's rule cannot be implemented.**
mode-agreed §22 requires a report when a row has more cells than the header ("表头没有 By 列"), and reads By only after a By column exists. `parseDecisionRows` returns neither the header cell count nor the raw (pre-trim) cell count, and `trimmed` erases exactly the evidence.
Input: 5-column header + `| D-1 | q | d | active | [x](y.md) | agent (D-1) |`
Wrong result: `by === "agent (D-1)"` although the rendered table has no 6th column (GFM drops it in HTML), and `cells.length === 6` cannot be told apart from a 6-column table's row. A 5-column table with a stray 6th cell therefore either silently counts as `By: agent` or is reported as a malformed By.
Fix: also return `columns` (header cell count, `undefined` for the fallback branch) and the untrimmed width, or return `hasBy`/`by` only when `cells.length <= columns`; record the decision in the W1 note now, before W11 builds on it.

**3. P2 — `src/decisions.mjs:43` with `:63`: `by`/`cells` are raw Markdown while `status` is plain text, so W11 will reject formatted By values.**
Input: `| D-1 | q | d | active | [x](u) | **owner** |` (or `` `owner` ``, or `[owner](u)`).
Wrong result: `by === "**owner**"`; W11's "trim, case-insensitive `owner`; report other values" turns a correctly attributed row into a gate finding "invalid By".
Fix: decide now — either make `by` `toString(cell 6).trim()` (plain text, compare against `owner`/`agent (D-x)` directly) and keep `cells[5]` raw for W3, or state in the W1 note that W11 must strip formatting before comparing. Same question applies to `cells[3]` vs `status`, which currently disagree in kind.

**4. P3 — `src/decisions.mjs:63` and `:40`: "missing and empty normalise to one empty value" holds for `cells` and `by`, not for `status` or `landing`.**
Input: `| D-1 | q | d | |` (empty 4th cell) vs `| D-1 | q | d |` (3 cells).
Wrong result: status `""` vs `undefined`, so `onboard`'s `oldRows` (`onboard.mjs:296`) treats the 3-cell row as a record and the 4-cell row as current; same for `landing` (`""` vs `undefined`) at `check.mjs:696`. Both are unchanged from `main` and probably intended, but the W1 spec sentence reads as if it applied to every field. Fix: say in the W1 note that `status`/`landing` keep the difference on purpose, or normalise and check the onboarding consequence.

**5. P3 — `test/docaxioms.test.mjs:695` + mode-agreed §8:82: the kept `citing()` differs from the agreed form and only the plan note says so.**
mode-agreed §8 (the "落地时照做" list) still prescribes `(?<![\w-])<id>(?![\w-])` and still says `relaxations.mjs` must be changed "同步改". A later session reading it may "fix" the regex and silently break range citations.
Answer to your question: the kept form is **not wrong** for anything the spec names. It is a strict superset of the spec form: it matches everything the spec form matches, plus exactly one class the spec form rejects — a lone hyphen adjacent to the id (`-D-1`, `--D-1`, `D-1-`, `D-1--`). And the spec form is *broken* for the range the spec itself cares about: in `D-1--D-3` the lookahead `[\w-]` rejects `D-1` and the lookbehind rejects `D-3`, i.e. the spec form reads neither end, while the kept form reads both (as the existing test asserts). `#` prefixes, `foo-D-1`, `D-1-beta`, `D-7x` behave as the spec wants.
Fix: correct mode-agreed §8:82 in place to the kept form plus one line of why (a dash on its own bounds a range), and pin the deviation with tests: `citing("D-…")` on `-D-1` (cited today), `D-1-` (cited today), `D-1--D-3` (already), `D-10` when citing `D-1` (not cited).

**6. P3 — `src/decisions.mjs:75`: the fallback drops the last cell when the row has no trailing pipe.**
Input: headerless `| D-1 | q | d | active | [x](y.md)` (no final `|`).
Wrong result: `cells === ["D-1","q","d","active"]`, `landing === undefined` — a row whose landing is written is reported by `check.mjs` as "landing-none". Pre-existing for status/landing in `main`; now it also contradicts "each cell's text".
Fix: split, drop the leading empty segment (guaranteed by `^\| `), then pop the last segment only when it is whitespace-only (the trailing pipe's own segment).

**7. P3 — `src/decisions.mjs:75`: an unescaped `|` inside a cell (code span, HTML attribute, link destination) still shifts the fallback's cells.**
Input: headerless `| D-1 | \`a|b\` | metric | active | [x](y.md) |` → `cells[1] === "` `a"`, `cells[2] === "b`"`. Pre-existing split, but `cells` now exposes it, and these headerless rows are exactly the ones W3 must compare "whole except link targets". It is deterministic on both sides of a comparison, so it risks false *reports* rather than silent passes; still worth a note in the W3 slice (parse the row as a one-row table, or split respecting code spans).

**8. P3 — tests: three gaps worth one line each.**
- No test for an empty 5th cell (`| D-1 | q | d | active |  |`): `check.mjs:696` now depends on `landing !== undefined` where the value is `""`; a later change to `if (row.landing)` would silently skip that row. Pin `landing === ""` and that the row is still checked ("landing-none").
- No test for a 4-cell row (status `""`/`undefined`, `landing` undefined, `cells.length === 4`) or for a row with more cells than its header (relevant to finding 2).
- No CRLF or BOM case for `cells`; the brief asks about them and the spec's W1 list does not. The BOM-at-file-start headerless row is already held by `test/docaxioms.test.mjs:753`; a CRLF row and a BOM + table row would close the gap cheaply.

**9. P3 — wording/duplication in the new module.** `cells` names both the mdast node array (`:55`) and the string array (`:34`); the comment at `:13` says "as written" while the values are trimmed; `escape` now exists three times (`decisions.mjs:5`, `check.mjs:24`, `relaxations.mjs:8`). No correctness impact.

**10. P3 — the public `landing` value changed** (`"| [x](x.md#u) |"` → `"[x](x.md#u)"`) for `decisionRows` from `src/index.mjs`. No caller reads the string, so this is a fix, but the W1 note says "保留现有字段（landing…）" without saying the value was corrected; one clause would save a future reader a `git blame`.

P1 or worse: 0
