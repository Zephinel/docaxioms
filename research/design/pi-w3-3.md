# Round 3 review — W3 decision/log guard

Read: `w3-diff.patch`, `w3-diff-r2fix.patch`, `src/{check,decisions,markdown,baseline,profile,git}.mjs`, `test/{rewrite,check,decisions,baseline}.test.mjs`, AD‑21/AD‑22, `modes-impl.md` W3 note, round‑1/2 reports, micromark tokenizer sources in `node_modules`. Ran nothing.

## Round‑2 fixes: what holds

- `linkTargetRanges` + `withoutLinkTargets(text, ranges, from, to)` + the U+0001 mark: right for the full-reference case; callers (history gate `check.mjs:834`, `logParts:299`, `bareCells:55`) all pass one range set and clip correctly; a range cannot cross the log cut (no target spans a heading's line start), and `bareCells`'s `\n\n` split cannot misalign (cells are single-line; `definitionsOf` writes one line per definition, identifiers whitespace-normalized).
- `logParts`: cut at the physical line start of the first dated heading, head/records cut from the intact document. Indented dated heading, blank lines around a part, trailing spaces, BOM, CRLF, quote/list/setext headings, code-block "headings", `## [Unreleased]` in the head: all trace correctly; `startsAt`/`endsAt` newline boundaries reject appends to a record's last line.
- `logFiles(p, has)` with `there = Set(files)`: a `log` item that names a base or current file stays that file after deletion; a glob over two logs; ignored base files skipped; `isLink` on the final component; `files()` one `ls-tree`, mode regex `100644|100755`, project-relative paths, symlinks/submodules out.
- Decisions: link → one finding; outside path → not compared (and `fileFault` reports it); `decisions-unset` one finding, silent when the base profile also named none (`before.length === 0`); `statusText` on every row; missing status cell message; `settings` is provably defined on every branch that indexes `settings.id`/`settings.landedSection` (`after` non-empty ⇒ `settings`); `statusMoves` for every pair of forms and for `partly` extension past a non-id character.

## Findings

**1. P1 — a shortcut or collapsed reference still turns into prose, or prose into a link, undetected.** [src/markdown.mjs:376](/Users/rexxin/Development/docaxioms/src/markdown.mjs:376) (ranges), [src/decisions.mjs:55](/Users/rexxin/Development/docaxioms/src/decisions.mjs:55), [src/check.mjs:299](/Users/rexxin/Development/docaxioms/src/check.mjs:299), [src/check.mjs:834](/Users/rexxin/Development/docaxioms/src/check.mjs:834)

Input: a base decision cell / history record / log record `See [Map]` with `[Map]: plan.md` elsewhere in the file; the branch renames only the definition to `[Other]: plan.md` and leaves the text. Base renders a link labelled `Map`; the candidate renders literal `[Map]`. Both sides normalize to `See [Map]`: a shortcut or collapsed reference has no `referenceString`, and the definition label is (by design) a target. Result: no `decision-rewritten`, no `history-changed`, no `log-rewritten`. `[Map][]` behaves the same. This is the round‑2 P1 fixed only for the full-reference form (`[Map][p]`); the renderer's visible output changes while every gate stays silent. (`bareCells` compounding the hole by dropping the definition chunks is not the cause here — the cell text is identical either way.)

Fix: mark *resolution*, not labels. One edit pass over the parsed text: remove the existing target ranges and insert one mark at the start offset of every resolved `linkReference`/`imageReference` node (mdast has them for shortcut, collapsed and full forms). Use it in `bareCells`, `logParts` and the history gate. Then link `[Map]` ≠ prose `[Map]`; a relabel of a full reference stays allowed (both sides resolved, labels still removed); a relabel of a shortcut reference is reported, correctly, because its visible text changed. Add a test with `[Map]` + `[Map]:` → `[Map]` + `[Other]:`.

**2. P1 — a parent directory replaced by an in-project symlink defeats `isLink`, and after the merge both guards lose the file for good.** [src/check.mjs:156](/Users/rexxin/Development/docaxioms/src/check.mjs:156) (`lstat` of the last component only), [src/check.mjs:742](/Users/rexxin/Development/docaxioms/src/check.mjs:742), [src/check.mjs:875](/Users/rexxin/Development/docaxioms/src/check.mjs:875), [src/baseline.mjs:146](/Users/rexxin/Development/docaxioms/src/baseline.mjs:146)

Input: `git mv docs archive/docs`, then a symlink `docs -> archive/docs`; `docs/decisions.md` and `docs/log.md` untouched. `lstatSync(root/docs/decisions.md)` follows `docs` and sees a regular file, `p.inside` is true, so no `decision-file-linked`, no `log-deleted`, and unchanged rows/logs compare equal — the branch passes. After merge the base tree entry `docs` is mode 120000, so `modeAt`/`inTree` find nothing at `docs/decisions.md`: `decisionRows()` returns zero rows (only W2's note) and `files()` cannot list `docs/log.md`, so the aid silently stops comparing it. From then on a rewrite of any base row or log record passes. The round‑2 fix covers a link at the final component only.

Fix: walk the path components from the project root, `lstat` each prefix, and report at the first symlinked component (same codes, message naming the folder); for the aid, also note a base log path that was dropped because a prefix is a link. Test the replacement plus the following comparison (base now holds the link).

**3. P2 — filling an empty inline link destination is now reported as a rewrite (round‑2 regression from the mark).** [src/markdown.mjs:383](/Users/rexxin/Development/docaxioms/src/markdown.mjs:383)‑401

Input: `[Guide]()` → `[Guide](guide.md)` in a decision cell, a history file or a log record. micromark consumes `()` in `resourceOpen`/`resourceEnd` without emitting any `resourceDestination` token, so the base gets no mark and the candidate gets `\u0001`: `decision-rewritten` / `history-changed` for a pure target change, which both gates allow. Before the mark the two normalized to `[Guide]()` and passed.

Fix: mark a link/image even when its destination token is absent — e.g. in `linkTargetRanges`, for an inline link/image with no `*Destination` token, emit the `resourceMarker` range of the closing `)` (or count link nodes per chunk in `bareCells`). Add a test next to the existing history `()`‑free cases.

**4. P2 — `decision-file-linked` fires on a project that never changed, when the base's decisions file is the same link.** [src/check.mjs:742](/Users/rexxin/Development/docaxioms/src/check.mjs:742)

Input: a project that has always kept `docs/decisions.md` as a symlink to `docs/adr.md`, base tree included. `before` would be 0 rows (W2 refuses links) but the branch returns a gate finding first: "keep it a file where it was" — it never was one, and the only way to pass is to move the file. An untouched project starts failing `check` after upgrading.

Fix: report the link only when `baseline.has(settings.file)` (the base really held a regular file, so rows did become incomparable); otherwise take W2's existing note and compare nothing.

**5. P2 — an ignored literal `log` name falls back to a glob (created by the round‑2 ignore fix).** [src/check.mjs:870](/Users/rexxin/Development/docaxioms/src/check.mjs:870)‑871

Input: `ignore: ["docs/log[1].md"]`, `log: "docs/log[1].md"`, base has `docs/log[1].md` and `docs/log1.md`; branch deletes the configured file and edits `docs/log1.md`. `files` drops the ignored base path before `there` is built, and the path is gone from the working tree, so `logFiles` takes the entry for a pattern and `picomatch` matches the sibling: `log-rewritten` on `docs/log1.md`, while the configured file's deletion is never reported.

Fix: build `there` from `baseline.files()` before applying `ignoredPath`; apply `ignoredPath` only when selecting the files to compare.

**6. P2 — moving a row above `landedSection` hides a status that was already invalid.** [src/decisions.mjs:208](/Users/rexxin/Development/docaxioms/src/decisions.mjs:208)‑211, [src/check.mjs:704](/Users/rexxin/Development/docaxioms/src/check.mjs:704)

Input: base landed row `| D-4 | Port | 9090 | dropped | - |`; branch moves it above `landedSection` unchanged. `cell(row,3) === cell(now,3)`, so the status branch is skipped, and the status check filters on `landed` and skips the row. The `dropped` that the status check reported before W3 is now reported by nothing — the move silences it.

Fix: when a formerly landed row is now above the section, require `statusForm(now.statusText)` even when the cell text did not change.

**7. P3 — the "missing cell" test still only adds a trailing empty cell, so neither `trimmed` nor the `?? ""` default is exercised.** [test/rewrite.test.mjs:110](/Users/rexxin/Development/docaxioms/test/rewrite.test.mjs:110)‑118

Both pairs write the *last* cell empty; `trimmed` drops it from `cells`, and `compared` then never reaches that index. Removing `trimmed` or the `?? ""` fallback keeps the test green, so the comment "inside the row and at its end" overstates. Fix: assert `parseDecisionRows(...)[0].cells.length` and `bare.length` for both rows, and add a landed case where the branch writes the status cell empty and the landing cell present, so `cell(now, 3)` falls back to `""`.

**8. P3 — a whole decisions file deleted is reported as N row deletions that do not name the file.** [src/check.mjs:750](/Users/rexxin/Development/docaxioms/src/check.mjs:750), [src/check.mjs:758](/Users/rexxin/Development/docaxioms/src/check.mjs:758)

Input: `git rm docs/decisions.md` with 5 base rows → five `decision-deleted`, each "put it back, and end a decision by its status instead", beside the decision-numbers `file-unreadable`. Fix: when the current decisions path is not a file and the base had rows, emit one finding naming the file.

**9. P3 — a literal U+0001 can imitate the mark.** [src/markdown.mjs:396](/Users/rexxin/Development/docaxioms/src/markdown.mjs:396)‑401: a cell written `[a][p\u0001b]` with a definition can normalize to the same text as a stripped link. Escape literal U+0001 before comparing (unusual input; the note's "a mark that no text has" is false).

## Could not check

No test run, no git, no benchmarks, no temp repos. So: the suite's greenness; the claimed round‑2 failures on e2fb659; `git ls-tree -r <base> -- .` printing project-relative, cwd-limited paths (reasoned from the `--full-name`/`--full-tree` docs and the new fixture, not observed); `lstat` following a parent symlink (POSIX semantics, not observed); micromark's token output for `()`, shortcut and collapsed references (read in `node_modules`, not executed); cost of `files()` + `logFiles` on a large base tree.

P1 or worse: 2
