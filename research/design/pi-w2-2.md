## What I read

`src/baseline.mjs` (whole), `src/check.mjs:84-96, 762-800`, `src/git.mjs`, `src/profile.mjs:1-162`, `src/decisions.mjs:57-105`, `src/index.mjs`, `test/baseline.test.mjs` (whole), `research/design/modes-impl.md` §2 (W2), `research/design/mode-agreed.md` §3 + §8, both scratchpad patches.

## What I could not check

- Nothing executed: no tests, no `git`. So (a) that `git ls-tree` treats a pathspec as a pattern, and (b) that `git log -- <path>` prunes merges that are TREESAME to one parent, are from the git man pages/`Documentation/` behaviour as I know it, not observed here. Both are cheap to confirm (`git ls-tree HEAD -- 'docs/[D] a.md'`, `git log --oneline M -- docaxioms.json` vs `--full-history`). No git source or man pages on this machine (`/usr/share`, `/opt/homebrew/Cellar` searched).
- `npm run check` not run, so I cannot say the new tests pass — I traced each test's git state by hand instead (all 16 trace to the intended state).

## Round-1 fixes, item by item

| item | verdict |
|---|---|
| 1, 2 (one shape, no HEAD as baseline) | right and complete. Shape is uniform for `none` (lines 62 vs 86-100: same 9 keys). Fallback case maps to `state:"none"`, `base:null`, rewritten `degraded`, and the on-disk assertions (`doesNotMatch /HEAD was used/`, shallow clone `ref`+throw) hold against the real strings. |
| 3 (earlier-commit settings, file not in base tree) | right for the case named; note text matches the test regex. Glob caveat below. |
| 4, 5, 14 (tests) | right; each fails on bb3629d as far as I can trace. Gaps listed in P3-2. |
| 6 (ls-tree instead of rev-parse) | intent right (folder now `false`, and a folder really was `true` on bb3629d), **but the pathspec is not a literal test** → P2-1, and the symlink/submodule half of the claim has no test. |
| 8, 9, 11, 13 (doc comment, note) | right, except `ref` is missing from both lists → P3-5, and the note is silent on the §8 departure → P3-1. |
| 10 (BOM) | right; `replace(/^\uFEFF/, "")` before `JSON.parse`, CRLF irrelevant to JSON. |
| resolveBase parity for check.mjs | same for both callers (`changedFiles:86`, history gate check.mjs:765 both destructure only `base`/`degraded`); the added `ref` is inert; no other reference to the removed local function (`src/check.mjs`, `test/`). |
| 7, 12, 15, 16 left on purpose | accepted; not re-reported (see P2-2, which is a different mechanism from 7). |

I found no regression in 1, 2, 3, 8-11, 13; the one new problem comes from 6.

## Findings

**P2-1 — `inTree` passes a literal path where git reads a pathspec pattern.** `src/baseline.mjs:28-30`

`git ls-tree -z <commit> -- ./docs/[D] adr.md`. git's `ls-tree` documents `<path>...` as "a list of patterns to match", and a pathspec without `:(literal)` is matched with fnmatch-style wildcards (`wildmatch`, and without `WM_PATHNAME`, so `*` also crosses `/`). So `*`, `?`, `[`/`]` and `\` in a path are patterns, not text.

Concrete inputs (both legal profiles — `isPath` allows these characters):
- base tree has `docs/[D] adr.md`, profile `{"decisions":{"file":"docs/[D] adr.md","id":"D-"}}`. `has("docs/[D] adr.md")` → pattern matches `docs/D adr.md`, which is absent → `false`; `read` → `undefined`; `decisionRows()` → `[]`. W3 then reads the baseline as "no decision rows" and a deleted baseline row goes unreported. Silent, gate-shaped.
- base tree has `docs/who1.md` and no `docs/who?.md`; `has("docs/who?.md")` → pattern matches `docs/who1.md` → `true`, then `read` runs `git show <base>:./docs/who?.md` (a *literal* tree lookup) → `fatal: path ... does not exist` → throws out of `check`, which AD-7 counts as a failing run.
- also `has("")` → pathspec `./` matches every root entry → first entry is often a `100644 blob` → `true`, then `git show <base>:./` throws. (Reachability today: `settings.file` is required non-empty, so only a future consumer can pass `""`.)

