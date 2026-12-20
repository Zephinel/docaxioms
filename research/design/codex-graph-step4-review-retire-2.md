## Findings

**P0 — A competing file can be overwritten in the backup.** `src/retire.mjs:654–655`

1. `apply` checks that `<backup>/log.md` does not exist.
2. Another writer creates `<backup>/log.md` containing `other`.
3. `renameSync(path, saved)` replaces that file on POSIX.

The competing content is gone from both locations. The absence check and rename are separate operations. The backup move needs atomic no-replace semantics. The existing race test writes to the rename’s source, so it misses this interleaving.

**P0 — Publishing can delete a competing replacement of the temporary file.** `src/retire.mjs:620–627`

1. The hard link publishes `old/a.md`, and `matches` succeeds.
2. Another writer replaces the temporary name in the backup directory with a different file containing `other`.
3. `unlinkSync(temp)` deletes that replacement.
4. The final `matches(path, ...)` succeeds because the published file still contains the reviewed bytes.

`apply` reports success, and `other` is lost. Retaining the temporary name would avoid this deletion race.

Both P0 cases require another writer with access to the newly created private backup directory. They do not require another user or elevated privileges.

**P1 — A directory replacement redirects publication outside the reviewed destination.** `src/retire.mjs:641–644, 666`, `src/retire.mjs:620`

With an existing empty `old/` and another directory `elsewhere/` on the same filesystem:

1. `apply` verifies that `old/` is a real directory.
2. Another writer renames it to `old-original/` and creates `old -> elsewhere`.
3. `publish` creates `elsewhere/a.md` through the symlink. Both subsequent comparisons succeed through that same symlink.
4. `apply` can finish rewriting the log and removing the source.

The command has written through a symbolic link and outside the reviewed directory. Publication must remain bound to the directory that was validated, or stop when its identity changes.

**P1 — A degraded `codeToDocs` comparison base does not prevent retirement.** `src/retire.mjs:73–75, 293–295`

Use the ordinary fixture with `history.base: "HEAD"` and add this mapping, with both named files present:

```json
"codeToDocs": [
  {"code": "src/x.js", "docs": ["b.md"], "base": "missing-branch"}
]
```

`readBaseline` checks the history base. No retirement step resolves the mapping’s separate base. The preview can therefore issue a digest despite the degradation that `src/check.mjs:1578–1589` explicitly recognizes. The contract’s §2.6 and §4.5 require refusal.

**P1 — An absolute entry import can be left pointing at the deleted source.** `src/retire.mjs:462–465`, `src/onboard.mjs:47–52`

For a project at `/work/project`, put this in a current entry:

```text
@/work/project/docs/sub/a.md
```

`onboard` resolves the absolute filesystem path to `docs/sub/a.md`. Retirement instead passes it to the Markdown URL resolver, which interprets the leading slash as project-relative and looks for `work/project/docs/sub/a.md` inside the project. The import escapes the incoming-reference check and breaks after retirement.

Imports need the same path semantics as `onboard`, including absolute paths that resolve inside the project.

**P1 — An already encoded successor fragment is encoded twice.** `src/retire.mjs:373–378`, `src/markdown.mjs:217–225`

Given `b.md` containing `# 中文`, request:

```text
--successor 'b.md#%E4%B8%AD%E6%96%87'
```

The initial `place` lookup accepts the fragment by decoding it. The generated banner then encodes each `%` as `%25`. Acceptance decodes only once and refuses the resulting link, even though the requested successor and anchor exist. The generated fragment should preserve the anchor identity established by the initial lookup.

## Checked

I read the design, contract, locked axioms, README, complete retirement implementation and tests, supplied diff, and supporting Git, Markdown, baseline, import, decision and document-view code.

I traced shared definitions, multiple edit offsets, BOM and CRLF handling, status-line removal, unknown pin validity, worktree Git-directory selection, nested project paths, untracked files, case folding and the earlier repairs. I did not find another concrete failure in those repairs beyond the races and import-resolution issue above.

This was static review only. I did not build, run tests, create fixtures or modify files. Filesystem-specific behaviour and concurrent interleavings were reasoned from the code, not reproduced.

**P0: 2 · P1: 4**