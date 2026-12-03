# W3 round-4 review — decisions and logs guard

## What I read, and one thing that does not line up

I read the spec (`research/design/w3-review1.md`), both patches (`w3-diff.patch`, `w3-diff-r3fix.patch`), and the tree: `src/decisions.mjs`, `src/markdown.mjs`, `src/check.mjs`, `src/baseline.mjs`, `test/rewrite.test.mjs`, `test/check.test.mjs`, `test/decisions.test.mjs`, `test/anchors.test.mjs`, plus the AD-21/AD-22 rows and `AGENTS.md`. I ran nothing.

**The working tree is not what the patches contain, and not what `refs/heads/w3-decision-guard` (bd1fe145) published to me.** `src/markdown.mjs` on disk has a third `linkTargetRanges` (title marks, footnote-label marks); `src/check.mjs` on disk keeps `isLink` narrow (single file) and adds a `notOwnFile` helper used by both W3 checks. Neither is in either patch. Someone is editing the tree, or the patches are stale. Findings below cite the patched line numbers and say what the tree does where they differ.

## P1 — the tree's `src/markdown.mjs` fails two existing tests

**P1 (state, verify first).** `src/markdown.mjs:367-431` (tree only). `MARK.title` (`\u0001"`) is emitted for **every** link's closing mark, whether or not the link has a title:

```js
const title = end.title ?? titles.get(labelId(end.reference ?? end.label)) ?? "";
ranges.push([end.start, end.end, `${MARK.title}${escapeMarks(title)}${MARK.end}`]);
```

Input `withoutLinkTargets("\uFEFFUse [abc](one.md) now.\n")` yields `"\uFEFFUse \u0001[abc\u0001\"\u0001] now.\n"`; `test/anchors.test.mjs:205` expects `"\uFEFFUse \u0001[abc\u0001] now.\n"`. Same break in `test/decisions.test.mjs:25` (`bare` expects `"\u0001[design\u0001]"`, gets `"\u0001[design\u0001\"\u0001]"`). So `npm run check` cannot pass on this tree, and the round-3 fix as described in the brief ("all but its `labelText` and its title", `MARK = {link, image, end, definition, autolink}`) is not what is on disk. Two further defects in that unused slot: `titles.get(labelId(end.reference ?? end.label))` gives an **inline** link the title of an unrelated definition whose label happens to equal the link's text (`[design](design.md)` + `[design]: other.md "T"` ⇒ title `"T"`), and a title-less link still gains a title mark. Fix: commit one version, and if titles are to be carried, emit the mark only when a title exists (`title ? mark+title+end : end`) and update `test/anchors.test.mjs:205`, `test/decisions.test.mjs:25`, and add the title-move test.

## P2 — a title moved between the link and its definition is a rewrite

**P2.** `src/markdown.mjs:379-421` (committed version: the title is left visible, nothing else about it is normalised), `src/check.mjs:766-780`, `src/check.mjs:873-893`.

Input: base decided cell `Ported, see [design](design.md "The design")`; branch writes `Ported, see [design][d]` with `[d]: design.md "The design"` at the end of the file. The reader gets the same link, same text, same target, same title. Base bare cell `Ported, see \u0001[design\u0001]"The design"\u0001]`, now `Ported, see \u0001[design\u0001]` ⇒ `decision-rewritten`, which **fails the gate** ("only its link targets and its form may change" is the intent, and form did change). Same in a log record (`log-rewritten`). The title is also the only part of a link whose *position* is compared, so `[a](u "t")` → `[a](u 't')` differs only by quoting style and is reported too. Fix: carry the title inside the closing mark at the link's end (what the uncommitted tree version does, once its unconditional emission is fixed), so its position stops mattering and only its text is compared.

## P2 — a landed row moved above `landedSection` leaves both gates, silently

**P2 (may be decided already; the landing consequence is not in the note).** `src/decisions.mjs:211-212`, `src/check.mjs:766`.

Input: base `docs/decisions.md` under `## Now`:

```
| D-2 | Cache | disk | active | [design](design.md#cache) |
```

