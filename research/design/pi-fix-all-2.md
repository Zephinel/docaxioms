# Review round 2: `project().all` holds regular files only, submodules apart

Repo `/Users/rexxin/Development/docaxioms`, branch `fix-all-regular-files`, commit at `84d5b87` (the round-2 brief, per `.git/logs/HEAD`). Read-only: only file reads, no git, no build, no tests, no temp folders. Every behaviour below is traced in the source, not observed.

## The change as I read it

`src/check.mjs:189–222`:

```js
const walk = (dir = "", out = []) => { … if (stat.isSymbolicLink()) walked.push(path);
  else if (stat.isDirectory()) walk(path, out); else if (stat.isFile()) out.push(path); … };
const lstatOf = (file) => { try { return lstatSync(at(file)); } catch { return undefined; } };
const all = listed !== undefined
  ? listed.split("\0").filter((file) => file && has(file) && lstatOf(file)?.isFile() && !ignoredPath(file))
  : walk();
const submodules = listed === undefined ? [] : git(root, ["ls-files", "-z", "--stage"]).out
  .split("\0").filter((line) => line.startsWith("160000 ")).map((line) => line.slice(line.indexOf("\t") + 1))
  .filter((file) => has(file) && lstatOf(file)?.isDirectory() && !ignoredPath(file));
const linked = listed !== undefined
  ? listed.split("\0").filter((file) => file && isLink(file) && !ignoredPath(file))
  : walked;
```

Returned at 313–315; taken by `core-extra` (`[...all, ...submodules]`, 473) and by the `codeToDocs` match (`[...p.all, ...p.submodules]`, 1090), nothing else. Round-1 findings 1, 2, 3, 7, 8 (Pi) and 1, 2, 3 (Gemini) are closed in the code: files-only `all` on both branches, a real nested-repository fixture, guarded `lstat`, a submodule that must be a folder, folder test asserting codes. Pi 4 and 5 are closed as decisions and stated in the comment; Pi 9 and 10 as accepted. I agree with each of those closures.

## What I checked

- **Every user of `all`**: `core-extra` (473), `folders` for "documents named in code exist" (627), the history banner loop (754–756), the invariant aid's `read` (1014), `readPaths` (1018), `addedHistory` (1025), `codeToDocs` (1090); `onboard.mjs`'s `held` (127), `importFailures` (271), `budgetFailures`' `project` set (349). Every one either looks for a path (`p.has`, matchers) or is a read bounded to `currentDocs`/`all`/`agentFiles`.
- **Every user of `submodules`**: only 473 and 1090, as the note says. `core-extra` does not read; it slices the name and compares it with `core.files`. The `codeToDocs` match is a matcher over names.
- **A path cannot be in both lists**: `all` takes it when `lstat` says file, `submodules` when `lstat` says directory, so one path is in at most one of them (plus `linked`, which requires a link). No double counting, no folder leaking back into a reader.
- **Every user of `currentDocs`, `code`, `agentFiles`, `measuredAgentFiles`**: `currentDocs` (239) is `all` filtered, `code` (256) is `all` filtered, `current()` (241) adds `isFile`, so all three can only hold regular files now. `measuredAgentFiles` (251–255) adds only link bookkeeping.
- **Readers outside `all`, one by one**: profile-named roles through `fileFault` (core files, `decisions.file`, `sections[].document`, `commands[].jsonFile|makefile`, `research.items`, `card.file`, `projectChecks`) — each rejects a folder before any read; `bytes` for `core.files` and for `.gitattributes` guarded by `isFile`/`lstat` (460, 470); pins by `p.isFile` (`pins.mjs:139–145`); decision landing by `p.isFile` (806); the log aid by `p.isFile` (976); `reachableFrom` by `isFile` (415–430); `baseline.files()/has()/read()` are `100644`/`100755` blobs only (`baseline.mjs:56–58`, `160–162`); `garden.mjs` inherits `descriptionDocs` over `currentDocs`; `manage.mjs` never calls `project()`. Only one reader lacks the guard — Finding 5.
- **The tests**, name against assertion: check.test.mjs 89–101 (codes: `file-unreadable` for `docs/todo.md` and `law/LAW.md`, nothing for `weather/empty.py`), 103–121, 123–132, 134–142, 144–152; invariant.test.mjs 350–361. Each does assert what its name claims, with the gaps in Findings 2–4.