Fix: make the lookup literal, e.g. `git ls-tree -z <commit> -- ":(literal)${path}"`, and pin it with tests: base-tree file named `docs/[D] adr.md` (`has` true, `read` its text), a file named `docs/a*b.md`, `has("")` false. If `ls-tree` rejects the magic (it passes `magic = 0` to `parse_pathspec`, so verify first), fall back to `git rev-parse --verify --quiet <commit>:./<path>` for existence (literal, exit 1 when absent — and this is §8's named command, so it also closes P3-1) plus a mode read that tolerates the same path, or escape `*?[\` before passing it.

**P2-2 — the walk-back misses usable versions behind a merge.** `src/baseline.mjs:70-75`

`git log --format=%H <base> -- ./docaxioms.json` uses default history simplification: "if the commit was a merge and it was TREESAME to one parent, follow only that parent". Concrete input: c1 has a usable profile on main; branch commit c2 replaces `docaxioms.json` with broken JSON; main also moved the profile to a *newer* usable version in c3; merge M resolves the file to c2's broken content; `origin/main = M`, HEAD has further commits. `git log M -- docaxioms.json` shows M (TREESAME to c2, pruned), c2, then c1 — c3 is never visited. Result: `state:"profile"`, `profileCommit = c1`, note "its last usable version, in <c1>"; W5-W7 and W12 then compare against a profile older than what main actually had (e.g. a `budgets` limit or an `autonomy` value that c3 set), so the baseline side of every comparison is wrong while the note claims "last usable".

Fix: `git log --full-history --format=%H <base> -- ./docaxioms.json` — same command the spec names, one flag; add a merge test (the fixture above) asserting `profileCommit === c3`. Worth a sentence in the W2 note, since it is not item 7 (`--follow` is about renames, this is about merge simplification).

**P3-1 — the W2 note does not say the code departs from mode-agreed §8.** `research/design/modes-impl.md`, W2 paragraph

§8 names `git rev-parse --verify --quiet <rev>:./<path>` for "is this path in the base tree" and says not to use `git show`/`cat-file -e`. The code uses `git ls-tree` (justified: §8's command says yes for a folder, a symlink and a submodule, which round 1 item 6 was about). W1's note handles the same situation for `citing()` by stating the deviation and pointing at its reason ("理由见 modes-impl.md W1"); W2's note states the new command but not that it replaces the one §8 names, so a later reader cannot tell which document is authoritative. Fix: one sentence, same shape as W1's.

**P3-2 — test gaps around the new `ls-tree` behaviour and the contract.**

- fix 6's claim "符号链接、子模块都算不在" has no test: nothing puts a symlink (`120000`) or a gitlink (`160000`) in the base tree. Only the folder case is covered, and that one alone does not prove the mode regex. Add both (`git update-index --add --cacheinfo 120000,<sha>,docs/link.md`).
- mode `100755` acceptance is claimed by the doc comment and untested (`git update-index --add --cacheinfo 100755,...`).
- `assert.equal(baseline.has("-x"), false)` (`test/baseline.test.mjs:227`) tests a path that does not exist *at all*, so it proves nothing about leading dashes. Create a file named `-x` in the base tree and assert `true`/its text.
- no test for `base === HEAD` (`origin/main` pushed, then `readBaseline`): expected `state:"profile"`, `degraded:null`, `profileCommit === base`. This is the state CI's `--require-base` will run in most often.
- no test for `readBaseline(root)` with no profile argument (W8 aggregates before a profile may exist): should be `ref:"origin/main"` and `decisionRows() === []`.
- no test that `decisionRows()` uses the *current* `decisions` settings when the base tree has no profile (`state:"first"`), which is the branch `(found ?? profile)` exists for.
- no merge walk-back test (P2-2).

**P3-3 — the "no usable version" walk is unbounded and unpaged.** `src/baseline.mjs:70-75`

When the base profile is unusable and every earlier version is too (the module's own test fixture: `[]` from the first commit), the loop runs `readAt` → `inTree` (1 `git ls-tree`) + `git show` for *every* commit that ever touched `docaxioms.json`, on every `check`, forever, with no cache (item 15). A project with 300 profile-touching commits pays ~600 git spawns per run, inside a check that is already the slowest. Cheap fix: read the versions with one `git cat-file --batch` over `<commit>:./docaxioms.json` instead of two spawns per version, or cap the walk at a named depth with a note. Not blocking, but the cost lands on exactly the project that is already broken.

**P3-4 — one base gets two different `degraded` texts.** `src/baseline.mjs:17` vs `:59-61`

`resolveBase` says `base "origin/main" was not found, ... so HEAD was used instead (committed changes were not compared)`; `readBaseline` rewrites the same base to `... so there is no baseline and nothing was compared with one`. Both are correct for their caller (check.mjs still uses HEAD; `readBaseline` must not), but §4 of mode-agreed has `--require-base` dedupe "按 base、顺序稳定". Same base, two texts, so W8 has to decide which one survives — and the answer depends on call order. Fix: have `resolveBase` return a reason code (`{ base, ref, fallback: true|null }` or `reason: "no-ref" | "no-shared-history" | "no-repo"`), and let each caller render; then W8 can key on `ref` + `reason`.

**P3-5 — `head` is computed and thrown away; 底线 5 has to re-derive it.**

§3 底线 5: "`history.base` … 不许指向 HEAD 自身". `resolveBase` already has `head` (line 15) but the contract exposes no way to see it, so W7/W12 must spawn `git rev-parse HEAD` again and compare strings themselves — the same computation, second implementation, drifting. Add `head` to the returned object (both under `resolveBase` and `readBaseline`), and it also gives the natural place for a later "the base is HEAD, nothing to compare" note that `state` cannot express today (`base === HEAD` currently looks identical to a real comparison).

**P3-6 — the shape lists omit `ref`.** `src/baseline.mjs:44-53` and the W2 note

The doc comment says "`ref` is the base ref asked for" in the narrative but the field enumeration that follows ("Without a commit … `state` is `none`, `base` is null …") and the note's list (`state`、`base`、`degraded`、`notes`、`profile`、`profileCommit`、`has`、`read`、`decisionRows`) both leave `ref` out of the list, though it is the field W8 needs to name the base. Purely wording; add it in both.

**P3-7 — `read` returns the blob as stored, and neither the doc comment nor the note says so.** `src/baseline.mjs:33`

The history check normalises with `toLf` (`src/check.mjs:769`) because AD-9 reads CRLF as LF; `readBaseline.read` does `git show` and hands back the bytes as `utf8`, no normalisation. W3 will compare these rows with `decisionRows(p)`, which reads the working tree (`src/decisions.mjs:105`), so in a repository with `core.autocrlf` (LF blobs, CRLF working tree) the two sides can differ in the source text a row is cut from (`landing = written[4]`, `cells`), producing a spurious "row changed" gate. I could not confirm a row that actually differs (trim and micromark's node positions probably absorb the `\r`), so this is a contract gap, not a proven bug: say in the doc comment that the text is as stored and that consumers read CRLF as LF, or return `toLf` text here.

**P3-8 — the note names the file but not the commit.** `src/baseline.mjs:84`

"the baseline profile names docs/decisions.md as the decisions file, which is not in the base tree" — the whole reason the note exists is that the settings come from `profileCommit`, not from base. Naming that commit (`in <abbrev>`) costs nothing and tells the reader which version to look at, consistent with the sibling note at line 78.

P1 or worse: 0