Branch moves that exact line (cells byte-identical) above `## Now`. Result: `decision-status-moved` is not raised (round 3's own test at `test/rewrite.test.mjs:210` asserts this), and the "a decision links to where it landed" gate filters on `row.landed`, so the row is now read by neither the status check nor the landing check — an `active` decision can drop out of the landing requirement without any status and with no finding anywhere. The same row moved the other way (old row into the landed section to end it by a status) fails with `decision-rewritten`, so the two directions are not symmetric. Fix: one finding (or at least a note) for a base landed row that is no longer landed, e.g. `decision-unlanded`: "the row is now above `<landedSection>`, where its status and landing are not checked; keep it where it was".

## P3 — the status message misdescribes an unchanged status cell

**P3.** `src/check.mjs:769-771`.

Input: base row whose status is already invalid (`dropped`), moved above `## Now` with the status cell unchanged (`test/rewrite.test.mjs:445`). Message: `D-2: its status went from "dropped" to "dropped"; a status moves only forward: … Put the status back, and record a correction …`. Nothing moved and nothing can be put back. Fix: branch on `cell(row,3) === cell(now,3)`: say the row is now above the landed section (or that heading no longer matches), that its status is not read there, and that it must still be one of the four forms — and keep the "went from X to Y" wording for an actual cell change.

## P3 — `isLink` is now a per-segment walk called for every tracked file

**P3 (committed version only).** `src/check.mjs:156-158` and `src/check.mjs:167-169`.

`isLink` now `lstat`s every prefix of every path, and `linked` calls it for every entry of `git ls-files` on every `check`/`onboard`/`garden` run: a repo with 20k tracked files at depth 3 pays ~60k stats instead of 20k, before any W3 comparison. It also widens `linked`/`agentFiles` from "this file is a link" to "this file or a folder above it is a link", i.e. a behaviour change to the budget/agent-file path for a W3 reason. Fix: leave `isLink` as it was and add a separate helper for the guard (the tree's `notOwnFile` is that), memoising per folder.

## P3 — footnote labels are not link targets, though reference labels now are

**P3.** `src/markdown.mjs:379-421`.

Input: history file `See [^n].` + `[^n]: note`, branch renames `n` to `m` everywhere. Reader sees the same footnote, and the identical relabel of a reference link is allowed (`test/check.test.mjs:343`), but the footnote relabel is a `history` failure and, in a decision cell, `decision-rewritten`. Fix: mark `gfmFootnoteCall` and footnote-definition labels, as the tree version already does (`MARK.footnote`).

Related, same class, no separate severity: in a log, swapping a record's link between reference and inline form (`[a][p]` + `[p]: u` ↔ `[a](u)`) is `log-rewritten`, because the definition line lives in the compared text; in a decision *cell* the same swap is allowed, because the definition is outside the cell. The log message could say that a definition's presence and position are records too.

## P3 — `decision-file-linked` shadows the row comparison

`src/check.mjs:744-745`. A base decisions file replaced by a symlink to a file that still holds every row inside the repository fails the gate as `decision-file-linked` ("keep it a file of this repository") even though nothing was lost. Given the W2 baseline reads only regular blobs, flagging is defensible; the message should say *why* (the base tree can no longer read those rows) rather than implying the rows are gone, and mention that a link is fine for anything the guards do not compare.

## Round-3 fixes I verified as right

- The mark scheme is unambiguous: `escapeMarks` doubles a literal U+0001 in kept text, marks are U+0001 plus a punctuation character, and the only way to emit `\u0001[` is a link. `[Map][p]` → `[Map][]` (definition renamed away) now differs; `[Map][p]` → `[Map][q]` with `[q]` renamed to match does not; an empty destination filled does not; `[Guide]()` vs `[Guide](guide.md)` reads the same; a literal U+0001 in a cell cannot imitate a mark (traced on paper).
- Nested image in a link: `[![alt](i.png)](u)` keeps `alt` and marks `[![` and `](i.png)](u)`, so it is distinguishable from plain `alt` (and, as noted above, not from `[alt](u)` — the link-to-image-inside conversion is invisible; extremely rare, P3, no separate entry).
- An image and a link with the same text differ (`\u0001!` vs `\u0001[`).
- `bareCells`: cells carry no line feeds, marks carry none, `definitionsOf` writes one line each, so the `\n\n` split and `slice(2)` stay aligned; the "x " prefix keeps `[a]: b`, `-`, `*` and `<div>` from starting a block; one parse per document, so a reference in a cell resolves against the document's definitions.
- `p.isLink(settings.file) && baseline.has(settings.file)`: a folder on the way made into a link is reported; a file that was a link in the base is not (base blobs only), and the log aid's `log-deleted` matches.
- `decision-file-deleted`: one finding naming file and row count, suppressed when the base profile named a different file. A path that leads outside, or a folder at that path, still falls to the decision-numbers check, as the comment says; I confirmed that check reports both (`fileFault`, `src/check.mjs:478`).
- A row moved above `landedSection` must hold a valid status even when its cell did not change — implemented, tested, and the reading of `**withdrawn**` through `toString` is right.
- Literal log names are decided from the base's files before `ignore` (`there` from `baseline.files()`, `files` filtered after): `docs/log[1].md` stays one file after deletion, and an ignored log is not compared.
- `logParts`: LF, byte order mark, CRLF, trailing spaces and blank lines are normalised; the boundary is cut at the line start, so a heading in a quote, a list or a setext heading is handled (tests cover all four); fixing `at` at the *first* dated heading makes prepending the base's records a valid suffix; `startsAt`/`endsAt` really do require a line break at the cut, so `A`→`AB` and `A`→`BA` are caught; a stale `title` moved into the head is reported, as AD-22 says.
- `withdrawn (<when, why>)` finality, `partly superseded` parts extending only past a non-id separator (`by D-4` → `by D-40` rejected), invalid base status may become a valid one, and each side's status read with its own id prefix — all match AD-21 and have tests.

## Test gaps (no severity of their own)

No test for a title that moves between the link and its definition (finding 2), none for an inline link's title versus a definition's title, none that the tree's title-mark shape is expected. Nothing asserts the *message* of `decision-status-moved` for the unchanged-invalid-status case (finding P3) — the test checks codes only, which is how the wrong message survived. No test for a base landed row that is now above `landedSection` as a *landing* consequence (only as a status one). No test for a decisions file deleted where the base profile also named another file (the `moved` suppression) and the new path is missing too. No test for an empty base log, or for a log whose base records end in a blank line then a new record is prepended. No test for a *second* decisions table with the same ids (pairing order across tables) although the arrangement is described in the note.

## What I could not check

No build or test run (read-only), so the two failing assertions in finding 1 are derived by hand from the code, not observed. Micromark token shapes for pathological inputs (`link` enter with no following `labelText`; GFM literal autolinks `www.`/`https://` producing no `link` token) come from my knowledge of micromark, not from this repo's version; if a `link` token can occur without a `labelText`, `shown.start` throws and the gate errors out (fail-closed, but for the wrong reason). I could not tell whether the uncommitted tree state is an intended round-4 fix or an interrupted edit.

P1 or worse: 1
