## What I read

`src/baseline.mjs` (whole, at b973f06), `test/baseline.test.mjs` (whole), `src/git.mjs` (whole), `src/profile.mjs` (whole), the W2 note in `research/design/modes-impl.md` (diff form), mode-agreed §3 + §8, the two patches (`w2-diff-all`, `w2-diff-r5fix`), the `resolveBase` call sites in `src/check.mjs`, `src/index.mjs`, and findings `pi-w2-5.md`, `codex-w2-5.md`. `codex-w2-6.md` exists; I read it only after my own trace — my P2 1 and the second half of my P2 2 match it.

## Round-5 fixes: the code is the rule

- **Merge base** (`baseline.mjs:97`). Trusted when `base` is either resolved tip, or when every kept edge is ancestor-or-self of `base`. The tip argument is sound in the only direction that matters: `merge-base` output is always a real common ancestor, so if a tip is one, every other common ancestor is below it — the answer cannot be improved by more history, no date assumption used. Otherwise hidden commits are all ancestors of edges, so an edge that is a strict descendant of `base` is the only way a better meeting point could hide; the rule catches it. `missing` still forces `edges = []` and returns the `missing` reason, so `resolveBase`'s fallback cannot slip through.
- **Profile** (`baseline.mjs:128-131`). Rule: take a searched version only when every edge the base reaches is a strict ancestor of it; never take an edge. Code: `below = edges.filter(isAncestor(edge, base))`, cut unless `found && below.every(edge !== profileCommit && isAncestor(edge, profileCommit))`. Both directions hold: hidden versions are ancestors of `below` edges, hence strictly older than an accepted `profileCommit`; the equality exclusion kills the round-5 codex case (an edge selected as an "addition" because its parents are cut); `profileCommit === base` skips the search entirely. The base's own usable version, `below` empty (base history complete), and "nothing found" all take their intended branches.
- **Completeness.** Only three reads trust history: the merge base, the path-limited `rev-list`, and `resolveBase` (unchanged, per the recorded decision). `ls-tree`/`show` are tree-local; `state: "first"` is a fact about the base commit's tree, which truncation cannot falsify.
- **Wording** (`:102`, `:134`, `:143`) matches what the code does now; test strings updated. Note and comment in `modes-impl.md` match the code (tips rule, strict ancestor, "not a file").

## Findings

**P2 — `src/baseline.mjs:92` with `:50-52`. A concurrent unshallow between the merge-base call and the edge read gives a wrong base with `degraded: null`.**
Input: the existing depth-3 fixture (`test/baseline.test.mjs:443`; truncated graph answers `A`, full history answers `B`). Interleaving: `resolveBase` returns `A`; another process (IDE, background `git fetch`, a concurrent CI step) finishes `git fetch --unshallow`; refs do not move; `edgesBelow` then finds no shallow file, `edges = []`, so `unsure` is false. Result: `state: "profile"`, profile from `A` (limit 40), `degraded: null`, while the same refs in full history give `B` (limit 20). That is exactly the owner's "result taken without `degraded` that a full clone would give differently". Same exposure for `--deepen` (edges appear, `resolveBase` was computed before them). Fix: snapshot the edge set (read `git rev-parse --git-path shallow` once, before `resolveBase`) and re-read it after the base is known; if the content changed, redo the whole resolution once, else return `state: "none"` with a `degraded` naming the concurrent change.

**P2 — `test/baseline.test.mjs:510` / `src/baseline.mjs:128`. The `below` filter (edges the base reaches only) is held by no test.**
Input: replace `edges.filter((edge) => isAncestor(root, edge, base))` at `:128` with `edges`; every test still passes. Reasons: `:401` has both edges below the base; `:443` is `state: "none"` before any search; `:471`'s only edge is below the base; `:510`'s base tip `B` has a usable profile, so `profileCommit === base` and the whole search/cut block is skipped; `:535`'s edge *is* `profileCommit`. Consequence of a silent regression: a shallow clone whose cut is only on HEAD's side (e.g. full clone of main `A→B→C`, `git fetch --depth 1 origin topic` on a topic `B→T1→T2`) would report `unusable` + `degraded` where a full clone recovers the version at `A`, and `check --require-base` would FAIL on an ordinary PR checkout. Fix: add that fixture — origin/main = `C` with `B` broken and `A` usable, topic `T1,T2` forked at `B` fetched at depth 1, HEAD at `T2` — and assert `base === B`, `state === "profile"`, `profileCommit === A`, `degraded === null`. It needs no tip shortcut, so it pins `:128` alone.

## Not counted

- A found version that *is* an edge whose parents are present in the object store (git can record a boundary commit whose parent is also a fetched tip) is refused by `below.every(edge !== profileCommit …)`. A full clone would decide, so this is a `degraded` the clone can resolve by tree comparison — but it is covered by the owner's explicit "an edge itself is never taken", so not a finding; it may be worth a future carve-out.
- `codex-w2-5`'s sibling-branch case (edge not below the found version, older by date) stays `degraded`: the owner's "no date comparison between unrelated commits" decides it. Not re-raised.
- Not adopting pi-w2-5's "extend the tip shortcut to a parentless base" was right: a hidden *descendant* common ancestor can be newer than a visible root, so that shortcut would be unsound.
- `src/baseline.mjs:78` and `:82` are single lines far past the file's wrap width; cosmetic only.

## What I could not check

- Nothing executed: no git, no node, `npm run check` not run, no temporary folders. All traces are static.
- Whether the depth-2 fixture at `:510` really leaves an edge: it discriminates the tip shortcut only if git records `T0` (and `R`) in `.git/shallow` even though `T0`'s parent `R` is fetched as main's boundary commit. I could not verify which set git writes; if git prunes boundary ids whose parents are present, that fixture has no edges and the tip shortcut is untested too. The companion fixture `:535` deliberately hand-writes the shallow file for the same situation, which suggests the author does not rely on this happening naturally.
- That `git rev-parse --git-path shallow` prints an absolute path for a project in a repository subfolder (the `resolve(root, …)` at `:50` needs that, or a cwd-relative path).
- Runtime behaviour with grafts, replace refs, and a relative `GIT_SHALLOW_FILE` (stripped by `git.mjs`, so the edges and the traversals at least agree).

P1 or worse: 0