## What I could not check

- Nothing was run: I cannot claim a test passes or fails, only trace it.
- The `ls-files -z --stage` record layout (`mode SP object SP stage TAB path`, unquoted under `-z`) is from git's documented format and `git.mjs`, not from a run; same for `ls-files` being cwd-relative in a project folder of a larger repository (the new test at 134 depends on it).
- Whether `git ls-files -o` descends into a directory the index marks `160000`. The test at 119 asserts it does not (`!list.some(f => f.endsWith("/inside.md"))`); if it did, the assertion fails — which is the assertion's job, so no claim of mine rests on it.
- No Windows run, no case-insensitive volume, no FIFO, no uninitialised submodule probed.
- Whether `lstatSync(path, { throwIfNoEntry: false })` swallows `ENOTDIR` (core `.gitattributes` under a `core.dir` that is a file now, 468). Unchanged by this package; I did not want to rest a finding on it.

## Findings

### 1. P3 — only the git branch's `lstat` is guarded; the no-git branch still lets one path take down the whole run

Input: a project with no git repository, and a file that vanishes or cannot be `lstat`ed between `readdirSync` and `lstatSync` — a build step or editor cleaning up while `check` runs.

Wrong result: `walk` (194) calls `lstatSync(at(path))` bare. It throws out of `project()`; `check` catches it at 1196–1199 and returns every check as `not run: …`, so one racing file fails the whole run — exactly the class round-1 Pi finding 3 raised, fixed for `all` with `lstatOf` but not for the sibling branch. `isFile`/`isFolder` (179–180) have the same shape (`existsSync` then `statSync`), so a path deleted between the two also throws. The note says `all` "不论有没有 git 都只收 lstat 说是普通文件的路径", which reads as if both branches were guarded.

Fix: reuse the helper in `walk`: `const stat = lstatOf(path); if (!stat) continue;` (and make `isFile`/`isFolder` `(file) => lstatOf(file) !== undefined && …statSync…` in one guarded step). Cheap, and it makes the helper the single place that touches `lstat`.

### 2. P3 — the `codeToDocs` half of `submodules` is untested

Input: `codeToDocs: [{ code: "vendor/**", docs: ["docs/design.md"] }]` where `vendor` is a gitlink, working tree clean.

Wrong result now: no "matches no file" note (1090), as W5 round 2 wanted. But no test asserts it: check.test.mjs 113–121 asserts `p.submodules` and `core-extra` only, and no test anywhere builds a `codeToDocs` rule that matches a submodule and nothing else. Deleting `...p.submodules` from 1090 leaves the suite green, so the round-2 behaviour has no guard — the same shape round 1 flagged for `core-extra` before the test existed.

Fix: one case beside 113–121: stage `law/vendor` and use `codeToDocs: [{ code: "law/vendor/**", docs: ["docs/design.md"], base: "main" }]`, then assert the "code changed" aid has no `matches no file` note; a second, `code: "nowhere/**"`, keeps the note (already covered at 898–902).

### 3. P3 — "a submodule path that is a link now is a link" does not assert the link half

Input: check.test.mjs 123–132.

Wrong result: it asserts `[p.submodules, p.all.includes("law/vendor")] === [[], false]`. It never asserts `p.linked.includes("law/vendor")`, so a change that dropped links from `linked` (or made `linked` empty) would pass a test whose name says the path *is a link*. `linked` is what carries a linked agent file into `agentFiles`/`measuredAgentFiles` (241–255) and `onboard`'s budget step, so it is worth pinning.

Fix: `assert.deepEqual([p.submodules, p.all.includes("law/vendor"), p.linked.includes("law/vendor")], [[], false, true]);`

### 4. P3 — three decided shapes of `submodules` have no test

Input and expected result, all stated in the code comment or the note, none asserted:

- a gitlink whose folder is not on disk (`git submodule deinit`, sparse checkout) is not listed — 219 `has(file)`;
- a gitlink whose path is a regular file now goes into `all` (lstat says file) and not into `submodules`, so it is read as a file;
- a gitlink under an ignored path is not listed — 219 `!ignoredPath(file)`;
- a submodule named `AGENTS.md` is no agent file (`current()` requires `isFile`, 241), so it is neither budgeted nor read for imports.

Wrong result: each of those four is one edit away from flipping silently. The first is the one the note makes a promise about ("文件夹不在磁盘上的子模块不列").

Fix: extend 113–121 with `p.submodules` assertions after `rmSync` of one folder, after replacing one path with a file, and with `ignore: ["vendor"]`; and one case with a gitlink at `AGENTS.md` asserting it is in neither `p.agentFiles` nor `p.all`.

### 5. NIT — the history gate is the only reader left without an `isFile` guard

Input: `src/check.mjs:945`, `const now = bare(p.read(file));`, for a path `git diff --diff-filter=MD` names under `history.dir`.

Wrong result: I could not construct a reachable one. A path that is a folder on disk in the worktree reads to git as `D` (no read), and a file made a symlink is a `T`, which `--diff-filter=MD` drops. So this is defensive only. Note it because every other read of a non-`all` path is guarded, and this one would be one `if (!p.isFile(file))` from matching them — and if git ever reports an `M` for something `readFileSync` cannot read, the failure mode is the whole run, not one finding.

Fix: `if (!p.isFile(file)) return [found("history-changed", …)]` before the read, or reuse the `regular` this file already defines at 1019.

### 6. NIT — the two new platform-dependent tests skip nothing, and one is a first for this file

Input: check.test.mjs 123–132 (`symlinkSync`) and 144–152 (`execFileSync("mkfifo", …)`).

Wrong result: on a machine without `mkfifo` or without the right to make links, the test throws ENOENT/EPERM and `npm run check` fails. CI is Ubuntu only (`.github/workflows/check.yml`), so nothing in CI sees it. This file already has unguarded `symlinkSync` at 574, 600, 613, 645, 664, 710, 731, so the link test follows local practice; the `mkfifo` one is the first unguarded pipe in this file — `docaxioms.test.mjs:212` guards its own with `if (process.platform !== "win32")`.

Fix: give both `{ skip: process.platform === "win32" }`, as 672 and 861 do.

### 7. NIT — `walk` and `ignoredPath` disagree about one name

Input: an untracked `.DS_Store` in a project with no git, and the same project under git.

Wrong result: `walk` (193) skips `.DS_Store`; `ignoredPath` (ignoredBy) does not, so `all` can hold it in a repository and not outside one. Harmless today (it never ends in `.md` or a `codeExtensions` entry); it becomes a difference in what the checks read if a profile ever lists `.DS_Store` as an extension. Fix: drop the special case from `walk` (git's own ignore covers the common case) or add it to `ignoredBy`.

### 8. NIT — index duplication is now visible in a second list

Input: a conflicted index, where `git ls-files --stage` prints one record per stage.

Wrong result: `submodules` can hold the same gitlink path two or three times, so `core-extra` reports the same path two or three times (473). Pi round-1 NIT 10 accepted this for `all`; it is worth a line in the `submodules` comment, since the comment describes the list as if it were a set of paths. Fix: `.filter((file, index, files) => files.indexOf(file) === index)` at 219, or say in the comment that a conflicted index lists a path once per stage.

## Verdict

The delta does what it says: `all`, `currentDocs`, `code` and `agentFiles` can no longer hold a folder or a non-regular file on either branch, the two paths that must see a submodule name see it, and no other consumer needs one. Round-1 findings 1–3 and 7–8 (Pi) and 1–3 (Gemini) are closed, and the four new tests plus the invariant one each fail on the round-1 commit for a reason of their own. What is left is one unguarded `lstat` in the sibling branch (Finding 1), unproven coverage of the `codeToDocs` half plus the decided shapes (2, 4), and one assertion short of its own name (3). Nothing traced gives a wrong finding or a failed run on a plausible input; every gap is in what the tests would let through. Nothing in the class the package exists to remove is still reachable.

P1 or worse: 0
