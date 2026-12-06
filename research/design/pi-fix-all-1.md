# Review round 1: `project().all` keeps only regular files and submodules

Repo `/Users/rexxin/Development/docaxioms`, branch `fix-all-regular-files`. Read-only: nothing was run except file reads; no git, no build, no tests, no temp folders.

## The change as I read it

`src/check.mjs:203–215`

```js
const listed = inGitRepo(root) ? git(root, ["ls-files","-z","--cached","--others","--exclude-standard"]).out : undefined;
const submodules = new Set(listed === undefined ? [] : git(root, ["ls-files","-z","--stage"]).out
  .split("\0").filter((line) => line.startsWith("160000 ")).map((line) => line.slice(line.indexOf("\t") + 1)));
const all = listed !== undefined
  ? listed.split("\0").filter((file) => file && has(file) && (lstatSync(at(file)).isFile() || submodules.has(file)) && !ignoredPath(file))
  : walk();
```

Old filter (per the brief and `research/design/pi-w5-3.md:85`): `has(file) && !isLink(file)`. So the only inputs that change membership are paths that exist and are not links and not regular files — that is, folders, FIFOs, sockets, devices — minus index mode `160000`.

## What I checked

- **Every consumer of `all`.** `check.mjs` 465 (`core-extra`), 619 (document-folder set), 746 (history banner, **reads**), 1006 (`read.set`), 1010 (`readPaths`), 1017 (`addedHistory`), 1082 (`codeToDocs` `matches`); `onboard.mjs` 127 (`held`), 271 (imports, **reads**), 349 (`project` set). `check.mjs:486`, `963` and `1001` are local shadows (`p.currentDocs`, and twice `baseline.files()`) — worth knowing, not part of `all`.
- **Every consumer of `currentDocs`** (`check.mjs` 399, 486, 507, 523/525, 558, 652, 736, 767, 895, 1010; `pins.mjs:119`; `relaxations.mjs:133`; `onboard.mjs` 165, 271, 309, 324; `garden.mjs:11`) and of `code` (558, 580, 622) and `agentFiles`/`measuredAgentFiles` (235, 248, 895, `onboard.mjs` 116, 348–351) and `notOwnFile` (826, 969).
- **Whether any of them needs a path `all` no longer holds**: no. The paths lost are folders and things that are not files; every consumer of a lost path wants to *read* it, and no check asserts the existence of a document except through a path the profile names (`entries`, `card.file`, `decisions.file`, `research.items`, `core.files`, `sections[].document`, `commands[].jsonFile|makefile`) — and each of those is guarded by `fileFault`/`isFile` and turns a folder into a `file-unreadable` finding rather than a read. Verified one by one: `check.mjs` 439–466, 545–552, 577–580, 731–740, 762–770, 806–808, 872–875. `history.dir` is a folder by design. `logFiles` treats a present log name as "a file only", and the log aid guards with `isFile` before reading (969–971).
- **Whether any consumer reads a path `all` still holds that is not a file**: yes — the gitlinks. Finding 1.
- **Files read outside `all`**: `baseline.files()` is already `100644`/`100755` only (`baseline.mjs:160–162`), `readAt`/`inTree` refuse folders, `onboard.mjs`'s `text()` is only reached after `fileAt()` says `isFile()` (229), `manage.mjs` guards every rename with `lstatSync(...).isFile()` (204, 210). So the residue of the reported bug class is Finder 1 only.
- **Other non-regular paths**: FIFO/socket/device (git branch: now dropped, correct; no-git branch: still kept — Finding 2), unreadable regular file (Finding 4), gitlink with a missing folder (Finding 5), gitlink that is a file now (kept as a file; harmless — `current()`/reader see a file), path with a tab or newline (fine: `-z` disables quoting, and `indexOf("\t")` is unambiguous because mode/object/stage contain no tab), project inside a larger repository (`-C root`, no `--full-name`, so both calls are root-relative — consistent).
- **Tests**: `test/check.test.mjs:88–107`, `test/invariant.test.mjs:184–196`, and the W5 note at `research/design/modes-impl.md:65`.

## What I could not check

- Nothing executed: I cannot claim `npm run check` or any test passes, and every behaviour below is traced, not observed.
- The `git ls-files -z --stage` record layout (`mode SP object SP stage TAB path`, no quoting under `-z`) is from the documented format and from reading `git.mjs`, not from a run here.
- Whether `git ls-files -o` skips a directory the index marks `160000` when that directory holds no nested repository (Finding 8): I believe it skips, which is what makes test 96–107 pass, but I could not observe it.
- No Windows, no case-insensitive volume, no FIFO, no uninitialised submodule to probe.

## Findings

### 1. P3 — `all` holds folders again (gitlinks), and every reader of `all`, `currentDocs` and `code` reads them as text

Input: a repository with an index entry of mode `160000` whose path ends in `.md`. For example `git update-index --add --cacheinfo 160000,<sha>,docs/old/a.md`, or a submodule added at such a path; also any gitlink that is a symlink to a folder (it lands in `all` through `submodules.has` **and** in `linked`).

