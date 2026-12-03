Read-only review, round 6. No builds, no git, no temp files; everything below is from reading the two patches, the tree, and the installed micromark/mdast/remark sources in `node_modules`.

## Round-5 fixes: verified, and where they land

- **Title from the parse tree (`treeOf`).** Sound by construction: mdast builds `position.start` from the very token `tokensOf` reports (`mdast-util-from-markdown/lib/index.js:483-539`, `point(token.start)`), and `treeOf`/`tokensOf` shift both by the same BOM offset (`src/markdown.mjs:30-45`), so `shown.get(waiting.start)`/`shown.get(token.start)` cannot miss for a link, image, reference or footnote call, whatever the container. Quoted and listed content keeps raw offsets; GFM table cells are re-tokenized as chunk text from the first content offset (`micromark-extension-gfm-table/dev/lib/syntax.js:865-900`), so a link inside a cell keys the same way. `node.identifier` is `normalizeIdentifier(...).toLowerCase()` for definitions and references alike (`mdast-util-from-markdown/lib/index.js:852-860`, `mdast-util-gfm-footnote/lib/index.js:56-64`) — the no-break-space case works. Character references and escapes are decoded once in `node.title`; `written` + `&#10;`/`&#13;` round-trips under `parseMarkdown`, and `carried` makes a title's newline a mark, so a decoded blank line can no longer split `bareCells`. Footnote calls exist only when defined (`micromark-extension-gfm-footnote/dev/lib/syntax.js:284-291`), so "unresolved is text" still holds.
- **`held`** (`src/check.mjs:762`) is exactly W2's `(found ?? profile).decisions.file` (`src/baseline.mjs:143,161`); first onboarding and an unusable base profile still fall back to the current file, and a usable base profile that names no decisions file no longer invents one.
- **`notOwnFile`** (`src/check.mjs:170-183`): link part → true before any realpath, so a path under a link never reaches the slice; a missing part falls back to the written spelling; `realpath` of the project root keeps paths project-relative inside a larger repository. Last component still skips the gitlink test, as before.
- **`decision-unlanded`** (`src/check.mjs:796`) now names the base's setting and, only when it differs, the current one, matching the updated assertion.

The fixes are complete except for the limit in finding 1.

## Findings

**1. P2 — a footnote call repointed at a footnote with the same text is silent (round-5 fix incomplete).** `src/markdown.mjs:398` (`notes` map), `:413` (call mark), `src/decisions.mjs:57` (definition written from `footnoteText`).

Input: base cell `| D-2 | Cache | see [^disk] | active | - |` with `[^disk]: kept on disk` and `[^mem]: kept on disk` below the table; the branch changes only the call to `[^mem]` (both definitions kept). Both sides' `bare` cell is `see \u0001^kept on disk\u0001]`; the two written footnote lines are identical and are anyway discarded by `bareCells` (`src/decisions.mjs:71`), so the gate reports nothing, although the call now shows the other footnote and a different number in the rendered page. The brief and the W3 note ("脚注调用改指另一条脚注…算改动") say this is a change.

Fix: either state the limit in the note, or carry something a repoint changes but a rename does not — the footnote's ordinal among the document's footnote definitions (with the caveat that inserting a new definition before existing ones would then flag unrelated calls), or identifier + text and accept that a rename-with-definition becomes a change.

**2. P2 — a link title's line endings are compared, so a CRLF conversion or a rewrap of a multi-line title is a false failure.** `src/markdown.mjs:369` (`carried`), `src/decisions.mjs:53` (`written`).

Input: base (LF) `[p]: guide.md "A\ntitle"` with a protected cell using `[Guide][p]`; the branch rewrites the file with CRLF, changing nothing else. micromark slices a CRLF line ending as `"\r\n"` (`micromark/lib/create-tokenizer.js:574-588`, `preprocess.js:58-59`), so the base title carries `\u0001n` and the current `\u0001r\u0001n`: `decision-rewritten` on that row, though the guard's own CRLF test says line endings are no change. The same happens when a title is only rewrapped `"A\ntitle"` → `"A title"`. History and logs are immune because both `toLf` the whole text first (`src/check.mjs:310,863`); the decisions guard parses the file as stored.

Fix: normalize a carried title's line endings to one mark (`text.replace(/\r\n|\r|\n/g, "\u0001n")` inside `carried`); `written` may keep writing `&#13;&#10;`, so the definition text still round-trips.

**3. P3 — stale comment.** `src/markdown.mjs:370`: "How a reference label finds its definition: case and runs of white space do not count." now sits above `footnoteText`, after the `labelId` it described was deleted. Delete it.

**4. P3 — the W3 note's new submodule clause split its parenthetical.** `research/design/modes-impl.md:35`: "…在基线里是普通文件时报一条失败；大小写不敏感的卷上，按磁盘上的真实名字找子模块（基线只认本仓库的普通文件，合入后这些行就比不到了；profile 改去指一个链接也是；基线里本来就是链接的不报）" — the bracket now explains the submodule lookup rather than the finding it belongs to. Move it back before the "; 大小写不敏感…" clause.

## New P0/P1 anywhere in W3

None found. I re-traced, and they hold: id pairing incl. duplicates in order and across tables; landed rows compare cells 2-3 only, pre-landed the whole row with the `?? ""` fallback; missing vs empty cells; landing/By not compared; `statusMoves` for every form pair (including `by D-4` → `by D-40` and `partly superseded (x by D-4)` → `…(x by D-4.)`, which is allowed but adds no part); invalid base statuses; deletions, prefix/file changes, folder-at-path, unusable base, first onboarding; `logParts`' cut at the physical line of the first dated heading (quote/list/setext, heading in code does not count), `startsAt`/`endsAt` line boundaries, whole-prefix vs head+records, new/deleted/renamed logs, globs, literal names decided from the base before `ignore`, ignored folders; `baseline.files()` (blobs only, project-relative, one git call); `bareCells` part alignment (cells are single-line, written definitions are single-line, carried text holds no real newline) and the test fixtures in `test/check.test.mjs:145-146,161-162,303-312`.

Cost (not a finding): `linkTargetRanges` now parses its text twice (tokens + `treeOf`), and `logParts` parses each text three times (`parseMarkdown` for sections, then the two), so one log costs ~6 full parses per aid run and a decisions file ~3 per side. Only worth revisiting if a project's log is large.

## What I could not check

No run of anything: suite greenness and the "fails on 584b3bd" claims are unverified, and so is the macOS behaviour the new case test depends on — `realpathSync.native` returning the on-disk case on a case-insensitive volume (if it does not, that test would fail on the platform it is meant for; it self-skips on case-sensitive volumes). Token shapes, `identifier` normalisation, CRLF slicing and the table chunk offsets come from reading the installed packages, not from execution.

P1 or worse: 0
