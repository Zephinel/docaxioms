## Findings

**P1 — A clean sparse checkout fails the deletion gate.**  
`src/check.mjs:285–307, 1278, 1312`

A monorepo contributor checks out one package. Another package’s `docs/design.md` remains tracked in both the base and HEAD, but Git leaves it off disk with `skip-worktree`.

`ls-files --cached` lists it, the filesystem lookup treats it as absent, and `p.missed` stays empty. The new gate reports `current-doc-deleted` despite no deletion.

Check the index for skipped paths before concluding that a document was deleted. Where the checkout prevents comparison, emit a note. This limitation was explicitly deferred until promotion to a gate in `research/design/modes-impl.md:61`.

**P1 — One retirement silently covers multiple deleted documents.**  
`src/check.mjs:1295–1298, 1311`

A monorepo has `api/design.md` and `cli/design.md`. The contributor retires the API design into `history/design.md` and accidentally deletes the CLI design.

Both deletions match the same entry in `addedHistory`. The gate prints `ok` despite one document being lost. `test/invariant.test.mjs:342–345` explicitly preserves this limitation.

A retirement should account for at most one missing document. When two documents disappear and only one matching retirement exists, report the proven shortfall without guessing which document was lost.

## Other observations

- `src/onboard.mjs:323` and `src/onboarding.md:97` still recommend `ignore` for uncovered documents. For an existing base document, following that advice now triggers `current-doc-unread`. The guidance needs that qualification.
- `src/check.mjs:975` misses a direct link to the history directory itself. `src/view.mjs:35` requires a descendant path, so `[History](history/)` passes while `[History](history/README.md)` fails.

## Coverage

Read the requested specifications, AD-34, the complete diff, baseline and file-discovery logic, retirement rules, and relevant tests. Traced profile changes, first adoption, shallow clones, worktrees, rename handling, decision statuses, reference links, hooks, onboarding, garden, floors and JSON reporting.

AD-7 remains intact through `test/self.test.mjs` and `check --report`. I found no stale check-name consumer that would change enforcement.

This was a static review. I did not build, run tests, create fixtures or modify files. Runtime behavior remains unverified.

**P0: 0 · P1: 2**