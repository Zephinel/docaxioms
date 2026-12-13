# Review — W20 fixes (docaxioms, branch `w20-fixes`, round 1)

## What I checked

- Diff `main...w20-fixes` in full (5 files of code/test/doc + `research/迭代方案.md` + brief). Read whole of `src/onboard.mjs` (617–660 for `run`/`step`/`skip`, 340–410 for the new step), `src/git.mjs`, `src/baseline.mjs`, `src/garden.mjs`, `src/check.mjs` 300–400 and 1360–1380, `bin/docaxioms.mjs` 60–70 and 173–240, `src/onboarding.md`.
- Read-only git experiments in this repo (git 2.54.0, Apple Git-157), no writes, no tests:
  - `git -C core ls-tree -r -z HEAD -- .` → `AXIOMS.lock.md …` (CWD-relative, CWD-restricted). `git -C node_modules/@inquirer/ansi ls-files --stage -z` → empty; `git -C … ls-files -o -i --exclude-standard -z` → 9 entries only under that dir. So `ls-files`/`ls-tree` paths are project-relative — the parse pairs correctly.
  - `git ls-files -o -i --exclude-standard` at the root: 1275 entries, 0.04 s (ignored list is not a perf problem at this scale).
  - `cd src && echo check.mjs | git hash-object --stdin-paths` → `fatal: could not open 'check.mjs' for reading`; `echo src/check.mjs | …` → `c81dd515…` (same hash as from the root); `cd research && printf ../src/check.mjs` → fatal. ⇒ **`hash-object --stdin-paths` resolves paths from the worktree root, not the CWD.** This is the evidence for P1.
- Swept every occurrence of the garden check name / onboarding failure kinds: `src/`, `test/`, `core/`, `README.md`, `docs/decisions.md`, `templates/`, `research/`. Only stale hits are in `research/` records (P3 below).

Could not: run `npm run check` or any test (forbidden by the brief); read `/Users/rexxin/Development/Dex-w20-*` (outside sandbox), so the "exactly 123 / 0 / 0" numbers are unverified; create a scratch repo, so the P1 reproduction is direct read-only evidence plus trace, not an end-to-end `onboard` run. Whether `hash-object` applies clean/eol filters here is unverified (no file in this repo differs from its blob); either way that is the brief's known limit.

## Findings

### P1 — `hash-object --stdin-paths` is fed project-relative paths but resolves them from the repository root (subfolder projects)

`src/onboard.mjs:400-403` (call at `:403`), helper `src/git.mjs:31-35`.

`ls-files`/`ls-tree`/`--others` give paths relative to `p.root` (verified above), and `git()` only supplies `-C p.root`. But `hash-object` chdirs to the worktree root (`setup_work_tree`), so `-C` does not make the stdin paths project-relative. In a project at the repo root (`prefix` = "") this is invisible; in any project below the repository root the file is looked for at `<repo-root>/<project-relative-path>`.

Trace, project at `pkg/`, `.gitignore` `*.log`, base tracked `pkg/docs/reviews/run.log`, moved by `mv` + `git add -A`:
- `ls-files --stage` from `pkg` → no `docs/reviews/run.log`; `ls-tree -- .` → `docs/reviews/run.log` blob B; `names` = {`run.log`}; `ls-files -o -i` → `docs/history/reviews/run.log`.
- `git -C pkg hash-object --stdin-paths` with input `docs/history/reviews/run.log\n` → git opens `/r/docs/history/reviews/run.log` (not `/r/pkg/docs/…`) → fatal, exit 128.
- `git()` throws `GitError`; `step()` (`src/onboard.mjs:601-609`) turns it into `check-not-run`: `files the base tracked: could not run: git hash-object --stdin-paths failed: fatal: could not open '…' for reading…`; `onboard` exits 1 and **none** of the real `untracked` findings are printed.

Scope of harm, both sides of the brief's P1:
- A real loss in a subfolder project is never reported — the exact case W20 asked for.
- The failure also fires when there is **no** loss: any ignored file inside the project whose basename equals a basename of a base path that left the index (e.g. a deleted `…/README.md` and an ignored `pkg/node_modules/x/README.md`; or a commons-named file) triggers the hash call and the fatal error. That is a false, unfixable failure (no document change clears it) in ordinary monorepo/package onboarding.
- When the repo root happens to hold a file at that project-relative path, the *wrong* file is hashed — could hide a loss or name a project path that is not the file it judged.

Dex copies are root projects, so the "123 / 0 / 0" result is not affected by this; the branch simply has no working path for subfolder projects, and the new test only covers a root project (`test/onboard.test.mjs:1203`).

Fix: take `prefix` once, `git(p.root, ["rev-parse", "--show-prefix"])` (same idiom as `src/git.mjs:62`, `src/floors.mjs:330`), and feed `` `${prefix}${file}` `` lines to `hash-object --stdin-paths`, keeping `file` for matching and for the message — this is exactly the dance `src/floors.mjs:357-361` already does for `check-ignore --stdin`, and it also restores correct attribute lookup for filters. Add regression tests: a project in `pkg/` where the repo root has no such path (must report the finding, not `could not run`), and one where the root has a same-named, different file (must not report it).

### P2 — The onboarding rule promises more than the check does

`src/onboarding.md:12` vs `src/onboard.mjs:399-406`.

