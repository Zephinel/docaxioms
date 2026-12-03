**P1 — A shallow checkout can return the wrong merge base with `degraded: null`.** [src/baseline.mjs:23](/Users/rexxin/Development/docaxioms/src/baseline.mjs:23)

Let `main` advance from `A` to `B`, lowering the card limit from 40 to 20. The topic has three commits after `B`, then merges a short side branch forked at `A`. In a depth-three checkout of both tips, `HEAD` can reach `A` through the short branch, but its path back to `B` is cut. `origin/main` still points to `B` and can reach `A`. The visible merge base is `A`; the full-history merge base is `B`. Because `A` has a usable profile, W2 accepts 40 with no degradation. W7 would miss an increase to 30, and W8 would have nothing to report.

Fix W2’s base selection before reading the tree. If a shallow edge reachable from either tip can hide a better common ancestor, return `state: "none"` with a degradation reason. Preserve the existing `check.mjs` callers’ fallback contract. Add a shallow/full test that compares the selected **base commit**, not just the recovered profile.

**P1 — Profile recovery skips a usable version even when the visible history proves it is the latest.** [src/baseline.mjs:107](/Users/rexxin/Development/docaxioms/src/baseline.mjs:107)

Consider a linear history `E → G → B`, with the shallow edge at `E` and both refs at `B`. `E` has no profile, `G` adds a valid one, and `B` breaks it. All three trees are present. `G` is the base’s only parent, and comparing `G` with `E` proves that `G` changed the profile. No commit beyond `E` can precede `G` in this walk. Nevertheless, `cutShort` skips recovery, returns `unusable`, and would make `--require-base` fail on the repair PR.

Fix the provable linear case first. Walk the visible single-parent chain and accept a usable profile-changing commit reached before an edge or merge makes the result uncertain. Keep the conservative result for the round-3 merge fixture. Add the three-commit case and assert `profileCommit === G` in both checkouts.

**P2 — A stale shallow-file entry for an unrelated, missing object aborts recovery.** [src/baseline.mjs:46](/Users/rexxin/Development/docaxioms/src/baseline.mjs:46)

Give `main` complete history and a broken base profile. If the shared `shallow` file still lists an unrelated commit whose object is gone, `merge-base --is-ancestor <edge> <base>` fails with status 128. The wrapper throws before W2 can recover an older profile or return the ordinary no-version note. Fix this by intersecting the recorded edge IDs with commits visited **from the base**. An unreachable stale ID then has no effect, while a failure traversing the base’s own history still surfaces.

I checked both supplied patches against the W2 spec, implementation note, tests, and existing resolver callers. By inspection, the round-3 depth-two merge and unrelated **present** edge take their intended branches. `resolve(root, gitPath)` handles absolute and project-relative shallow-file paths, including a shared path returned for a linked worktree. A single trailing slash gives `has === false` and `read === undefined` for both a folder and a regular file. The new folder fixture exercises recovery. When recovery is skipped, `decisionRows()` uses current settings and the earlier-profile missing-file note stays suppressed.

The local branch ref pointed to `fe8e8e4`, so these findings use the supplied `ac9f29d` patches. I ran no Git commands, builds, or tests and created no temporary folders. The Git outcomes above are static traces.

P1 or worse: 2