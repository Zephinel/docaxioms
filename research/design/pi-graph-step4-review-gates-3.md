**P1 — Skipped non-file index entry counts as a history retirement**

`src/check.mjs:1305` (`records` built from `paths`, which includes raw `p.skipped` from `:318`)

- Input: base has current document `docs/a.md`; history dir is `history`; branch deletes `docs/a.md` and adds `history/a.md` as a symlink (index mode `120000`) or submodule/gitlink (`160000`). Run a sparse checkout that excludes `history/`, so Git marks `history/a.md` skip-worktree.
- What happens: `history/a.md` is absent and not a regular file, so it is not in `p.all`, but raw `p.skipped` contains it. `records` counts it as an added Markdown history file, and `addedHistory` matches its basename `a.md`. The missing `docs/a.md` is treated as retired; the gate passes with only a “banner was not checked” note.
- What should happen: Only skipped index entries that are regular files (`100644` or `100755`) and not ignored by the profile may count as history records. This input should still report `current-doc-deleted docs/a.md`; symlinks, gitlinks and sparse directory entries are not readable Markdown records. Old code failed here because `p.all` only held present regular files.

**Checked:** read `r4b3.diff`, the changed check in `src/check.mjs`, `project()`’s `all`/`skipped` construction, `view.mjs`, `baseline.mjs` (`readBaseline` states/degraded/profileCommit), and the related invariant tests. The dropped `baseline.degraded` and `!baseline.profile` tests at `src/check.mjs:1287` are redundant: `state === "none"` returns earlier, and degraded or missing profile always leaves `profileCommit` undefined while `base` is a commit. No ordinary false-failure path found beyond the accepted skipped-record note.

P0: 0 · P1: 1