Rule: "A file git tracked can stop being tracked when you move it where `.gitignore` matches it; `onboard` fails on each one." Actual condition: the base path left the **index**, and an ignored, untracked file with the **same basename** and the **same blob** exists. Consequences the sentence hides:
- A retired *document* is edited by the guide itself — banner at `src/onboarding.md:77`, link fixes at `:78`, and "First move what is still true in it…" at `:80` — so its blob differs and the check is blind to it. A `README.md` retired to `README.project.md` (`:80`) also fails the basename match. So the check catches records/logs (W20's case) but structurally not the documents the guide says to retire.
- Nothing appears until the deletion is staged: run `onboard` before `git add`/`git add -u` and it passes while the old path is still in the index.

Effect: an agent reads the rule, runs `onboard`, sees a pass, and has been told the tool already checked the thing it did not check — in the case where the destination is ignored (e.g. a project whose `.gitignore` matches its `docs/` or history folder), the retirement is silent.

Fix: word the rule as the predicate, with timing, e.g. "After you stage the move, `onboard` names each ignored, untracked file that still holds, under the same name, what a file the base tracked held, where the base path is no longer in the index. A copy whose text or name you changed is not named; check those yourself." (Keep "(A5)".)

### P3 — The only stated remedy is `git add -f`, so a deliberate untracking is told to undo itself

`src/onboard.mjs:406`.

A project that does `git rm -r --cached <dir>` plus an ignore rule in the same batch (ordinary repository hygiene) keeps every base-tracked file on disk with unchanged name and text, so `onboard` emits one FAIL per file whose only advice is "add it with `git add -f`" — re-tracking what the project just decided to drop. The onboarding guide has no way to acknowledge such a drop, and no other wording exists. Detection here is sanctioned by the brief's premise; the one-sided remedy is not. Fix: add a second branch to the message ("…or move it out of the ignored place, or ask the owner whether it is dropped on purpose"), and decide whether a recorded drop is allowed at all. If untracking in the same batch counts as ordinary onboarding, this is a P2 rather than P3.

### P3 — Function comment describes a different condition

`src/onboard.mjs:376-379`: "Files the base tracked whose content git no longer tracks anywhere". The code tests only whether the base **path** left the index (`:389-396`); the same blob may well be tracked at another path — the new test's `kept.log` (git-moved, base path gone) is exactly that case, and an ignored duplicate of it would be reported. Fix: describe the predicate the brief states (base path absent from the index, ignored untracked file on disk with the same name and blob), drop "anywhere".

### P3 — Tests cover only the root project and the staged state

`test/onboard.test.mjs:1200-1233`. No case for a project in a subfolder (the P1 above), none for the committed state (onboard after the commit — the index and the base commit stay consistent, so behaviour should match, but nothing holds it), none for "no base" (the early return at `:384-385`), and none for an ignored file whose basename matches but whose text differs (the negative half of the content match is only implicit in `kept.log` being tracked). Fix: add these three or four cases, the subfolder one being mandatory with the P1 fix.

### P3 — The garden name is now a question, and the tag no longer reads as a claim about it

`src/check.mjs:1370`, printed at `bin/docaxioms.mjs:66-70` as `${tag} ${name}`. `ok  whether gardening is due: 10 or more commits …` requires the reader to infer "ok ⇒ not due"; for every other check the name is the claim the tag affirms (`ok no protected document is hidden…`, `ok core files are the pinned version`), and `FAIL whether gardening is due: …` under `--strict-aids` reads oddly. Second, the name still says "since the log's latest `Garden:` line" in the case where there is none and the count runs from the first commit (`src/garden.mjs:157-159`; `core/GARDEN.md:9` states the fallback). Fix: name the rule as a claim that holds either way, e.g. "gardening falls due at 10 commits that touch code since the log's latest `Garden:` line (from the first commit if there is none), or 3 `codeToDocs` mappings with findings"; then `ok`, `note`, `aid`, `FAIL` all read correctly. The rename itself is consistent with `core/GARDEN.md:9` and `src/garden.mjs:103,143`.

### P3 — Research records still say the two W20 findings are open

`research/design/dex-w20-record.md:47` ends "要修", and `:48` still says the choice is open ("可选的做法… 先定是否要工具做"), while `research/迭代方案.md:91` now records both as done — the audit record and the plan of record disagree. `research/design/modes-impl.md:165` still quotes the registered check as "gardening is not due…". Records may keep their original wording, but a one-line resolution appended to `dex-w20-record.md` (and a "superseded, see 迭代方案" note where `modes-impl.md` names the check) stops a reader from treating them as current. Everything else that names the garden check or onboard's failures (`README.md:37`, `core/GUIDE.md`, `core/GARDEN.md`, `src/onboarding.md`, `docs/decisions.md`, tests) is consistent, and no tracked doc lists onboard's failure codes.

### Nit (P3)

`src/onboard.mjs:387`: `entry()` computes `line.indexOf("\t")` three times in one dense arrow; `const tab = line.indexOf("\t")` reads better and is cheaper. `ls-files --stage` is also re-run although `check.mjs:258` does the same parse; a shared helper would keep the two spellings of the format in one place.

## What I verified as sound

`ls-files --stage` / `ls-tree` field and mode parsing (blob is field 1 / 2, first TAB is the separator, `100644|100755` only, `-z` so no quoting, submodules and links excluded); root-project staged-vs-committed equivalence (`paths` is the index, `base` the merge-base tree, and both runs report the same); `git mv` stays tracked and a plain delete without an on-disk copy is not reported; same-blob-at-two-paths handling; `run`/`step` converting a throwing step into one blocking `check-not-run` line while other steps still run (`src/onboard.mjs:601-609`, `:649`); `reads: [["history","base"]]` matching what the step reads (`invalid` → `not run`); CLI exit 1 on the new failures and the `file` field naming the new path; no note when there is no base, which is fine because the other base-comparing checks print the degraded note; the 1275-entry ignored listing at 0.04 s here.

P1 or worse: 1
