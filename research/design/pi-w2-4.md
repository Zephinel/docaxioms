## What I read

`src/baseline.mjs` (whole, at ac9f29d), `test/baseline.test.mjs` (whole), both scratchpad patches, the W2 note in `research/design/modes-impl.md`, mode-agreed §3 + §8, `src/git.mjs`, `src/profile.mjs` (whole), the `resolveBase` call sites in `src/check.mjs`, `src/index.mjs`, plus `codex-w2-3.md` / `pi-w2-3.md`.

## What I could not check

Nothing executed — no git, no node, no `npm run check`, no temp folders. So: that `git ls-tree <commit> -- ./<dir>` prints the directory entry (not its children), that ls-tree treats `*`/`[D]` literally in a pathspec, that `git rev-parse --git-path shallow` resolves to the *common* git dir in a linked worktree and prints absolute-or-root-relative (I traced `git()`: it runs `git -C root`, so git's cwd is `root` and `resolve(root, out)` is right for a relative print, a non-op for an absolute one), and that the new tests pass / the depth-2 test fails on 76dece2, are traced by hand and by earlier rounds' stated probes — not observed. Nothing waits on me.

## Round-3 fixes, verified

- **`cutShort` is right about *when* history is cut**, and sound in the no-false-negative direction: an edge is an ancestor of the base iff truncation can remove an ancestor of the base (base is present, so the cut is not between base and any tip; any hidden commit is an ancestor of some edge, and that edge is visible-reachable from the base or from the base itself). In a truncated graph `is-ancestor` cannot return a false "not an ancestor" that matters: if the path base→edge is cut at `F`, `F` is itself a visible ancestor of base, so it fires. Over-reporting only (a cut on a merged side branch above the base) — the round-3 fail-closed choice.
- **Depth-2 merge test does discriminate.** I at first thought it did not, then traced the depth: `--depth 2` fetches `M` plus *both* parents, so `c4` (broken, main) and `c2` (40, side) are present, `c3` (20) is not. 76dece2 would answer `c2`/40, the full repo answers `c3`/20 → the test fails on pre-fix code. Good.
- **Unrelated-branch test does discriminate** (`--is-shallow-repository` was repository-wide; the orphan tip is not an ancestor of the base → status 1 → ordinary note).
- **Trailing “/” rule is consistent with every caller.** `modeAt:33` strips exactly one; `"docs//"`, `"/"`, `""`, `"docs/../x"` still throw; folder → `"040000"` → `inTree` false; a *file* named `docs` reached as `"docs/"` → `name !== path`, mode not `040000` → `undefined`. `decisionRows` can never carry a trailing slash (`decisions.file` is `file` → `isPath`, profile.mjs:22,28), and a baseline profile with `decisions.file: "docs/"` is *unusable* (profileProblems), so it cannot be `found`.
- **Decisions note when the search is skipped**: suppressed as intended; `decisionRows()` falls back to the current profile's settings and reads the base tree — the same rule as "no usable baseline profile". Matches code, note and doc comment.
- Phase order is right: `found` is read before `cut`/`rev-list`; no `rev-list` when usable or cut; `profileCommit` stays `undefined` in the cut case so `profileCommit !== base` cannot emit a note; `settings` uses `(found ?? profile)`.

## Findings

**P1 — `src/baseline.mjs:22` (reached from `readBaseline:85`). A shallow clone can hand back a common ancestor older than the merge base, and nothing is reported.**

Input: `main` is `A` (`card.maxLines 40`) → `B` (`20`); a topic forked from `B` with three commits, then merges a short side branch forked from `A`. Fetch both tips with `--depth 3`: level 1 `M`, level 2 `T3`,`S0`, level 3 `T2`,`A` — `T1` and therefore `B` are cut, `B` survives only as the `origin/main` ref. `A` is reachable from both (`M→S0→A`, `B→A`), so `git merge-base origin/main HEAD` answers `A`; the full-history merge base is `B`. Result: `state:"profile"`, `profile.card.maxLines 40`, `degraded:null`, `notes:[]`. W3/W7 compare against `A`: anything legitimately changed between `A` and `B` (a decision row removed, a value tightened) shows up as this batch's change — e.g. W3's "baseline has, current has not" fails a PR that touched neither — and W8 has no `degraded` to gather, so `--require-base` cannot notice the cut history. (The same weakness affects `changedFiles`/the history gate in check.mjs, but there it predates W2; the silent baseline is W2's contract.)

Fix: `resolveBase` cannot tell, so add the check in `readBaseline` and leave `resolveBase` alone (round-1 note: check.mjs keeps its HEAD fallback). When the shallow file exists, for each edge ask `git merge-base --is-ancestor <edge> HEAD` and `<edge> <ref>`; if an edge is reachable from a tip and is **not** an ancestor of `base`, the base is not provably the merge base → `state:"none"` with a `degraded` naming `git fetch --unshallow` (per §3, `degraded` non-null means no baseline). That is sound (a hidden *better* base is always behind an edge reachable from a tip and not behind the visible base) but over-reports where the cut is on a side branch above a base that is the ref's tip; the same fail-closed direction as round 3. Test: the fixture above — assert `state:"none"` in the clone and `base === B` / `maxLines 20` in the full repo.

**P2 — `src/baseline.mjs:46`. One stale shallow entry turns a note into a thrown error.**

Input: complete history, broken profile at base, and `$GIT_DIR/shallow` still lists a commit whose object is gone (leftover/hand-edited shallow file, shallow file copied in, objects pruned after it was written). `git merge-base --is-ancestor <edge> <base>` exits 128 ("Not a valid commit name"); `git()` accepts only `[0,1]`, so it throws; `readBaseline` throws before it can search or return the ordinary no-version note — AD-7 then fails the whole run on a state meant to be a note (A6 direction reversed). New in ac9f29d: before, this path read no shallow file.

Fix: accept 128 there and treat it as "cut" (an unreadable edge must not license a search): `git(root, […], [0, 1, 128]).status !== 1`, or skip edges failing `git cat-file -e <edge>^{commit}`. Test: append a valid-hex id that is not an object to a real shallow file and assert the note (or degraded), not a throw — a *non-hex* line makes git itself die on every command, so keep the fixture to hex.

**P3 — `src/baseline.mjs:122-124`. A missing decisions file is reported only when the baseline profile came from an earlier commit.**

Input: the base tree has a usable `docaxioms.json` naming `docs/decisions.md`, and that file is absent at base (profile written first, decisions file added later; or deleted and the profile left naming it). `decisionRows()` → `[]`, `notes:[]`, `degraded:null` — while the identical absence for an earlier-commit profile gets a note. W3 then compares against zero baseline rows without a word (A6), on the easier of the two states. Fix: drop `profileCommit !== base` from the condition and word the note for both ("the baseline profile names … as the decisions file, which is not in the base tree, so the base has no decision rows"); or state in the doc comment why the base's own profile is exempt.

Also worth one line in the note (not counted): `cutShort` spawns 1 + *number of shallow edges* git processes on every `readBaseline`, uncached; `clone --depth 1 --no-single-branch` on a repo with many branches gives hundreds of lines, and W3/W4/W6/W7/W8 each call in. Either accept it beside the already-accepted per-version calls, or memoise per root+base.

## On round-3's "not acted on" items, and on codex-w2-4

- The shallow-clone "repair PR must merge" case (§3 "一份都没有只出 note"): still the recorded fail-closed judgement; I do not re-raise it, except that P1 above is a *different* path (the search is not even relevant — the base commit itself is wrong), so it is not covered by that reason.
- codex-w2-4's P1 #1 is the same defect as my P1, independently reached; I agree with it.
- codex-w2-4's P1 #2 (linear `E → G → B`, usable `G` visible, `cutShort` still `unusable`) is the round-3 accepted trade-off (pi-w2-2 P2-1 / round-3 "not acted on"): under the implementation's date-ordered `rev-list` a version behind the edge can precede `G`, so it is not "provably" wrong, only over-strict. I would keep it P2 at most and would not re-open it this round.

Checked and holding: the ten keys and the three throwing methods on `none`; `resolveBase` byte-identical apart from `ref`, both check.mjs call sites unchanged; no export of `readBaseline` and no import cycle (`baseline` → decisions/markdown/git/profile only); `first` vs link/folder and the folder fixture's `rev-list` inclusion of the folder commit; BOM, CRLF-as-stored, empty file, 100755/120000/160000, `-x`, `[D] a*.md` exact-name filter; subproject `./`-relative `ls-tree`/`rev-list`/`show`; base === HEAD; merge base differing from both tips; `{}` baseline profile giving no rows; NUL path made a profile problem.

P1 or worse: 1
