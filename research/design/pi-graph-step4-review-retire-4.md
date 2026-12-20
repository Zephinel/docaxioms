Findings:

**P1 — References inside a linked entry target are never collected or accepted.**
`src/retire.mjs:281` (also `src/retire.mjs:171-180`, `src/retire.mjs:201-207`).

- Input: tracked `CLAUDE.md` is a symlink to `instructions.txt` (or `docaxioms.json` has `entries: ["entry.md"]` and tracked `entry.md` is a symlink to `other`). `instructions.txt` contains `[a](docs/sub/a.md)` or `<!-- pin: docs/sub/a.md -->`. Retire `docs/sub/a.md`.
- Happens: `snapshot`'s `linkedEntries` loads `instructions.txt` for the `@` import scan (`writtenPaths`), but `targets` only scans files that are `.md`, agent-named, log, or named in `profile.entries`. `references()` (line 281) applies the same condition to `p.all`. `instructions.txt` is neither `.md` nor `agentName` nor log nor literally in `profile.entries`, so its Markdown links and pins are never in `refs`; `accept()` builds both sides with the same `references()` and also skips it. Preview has no refusal; `apply` moves the source; the entry's link/pin now points at the removed path.
- Should: linked entry targets (the same set used for imports, and preferably listed symlink entries generally, not only index rows) count as entries in `snapshot`'s `targets` scan and in `references()`, so their links and pins to the source block retirement, and acceptance verifies them.

**P3 — CR-only line endings let a leading status line replace the rest of the document.**
`src/retire.mjs:374-387` (`openStatus.test(line)` with `/m`, then `line.length` from a `split("\n")` line).

- Input: file bytes `Status: open (x)\rBody\rNo title` (lone `\r` endings, no top-level heading), `--status done`.
- Happens: `md.lines` comes from `split("\n")`, so the whole file is one line. The regex with `m` matches `Status: open (x)` before `\r`; `line` is the whole document; `start = 0`, `end = line.length`; the edit replaces the entire document with `Status: done`. The target is written with the body dropped (original bytes remain in the source backup because the source is deleted via backup, so not a P0 by the stated definition). With a heading earlier on the file this normally becomes an overlapping-edit refusal instead.
- Should: compute the status line's end at the next line terminator (`\r`, `\n`, `\r\n`), as the check's line model does, or refuse lone-CR layouts instead of using `line.length`.

**P3 — Printed confirmation command is not shell-safe for a single-token note or source starting with `#`/`-`.**
`src/retire.mjs:719` (`quote`).

- Input: `docaxioms retire docs/sub/a.md --note '#42'` (single token, no spaces).
- Happens: `quote("#42")` returns `#42` unquoted; the printed last line contains `--note #42 --apply v1:...`; in `sh`/`bash` `#42` starts a comment, so the pasted command loses `--apply` and the digest. Similarly a source argument like `-draft.md` is printed unquoted and parsed as an option.
- Should: quote values starting with `#`, `-`, `=` or `~` (or always single-quote).

What I checked by reading and reason:
- `apply` step-by-step with a competing writer at every filesystem call: rename/compare/restore, exclusive `link` publishing, temp cleanup, delete ordering, backup retention. No path found where pre-existing content ends in neither place nor backup; the recreated-source and restore-race paths keep old/competing content.
- `accept`: shared definitions (use/definition pairing, owner offsets, dedup), multiple edits and offsets, BOM, CRLF, unknown validity (opaque alias, misspelled case, unread ignored target, ignored pin target), broken references becoming valid through the new history path, anchors and banner successor passage. Offsets align on BOM/CRLF; unknown validity stays unknown and refuses changes.
- `snapshot`: monorepo root below git root (relative `ls-files`/`ls-tree`/status prefix stripping), linked worktree git dir, untracked files, profile/git ignores, spaces/non-Latin names, case-folded destination occupancy and aliases. No concrete P0/P1 found there besides the linked-entry reference gap.
- I could not run the CLI or tests (read-only tools only), and did not empirically exercise a case-insensitive volume or a real monorepo/worktree checkout; those parts are reasoned from the git and filesystem calls in the code.

P0: 0, P1: 1