Wrong result, traced:

- `all` keeps it (`submodules.has(file)`); `currentDocs` (232) keeps it because nothing tests the mode; `code` (249) keeps it if the name ends in a `codeExtensions` entry.
- `check.mjs:558` (`decision numbers`) and `580`/`588` (`cited sections`) and `622` (`documents named in code exist`) call `p.read(file)` on `p.code` → `readFileSync` on a folder → `EISDIR`. `runCheck` records it as `errors`, and an error running a check fails `check` — the exact failure the package exists to remove.
- `check.mjs:746` (history banner) reads `p.read(file)` for a `.md` under `history.dir`; `pins.mjs:119–120` (`p.markdown`), `check.mjs` 486/507/895, `onboard.mjs:271`→`importSites`→`p.markdown` do the same for `currentDocs`. `garden.mjs` inherits it through `descriptionDocs`.
- Worse than an error, in the invariant aid: `read = new Set(p.all)` (1006) and `addedHistory` (1017) count a `.md`-named gitlink under `history.dir` as *a file this batch added to history*. So deleting `docs/a.md` while a gitlink sits at `docs/old/a.md` produces no `current-doc-deleted`: a base document silently retires against a folder. That is a false negative in the one check written to catch lost documents.

`agentFiles` is safe (`current()` requires `isFile`, 234), so a gitlink named `AGENTS.md` is only reachable through `p.all` in `onboard.mjs:271`.

Fix: keep `all` meaning "files". Return the gitlinks as their own value, `submodules` (already computed — just add it to the returned object at 300–320), and let the two places that want a folder in the project name it explicitly:

```js
// 465
const extra = [...all, ...submodules].filter((file) => inCore(file) && file !== attributes && !(file.slice(dir.length + 1) in files));
// 1082
const matches = [...p.all, ...p.submodules].some(matchCode) || [...(changed ?? [])].some(matchCode);
```

and, if 619 is meant to see documents inside a submodule's folder name, add them there too; otherwise nothing else changes. The alternative — filtering `currentDocs` (232), `code` (249) and the 746/1017 readers with `!submodules.has(file)` — is four edits instead of one, and leaves `all` documenting something untrue. Cheapest correct variant: make `all` files-only and add `submodules` beside it.

### 2. P3 — without git, `walk()` still puts FIFOs, sockets and devices in `all`, so the two branches now disagree — and a FIFO hangs `check`

`src/check.mjs:189–198`, unchanged by this fix; the brief says so on purpose.

Input: a project with no git repository, and a FIFO at `docs/x.md` (`mkfifo docs/x.md`).

Wrong result: `walk()` pushes anything that is not a link and not a catchable folder (`else out.push(path)`), so `all` and `currentDocs` hold the FIFO, and `p.read → readFileSync` **blocks** on open until a writer appears. `check` hangs with no output and no error; there is no timeout anywhere. A socket gives `ENXIO` instead, which reads as a check error. In the git branch the same input is now dropped silently.

Fix: `else if (stat.isFile()) out.push(path);` — then both branches mean the same thing, and the no-git case stops being able to block. Say in the comment at 207 that a path that is not a regular file is not a file the checks read, whichever way the list was made (this also covers the gitlink sentence that follows).

### 3. P3 — the `lstatSync` in the new filter is not guarded, so a disappearing entry fails the whole `project()`

`src/check.mjs:211`.

Input: a tracked file that vanishes between `existsSync` (inside `has`, 179) and `lstatSync` — a build step or editor cleaning up while `check` runs, or an NFS/`sshfs` blip; or `lstat` failing with `ELOOP`/`EACCES` on a path whose parent is swapped.

Wrong result: `lstatSync` throws out of `project()`; `check` catches it at 1188–1190 and turns **every** check into `not run: …`, i.e. one racing file fails the whole run. The pre-fix filter could not throw: `isLink` (199–201) is `try`/`catch`.

Fix: one guarded helper, used by both, e.g.

```js
const regular = (file) => { try { return lstatSync(at(file)).isFile(); } catch { return false; } };
```

`check.mjs:1011–1013` already has exactly this (`regular`), so this is reuse, not new code.

### 4. P3 — `all` means "lstat says regular file", not "readable file", so an unreadable tracked file still fails `check` with an error

Input: a tracked document with mode `000` on a machine whose user is not root.

Wrong result: `lstat` says regular → `all` → `p.read` → `EACCES` → `errors` → `check` fails with "error running", not with a finding. The comment at 207 ("is not a file the checks read") claims more than the predicate delivers, and every *profile-named* file with the same fault gets a clean `file-unreadable` finding instead (`fileFault`, 118–124). Not a regression — the old filter had the same hole — but the package now states an invariant it does not hold.

Fix: decide one way and write it down. Either widen `regular()` to a readability probe (expensive, and `read()` already throws) or correct the comment to "a path lstat says is a regular file is read, and one that cannot be read fails the check that reads it", and leave the behaviour.

### 5. P3 — a gitlink whose folder is not on disk is silently dropped, though the comment now says a submodule *is* a path of the project

