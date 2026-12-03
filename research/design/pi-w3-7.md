## What I checked

Round-6 fixes, by reading (no builds, no git, no temp folders):

- **`notOwnFile` rule (src/check.mjs:170-178).** Traced `listed = git ls-files -z --cached --others --exclude-standard` (once, in `project`), `own` built from it, and the two call sites. Verified by construction: a *new* untracked, non-ignored decisions file is in `--others`, so it is own (not reported); a tracked file named by `.gitignore` stays own (`--cached` ignores exclude patterns); a path spelled in another case is not in the set; a child of an indexed gitlink is not in the set (gitlink listed as one entry); a file inside an *untracked* new folder is own; `-z` suppresses C-quoting so non-ASCII names compare as raw UTF-8; `git -C <root>` makes the listing project-relative, so a project inside a larger repository matches; with no repository `listed` is `undefined` and both new checks take the `state === "none"` note path, so `notOwnFile`'s non-git branch is unreachable for them. The `held && baseline.has(held)` gate still covers "the base had no decisions file" and "it was a link in the base" (round-5 P2 not regressed).
- **Footnotes as references.** `definitionsOf` writes `[^id]: -`; `linkTargetRanges` marks both the call and the definition label with `MARK.footnote`, carries no text; `footnoteText` is gone with no dangling import. Repointing a call now compares equal in decisions and logs, as the note says.
- **`carried` line endings.** `escapeMarks` then `/\r\n|\r|\n/g → "\u0001n"`, so a CRLF rewrite of a file no longer changes a multi-line title while a genuine title change still does; a literal U+0001 in a title cannot forge a mark (doubled first).
- Re-traced for regression: `bareCells` part alignment (cells are single-line; definitions are written single-line via `&#10;`/`&#13;`), row pairing incl. duplicate ids, `statusMoves` for every form pair and an invalid base status, `decision-unlanded` selection and message, AD-22 cut at the physical line of the first dated heading (quote/list/setext; heading in code excluded), `startsAt`/`endsAt` line boundaries, `baseline.files()` (blobs only), ignored folders, literal-name-before-ignore, new/deleted logs. `test/self.test.mjs`'s BLOCKING list is untouched, so AD-7 holds for the new gate.

## Findings

**1. P1 — a folder on the way replaced by a symlink (or an unstaged submodule) is not the repository's own, but the new rule says it is; both guards pass.**
`src/check.mjs:174-178` (and the messages at `src/check.mjs:759`, `:900`).

Input: tracked `docs/decisions.md` and `docs/log.md`; in the work tree `mv docs archive && ln -s archive docs` (a plain rename plus `ln`, i.e. *not staged*); the files' contents are unchanged.

Result: `has()` is true and `realpath` stays inside the project, `isLink("docs/decisions.md")` is false (only the final component is `lstat`ed), and `git ls-files --cached` still lists `docs/decisions.md` / `docs/log.md` although `docs` is now a link, because `--cached` reports the index, not the work tree. So `own.has(...)` is true, `notOwnFile` is false, both guards read the unchanged files through the link and report nothing. Once merged, the base tree has a symlink at `docs`, W2's `modeAt` finds no regular file and the rows/records lose their protection for good. This re-opens the round-3 P1 (parent-directory symlink) that the round-6 rewrite replaced; the new test at `test/rewrite.test.mjs:433` uses `git mv`, which drops the index entries and so masks it. The note (`research/design/modes-impl.md:35`) and the finding messages now claim "在链接…文件夹之下" is caught, which is not true.

Fix: keep the exact-name membership test, and before it check every ancestor *below the project root* for a link, e.g.
`if (file.split("/").some((_, i, parts) => isLink(parts.slice(0, i + 1).join("/")))) return true;`
(`isLink(file)` is the last slice, so one walk covers both). Add the unstaged variant to the test — `renameSync` + `symlinkSync`, not `git mv` — and assert `decision-file-linked` and `log-deleted`. The same hole exists for an unstaged nested-repository conversion of `docs`, so state the test in terms of "the folder on the way is not a real directory".

**2. P2 — a footnote's body in the decisions file is compared nowhere, though the note and a test name say it is.**
`src/decisions.mjs:56` (`definitionsOf` writes `[^id]: -`), `src/markdown.mjs:402` (call and definition label are the same mark), `test/rewrite.test.mjs:532`.

Input: base Decided cell `… keep data [^term] …` with `[^term]: seven days` below the table; the branch changes only the definition to `[^term]: seven years`.

Result: every cell compares equal (the call's mark carries nothing) and the definition's text never enters `bareCells` (only its label line is written, then discarded). The gate reports nothing, so what the row tells a reader is silently rewritten. The same edit *is* caught in a history file and a log, because those compare the whole text; the W3 note's clause "脚注本身在它所在的地方比" and the test name "as its footnotes are compared where they are" therefore hold for those two and not for the decisions gate.

Fix: either say so in the note (and rename the test), i.e. "a definition written outside the rows is outside this gate", or carry a per-footnote value that a body edit changes and a repoint does not (the sorted text of the definition body with link targets removed, together with the label, and accept that a rename-with-definition then reads as a change when the call is not renamed with it). If the row-only scope is intended, this is wording only (P3): fix `research/design/modes-impl.md:35` and the test name.

**3. P3 — a valid base status changed to an invalid one is reported twice, while the note says only one check reports it.**
`src/check.mjs:719-722` (the landing/status gate) and `src/check.mjs:785` (the rewrite gate, via `statusMoves` returning false for `!to`).

Input: landed `| D-2 | Cache | on disk | active | [design](design.md#cache) |`; the branch writes `typo` in the status cell. `decision-status` (from the status check) and `decision-status-moved` (from the new gate) both fire on the same line; the note's "当前不合法的由状态检查报" reads as if the gate stays silent there. Deliberate for a row moved above `landedSection` (there the status check does not look), so the code is defensible; the note should say the gate also reports an invalid status where the status check cannot see the row, or the gate should defer when `!to` and the row is landed.

Coverage notes (not findings): no test exercises the round-6 rule with a brand-new untracked decisions file while the base has one, none with a non-ASCII path through `notOwnFile`, and none for the angle-autolink-in-a-footnote change through the *history* gate (only through the log, which shares the code path).

## What I could not check

I ran nothing (no build, tests, git, or reproductions), so suite greenness, the "fails on the commit before it" claims and platform-specific outcomes on macOS/Linux are unverified. `git ls-files` being relative to the project folder, `--cached` keeping entries for work-tree paths that are no longer real directories, and `git ls-tree -r <base> -- .` being folder-relative come from git's documented behaviour and from W2's `modeAt` (which relies on the same relativisation), not from execution here. micromark token shapes (`link`/`image`/`labelText` pairing, footnote calls existing only when defined) I took from the earlier rounds' verified reading of the installed packages and from the passing assertions, not from re-reading `node_modules` this round.

P1 or worse: 1
