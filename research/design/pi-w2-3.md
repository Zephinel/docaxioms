## What I read

`src/baseline.mjs` (whole, at 76dece2), `test/baseline.test.mjs` (whole), both scratchpad patches, the W2 note in `research/design/modes-impl.md`, `mode-agreed.md` §3 + §8, `src/git.mjs`, `src/profile.mjs:1-120`, the `resolveBase` callers in `src/check.mjs`, import graph of `src/`.

## What I could not check

Nothing executed. I ran no git, no node, no `npm run check`. So: that `git ls-tree` matches paths literally (not as a glob), that `rev-list` keeps `./` cwd-relative, and that each new test passes / each (F) test fails on 15e45ae, are traced by hand plus the author's stated git check — not observed. Everything below is static.

## Round-2 fixes, verified

- **Shallow `degraded`** (`baseline.mjs:98-99`): right for the reported case (base resolved, base profile unusable, no older version reachable, shallow → `state:"unusable"` + `degraded` + no note; `has`/`read` still work because `base` is set). One false-positive case below.
- **`rev-list --full-history`** (`:92`): right. Plumbing, so `log.showSignature`, `log.follow`, `diff.renames` and mailmap cannot touch it; per-commit `ls-tree`+`show` after the base's own read, so an unreadable older tree no longer aborts a good base read (`usableAt` runs first, loop only when `!found`). Order is commit-date order, path-limited, driven by `-C root` with `./` (cwd-relative, so a subproject works). Merges: `--full-history` follows every parent, and the new test genuinely discriminates — with the old `git log -- path` the list is M, c2, c1 and it would answer c1, not c3.
- **`first` only when nothing at the name** (`:89`): right; link/folder now enters the search back, `inTree` still narrows to 100644/100755 for the content read.
- **`modeAt`** (`:29-36`): guard is correct and cannot fire on a profile path (`isPath` is stricter: no `\`, no `C:`, non-empty trimmed parts, no `.`/`..`), so `settings.file` from either profile is always guard-safe. Exact-name compare kills the glob question for `read`/`has` regardless of which way git answers it, and the `docs/[D] a*.md` / `Dxa1.md` pair pins it.
- **NUL in `isPath`** (`profile.mjs:16-18`): right, and it converts a later git-arg throw into an A6 profile problem. It covers every `file`/`dir`/`files`/`folders`/`renames`/`hashes` use, not only `decisions.file`.
- **Wording / coverage**: notes and doc comment now list all ten keys (test asserts the same sorted list on the `none` path), name the commit, state CRLF-as-stored, and state the `rev-list`/`ls-tree` departure from §8. `resolveBase` callers (`check.mjs:86`, `:765`) destructure only `base`/`degraded`; the moved body is byte-identical apart from `ref`; `baseline.mjs` imports no module that imports `check.mjs`, so no cycle.
- Nothing in the round-2 fixes regressed 1–3, 4–5, 14 or the `resolveBase` parity.

## Findings

**P2 — `baseline.mjs:98`. The shallow `degraded` fires when the clone's boundary does not actually cut the profile's history, so a repair PR fails `check --require-base` where §3 says it must merge.**

Input: `docaxioms.json` is added *broken* in c1; 20 unrelated commits follow; CI clones `--depth 5` (c1 and everything newer are present, nothing older exists); base = HEAD's base. `rev-list --full-history base -- ./docaxioms.json` returns c1 and the boundary lies far below it — the search is *complete* and there is genuinely no usable version. Result: `state:"unusable"`, `degraded` non-null (no note), so W8 (`--require-base`) gathers it and FAILs; §3 says "一份都没有，只出 note … 不计 degraded（坏 JSON 进了 main 时，修复它的 PR 仍能合入）". The full-history clone of the same commit gets the note instead. Fail-closed, but a wrong FAIL with a documented workflow, and the instruction it prints ("fetch the history of origin/main") is not the command that helps (`git fetch --unshallow`).

Fix: degrade only when the boundary is inside the path's history — read the boundary commits (`git rev-parse --git-path shallow`, or `git rev-list --full-history --boundary base -- ./docaxioms.json` and look for the `-` records) and intersect with the commits listed for `./docaxioms.json`; if the oldest listed commit for the path is not a boundary, take the normal note path. Add the two-clone test (depth covering the profile commit → note; depth below it → degraded).

**P2 — `baseline.mjs:30-32`. `modeAt` throws on a schema-valid `gonePaths` entry, and the throw is reachable from ordinary profile data.**

`profile.mjs:28` (`folders`) explicitly allows a trailing `/` (`"src/legacy/"`), and `check.mjs:549` strips it before use. Input: a profile with `gonePaths: ["src/legacy/"]`; a later consumer comparing that key (W6/W7, per the module's own "compare profile keys" purpose) calls `baseline.has("src/legacy/")` → parts `["src","legacy",""]` → throws `not a path from the project's root: "src/legacy/"`. AD-7 makes an error running the check a failing run, so an ordinary project that lists a folder in `gonePaths` turns a report into a failure. Fix: treat a trailing `/` as a folder inside `modeAt` (strip it, then return undefined unless the entry is a file) and say so in the doc comment; keep throwing for `..`, empty and leading `/`.

**P3 — `baseline.mjs:30`. A repo-root-relative path is guard-safe in a subproject and silently answers false.**

Input: project `app/` inside a larger repo; a consumer passes `app/docs/x.md` (as `git diff --name-only`, `git ls-tree -r` and §3 底线 6 give them). Guard passes (no empty/`.`/`..` part), `ls-tree ./app/docs/x.md` matches nothing → `has` false, `read` undefined, `decisionRows` `[]` — no error, no note. Fix: either subtract `git rev-parse --show-prefix` inside the module or state in the doc comment and note that callers pass project-root paths and must relativise; a test with a repo-root path in the subproject fixture would hold it.

**P3 — `test/baseline.test.mjs:292`. The test titled "a link or a folder" exercises only the link.**

`update-index --cacheinfo 120000,…` is the link; no fixture puts a *directory* at `docaxioms.json`, which is the case the round-2 fix is about (a directory is the one that would have read "first"). Fix: on a branch, `write("docaxioms.json/x", "…")` and commit, then assert `state:"profile"` and `profileCommit` = the earlier commit.

**P3 — `baseline.mjs:38`. Modes other than 100644/100755 are "not there".**

Input: a base tree with `docaxioms.json` as a regular file of mode `100664` (old imports, `update-index --cacheinfo`). `inTree` false → the base's own profile is skipped, the walk-back skips that version, `has(PROFILE)` false, `decisionRows` possibly `[]`. `git add` normalises to 100644/100755, so this is rare, but the fix is free: accept `/^100[0-7]{3}$/` as a file and keep rejecting `040000`/`120000`/`160000`.

**P3 — `baseline.mjs:98`. Hard requirement on `git rev-parse --is-shallow-repository` (git ≥ 2.15) on the unusable-profile path.**

Input: git 2.14 or older plus a broken base profile. `git()` throws (exit 129), so `readBaseline` throws where 15e45ae returned `state:"unusable"` and a note — the whole `check` fails on a state that is meant to be a finding/note (A6 direction reversed). Fix: `git(root, […], [0, 1, 129])` or a `try { … } catch { false }`, treating an unknown as "not shallow".

**P3 — `research/design/modes-impl.md` (W2 paragraph), two wording points.** "没有首尾的 `/`、`.` 与 `..` 段" describes the rule as leading/trailing only; the code (and `isPath`) rejects any empty/`.`/`..` *part* (`docs//a`). And the shallow sentence should say the consequence: `check --require-base` FAILs there, so a project repairing a broken profile in a shallow CI clone needs `fetch --unshallow`. Also `git rev-list --full-history <base> -- docaxioms.json` in the note omits the `./` the code needs for a subproject.

## Checked and holding

`has`/`read` folder, empty-file, `-x`, symlink, gitlink and 100755 cases; base === HEAD; merge base differing from both tips with a file deleted since; `readBaseline(root)` with no profile and `ref`; `{}` baseline profile giving no rows and no fallback to current settings; `degraded` never emitted twice per call (`none` returns early); `has`/`read`/`decisionRows` all throwing on `none`; `profile`/`profileCommit` semantics for base-own, earlier, link/folder, deleted-then-re-added; note for settings-from-earlier with the decisions file absent at base; no `readBaseline` export from `index.mjs`; no import cycle; NUL guard covers every path kind.

P1 or worse: 0