`src/check.mjs:204–211`.

Input: a clone where a submodule is in the index but its directory was never created (`git submodule update` not run; a sparse checkout that omits it; a `git submodule deinit` that removed the worktree).

Wrong result: `has(file)` is false, so the gitlink is filtered out. `core-extra` does not report a missing submodule in the core folder, and `codeToDocs` cannot match it through `p.all`. Not a regression (the old filter required `has` too), but the new comment "A submodule is one path of the project, a folder on disk" is now the statement of a rule the code applies only when the disk agrees.

Fix: either keep `has(file)` and say so in the comment ("a submodule is one path of the project when its folder is there"), or keep the gitlink regardless of `has` and rely on the existing `present()`/`isFile` guards — but then `currentDocs`/`code` need `!submodules.has(file)` (see Finding 1) or the EISDIR comes back for a missing `.md`-named submodule too.

### 6. P3 — the gitlink decision is untested in the shapes that can still hurt

Missing coverage:

- a gitlink whose path ends in `.md` or in a `codeExtensions` ending (Finding 1), including the `addedHistory` false negative at 1017;
- a gitlink in `history.dir`;
- an uninitialised/missing submodule folder (Finding 5);
- any no-git case (`walk()`), which is now the only branch where `all` can hold a non-regular file (Finding 2);
- an unreadable regular file (Finding 4).

Fix: one test in `test/check.test.mjs` beside 96–107 that stages two gitlinks, `law/vendor` and `docs/old/x.md`, and asserts `project().all`, `p.code` and `p.currentDocs` hold neither — which is what a fix along Finding 1 makes true.

### 7. P3 — the folder test asserts only that no check errored, not what each check then reported

`test/check.test.mjs:88–94`. `failing()` (75–82) asserts no check has `errors`, which is the regression the bug needed, but the loop at 90 throws its result away, so the test also passes if a future change makes `docs/todo.md` vanish from every check with no finding at all, or makes `law/LAW.md` stop being reported `file-unreadable` by the core check.

At the same time this closes a real gap: `test/invariant.test.mjs:184–188` already had the folder case, and passed with the bug present, because that helper only asserts `errors` on the three aid checks it picks (`invariant.test.mjs:52–60`) — so no test in the suite ever asserted a clean run for a folder at a tracked path. Worth saying so in the test's comment, since it explains why the bug survived.

Fix: assert the codes. `docs/todo.md` is `research.items` → `file-unreadable`; `law/LAW.md` is a core file → `file-unreadable`; `weather/empty.py` → no finding.

### 8. NIT — the submodule fixture is not a submodule, so one assertion rests on undocumented git behaviour

`test/check.test.mjs:99–105`. The fixture stages a `160000` entry at `law/vendor` and writes `law/vendor/x.md`, but writes no nested repository: a real submodule has a `.git` file inside it. The assertion `!all.includes("law/vendor/x.md")` is therefore true only because `git ls-files -o` does not descend into a directory its index marks `160000`. If it did descend, `x.md` would be untracked-but-listed, the filter would keep it (it *is* a regular file), and both assertions fail — `all` and `core-extra` (the `deepEqual` at 106). I could not confirm which way git goes.

Fix: `put("law/vendor/.git", "gitdir: ../.git/modules/vendor\n")` so the fixture is what a submodule looks like, and keep the assertion.

### 9. NIT — two git calls where one was, and three `all`s shadowing three other things

`src/check.mjs:205` adds one `git ls-files --stage` process per `project()` — run unconditionally, even for projects whose profile has no `core.dir` and no `codeToDocs`. Fine for `check`/`garden` (one `project()` each) and acceptable for `onboard` (which calls both). Note it only: it is now also a second, unshared read of the index, so `listed` and `submodules` can disagree if the index changes between the two calls — same class as Finding 3, far less likely.

On naming: at 486, 963 and 1001 the local `all` means `p.currentDocs`, `baseline.files()` and `baseline.files()`. A reader who greps `all` in this file gets four different values; the new `submodules` name, if returned, should not be shadowed the same way.

### 10. NIT — duplicated paths on a conflicted index (pre-existing, unrelated to this fix)

`git ls-files --cached` prints one path per stage during a merge conflict, so `all`, `currentDocs` and `code` can hold a path two or three times, and budget/`checked` counts inflate. Untouched by this package; mentioned only because the `all` filter is the place where a `.filter` could dedupe at no cost.

## Verdict

The fix removes the reported `EISDIR` for every shape I could trace — folder at a tracked path, folder under an untracked name, nested repository directory, FIFO under git — and it keeps the round-2 submodule behaviour `core-extra` and `codeToDocs` rely on. No consumer of `all`, `currentDocs`, `code`, `agentFiles` or `notOwnFile` needs a path that `all` no longer holds. The one thing it leaves open is the same bug class in a narrower shape: a folder (gitlink) is back inside `all`, and nothing downstream distinguishes it from a file; making `all` files-only and returning `submodules` beside it removes that in one edit. Findings 2, 3 and 4 are cheap guard/consistency edits; 6–8 are test work.

P1 or worse: 0
