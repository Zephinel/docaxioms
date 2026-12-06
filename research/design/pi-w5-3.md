# Review, round 3 — W5, invariant A and the core version (branch `w5-invariant-a`)

Read-only. No git, no builds, no tests, no temp folders; everything below is traced from source and computed by hand.

## What I checked

- `src/check.mjs` in the parts the fixes touch: `baseDocuments`/`ignoredBy` (53–64), `changedFiles` (130–140), `project()` in full (146–320) — `all`/`linked` (202–212), the agent-file identity code (227–244), `present` (272), `unknown`/`baseRef`/`baseline` (274–285) — the history gate (908–944), the log aid (946–971), the invariant-A aid (974–1048), the version aid (1050–1075), `codeToDocs` (1077–1119), plus the checks that read every current document (`links and anchors resolve` 478–491, `anchors are unique` 497–532, `current descriptions` 548–560, budgets 887–905, history banner 742, core-extra 458–461).
- `src/baseline.mjs` whole (`resolveBase`, `readBaseline`, the `edges`/`unsure` guard, `notes`/`decisionNotes`, `files()`), `src/profile.mjs` (`validate`, `problemsOf`, `invalidSettings`, `usableProfile`), `src/governance.mjs` (report entry, `made` notes).
- `src/onboarding.md` steps 3–4 and 5 (the retirement procedure, the `README.md` → `README.project.md` rule, the no-file-numbers note), `src/manage.mjs` `REPLACED`/`aside`/`init.replaced`.
- `test/invariant.test.mjs` (all tests, including the new ones from "each file this batch added…" on), `test/baseline.test.mjs` (`decisionNotes` contract, keys test), `test/findings.test.mjs` (the `checked` table), `test/docaxioms.test.mjs:78,84` (init's `.project.md` renames).
- `research/design/w5-review1.md`, `w5-review2.md`, `gemini-w5-2.md`, `pi-w5-2.md`, the W5 note in `modes-impl.md:48–58`, `mode-agreed.md` §3 (invariant A bullet, floors) and §7.2, `docaxioms.json`.

## What I could not check

- Nothing was executed: I cannot claim `npm run check` or any test passes, and every runtime claim below is traced, not observed.
- Without git I could not see the code as it was before this branch. Statements about "back as it was" or "restored to main's behaviour" rest on the brief, the round‑2 reports and the comments in the source.
- No Windows machine, and I did not probe a case-insensitive volume; the case-only behaviour is reasoned from `lstatSync`/`realpathSync` semantics and from the probe the new test itself uses. No disk that reports no file numbers was available.
- I did not re-read every check that uses `p.all` (`core-extra`, `codeToDocs`, `onboard` and pins are the ones I traced); no cost measured.

## Round-2 findings: verdicts

| Round-2 finding | Verdict |
|---|---|
| Gemini 1 (P1) one added file claims several dropped documents; root `CLAUDE.md` can take a file | **fixed**: shared `taken` (1028–1037), root `CLAUDE.md` excluded from `gone` (1021); test at 283. Residual, not this bug: the tie-break between same-named documents (finding 2). |
| Gemini 2 (P2) retired history files not claimed | **fixed**: same `taken`. |
| Gemini 3 (P2) `baseline.notes` (the profile note) dropped | **fixed** in both W5 aids (990, 1056). The log aid (971) still keeps only `degraded`; I judge that harmless — it compares base *files*, not the profile — but the note now says otherwise (finding 9). |
| Gemini 4 (P2) empty text matched; rename tried before `present` | **fixed**: `text.trim()` (1041), the `present` branch first (1019–1024); test at 298. |
| Gemini 5 (P3) duplicate bullet in the W5 note | **fixed**. |
| Pi 1 (P2) the profile note is dropped in the W5 aids and the log aid | **fixed** for the W5 aids; the log aid is as above. |
| Pi 2 (P2) one added document renames several | **fixed**. |
| Pi 3 (P2) history gate and `codeToDocs` fall back to `origin/main` when `history.base` is invalid | **fixed** for the invalid setting (918, 1081); both still resolve the *commit* themselves, which now diverges from `baseline()` in a shallow clone (finding 6). |
| Pi 4 (P2) case-only rename with an edit reported unread | **fixed** by dev/ino (1004–1010); that same test brings two new misjudgements (findings 4, 10). |
| Pi 5 (P2) agent file replaced by a link reported unread | **fixed** via `p.agentFiles` (1010); a root `CLAUDE.md` replaced by a link that is *not* loaded, or by a folder, is still unread while its deletion is exempt (finding 7). |
| Pi 6 (P3) `all` keeping only regular files hides a submodule; `codeToDocs` note untrue | **half fixed**: gitlinks are back, so `core-extra` sees a submodule and `matches` (1093) is true — but `all` now admits *every* directory, not just gitlinks (finding 5). |
| Pi 7 (P3) "a history file the base already had does not count" read by path, not name | **closed as a decision**: the note now says the file is "this batch added" by path and matched by name, and 1029 implements exactly that; a test pins it. A real false positive survives for retired `README.md`s (finding 1), and a case-spelling hole in "added" (finding 3). |
| Pi 8 (P3) the W5 note claims more than the code does | **mostly fixed** (governance named, the invalid-setting claim narrowed); the history gate and `changedFiles` are still unnamed (finding 9). |
| Pi 9 (P3) `invalidSettings` marks a whole list for one bad item | **documented** in the note; no list-valued W5 setting, so nothing changes. |

## Findings

### 1. P1 — a correctly retired `README.md` is reported as a dropped document

`src/check.mjs:1029–1039` (the history-name match), against `src/onboarding.md:78`.

`src/onboarding.md:78` prescribes: a retired document "goes to `onboarding/` in the history folder at the path it had … It keeps its name, except that a `README.md` becomes `README.project.md`, because the check looks for no banner in a file named `README.md`" (the banner checks skip `*/README.md`, `src/check.mjs:742` and `929`).

Input: base profile `history.dir: "docs/old"`; the base holds `docs/README.md` (`# Index\n`) as a current document — the template's index, which `init` did *not* rename, so `init.replaced` is empty. The branch retires it the documented way: `git mv docs/README.md docs/old/onboarding/docs/README.project.md`, banner added under the title.

Result: `addedHistory` holds `docs/old/onboarding/docs/README.project.md`, but `base` is `["README.md"]` and the basename `README.project.md` matches nothing (1038–1039); the text differs (banner), so the rename branch cannot fire. Finding: `current-doc-deleted docs/README.md: a current document of the base is no longer at this path, and no file of its name was added to docs/old`. The documented, correct retirement is reported as a drop; as the planned gate it would fail the guide's own step 4. The only test that retires a `README.md` (`test/invariant.test.mjs:293–296`) uses `docs/old/2026/README.md`, a name the guide says not to use, so the suite never reaches this.

Fix: accept the `.project` spelling in the name match, shared with `manage.mjs`'s `aside()` — for a base name ending `.md`, also accept `<stem>.project.md` (and, symmetrically, treat a retirement of `docs/old/…/README.project.md` as `README.md`). Add a test that retires `docs/README.md` as `README.project.md`.

### 2. P2 — with two documents of the same name, the dropped one is excused and the retired one is reported

`src/check.mjs:1032–1039`.

Input: base docs `api/README.md` (`# API\n`) and `cli/README.md` (`# CLI\n`). The branch retires `cli/README.md` (`git mv cli/README.md docs/old/onboarding/cli/README.md`, banner added) and deletes `api/README.md`. Both have the basename `README.md`; `addedHistory` has one file; `gone` is walked in base-path order, so `api/README.md` claims it first (the retired file's *text* is never looked at). Result: no finding for `api/README.md` (the real drop) and `current-doc-deleted cli/README.md` for a document that is correctly retired, telling the reader to retire it again.

`test/invariant.test.mjs:293–296` has this exact shape but its fixture's text happens to belong to the first path (`api`), so the arbitrary pick reads as correct there.

Fix: among candidates with the same name, prefer the one whose text is the gone document's text, or holds it after the banner (`texts.get(one).includes(text)`); keep the first as the fallback, and when several remain equally good add a note that the match is ambiguous. Add the mismatched fixture.

### 3. P2 — "this batch added" is decided by the path string, so a case-only spelling change can excuse a real drop

`src/check.mjs:1029–1030` (`!there.has(one)`), on a volume that ignores letter case.

Input: base `docs/a.md` and `docs/b.md`, both exactly `# TBD\n`. The branch runs `git mv docs/a.md docs/A.md` (a case-only rename, allowed on macOS) and deletes `docs/b.md`. `docs/a.md` is still read — node identity resolves the old spelling to the same file (1010) — so it is kept and never goes into `gone`. But `docs/A.md` is not in `there` (the base spelt `a.md`), so it counts as *added*, and it matches `docs/b.md`'s text: note `docs/b.md: renamed to docs/A.md, with the same text`, and **no finding**. A document that was deleted is silently excused by a file that was already in the base.

Variant with the same cause, on the history side: base has doc `docs/a.md` and history `docs/old/a.md`; the branch deletes `docs/a.md` and moves the history file to `docs/old/2020/a.md` in the same batch — the pre-existing record at a new path becomes "added" and retires `docs/a.md`. (The history gate then reports the old path deleted, so this one is not fully silent.)

Fix: decide "added" by what the disk says, as `stillRead` does: exclude a candidate whose on-disk spelling is a base path — compare the file's on-disk (case-normalised) spelling with the base paths' lower-cased forms when the volume ignores case (probe once, as `test/invariant.test.mjs:325` already does), or compare the candidate's text with the base's text at the case-folded path. Add a test with the input above.

### 4. P2 — on a disk that reports no file number, every base document becomes `current-doc-unread`

`src/check.mjs:1004–1010`.

`node()` returns `undefined` when `lstatSync(...).ino` is 0 — the case this repo already handles elsewhere: `src/check.mjs:238–239` ("A disk that numbers no file (0) tells nothing, and then each link is measured under its own name") and `src/onboarding.md` §5 ("on a disk that gives no file numbers, it is measured under its own name instead"). Here the same value empties `readNodes`, so `stillRead` degrades to `p.agentFiles.includes(file)` only.

Input: any repository on such a volume (some network/FUSE shares; FAT on some systems), with one base document `docs/a.md` unchanged and read. Result: `current-doc-unread docs/a.md` — and the same for every base document that is not `AGENTS.md`/`CLAUDE.md`, each with the "keep it a current document, or retire it" message. The aid reports the whole documentation as unread on a disk the tool supports elsewhere.

Fix: fall back to paths when `node()` is undefined, as `project()` does — e.g. `stillRead = readNodes.has(node(file)) || (node(file) === undefined && pathsRead.has(file))`, where `pathsRead` is the on-disk spelling of the current documents and of the history files. A test can simulate it only by mocking the stat, so at minimum pin the fallback in a unit test of the predicate.

### 5. P2 — `all` now holds directories, and a document replaced by a folder makes several checks throw

`src/check.mjs:202–207`: `all` keeps every path `git ls-files` gives whose `lstat` is not a symlink, so a directory that the index still lists passes.

Input: a git repository with a tracked document replaced by a folder — `rm docs/a.md && mkdir docs/a.md` (no commit, no `git rm`; the index still lists `docs/a.md`). `has("docs/a.md")` is true, `lstat` says directory, so `all` and `currentDocs` (228) hold the directory. The "links and anchors resolve" and "anchors are unique" checks call `p.markdown(file)` → `p.read` → `readFileSync` on a directory, which throws `EISDIR`; `runCheck` turns that into a check with `errors`, and an error running a check fails `check` (AD‑7). The same happens to `code` (231) when `src/x.js` is replaced by a folder, in "current descriptions narrate past changes". So instead of the W5 aid's `current-doc-unread` the user gets a hard failure. The new test for the folder case (`test/invariant.test.mjs:200–202`) does exactly this input but only reads the invariant check's result, so it never sees the other checks' errors.

Fix: keep gitlinks, not every directory — filter with `lstatSync(at(file)).isFile()` plus paths whose `git ls-files -s` mode is `160000` (one extra git call, or reuse `ls-files -s` for `listed`). That restores round 1's regular-file filter for everything except the submodules round‑2 finding 6 wanted, and the invariant aid needs nothing from `all` for a folder because `present()` (272) lstats it.

### 6. P2 — the history gate and `codeToDocs` still choose the base commit themselves, so they can use one `baseline()` refuses

`src/check.mjs:918–919` and `130–140`/`1080–1084`, against `src/baseline.mjs:94–110`.

The invalid-setting guard is fixed, but both readers still call `resolveBase` instead of `p.baseline()`.

Input A (shallow clone): `--depth=N` with the base ref fetched shallowly, in a branch long enough that git's merge base is an older meeting point past a shallow edge. `readBaseline` sees an edge not below that base and returns `state: "none"` with the "this clone does not have all of the history" reason; the history gate diffs `docs/old` against that older commit anyway and reports `history-changed`/`history-deleted` for changes that were legitimate long before the base — a false gate failure in CI, while the decisions gate, the log aid and both W5 aids in the same run say nothing was compared.

Input B (base absent): no `origin/main` in the clone. `resolveBase` falls back to `HEAD` with `degraded`; the history gate compares the working tree with `HEAD` (committed changes unseen) while every other base comparison is a note.

Fix: take the commit from `p.baseline()` in both: the history gate uses `baseline.base`, guarded by `baseline.state === "none"` (its `degraded` note), and `changedFiles`/`getChanged` take `p.baseline().base`. Then the note's claim (finding 9) can be true.

### 7. P3 — the root `CLAUDE.md` is exempt when deleted but not when it is a link that is not loaded, or a folder

`src/check.mjs:1019–1026`.

Input: base `CLAUDE.md` (`@AGENTS.md\n`); the branch replaces it with a symlink leading out of the repository, a broken symlink, or a folder named `CLAUDE.md`. `node()` is `undefined` for a link, `p.agentFiles` has no entry (`current()` needs `isFile`), `present` is true → `current-doc-unread CLAUDE.md`, with "keep it a current document, or retire it into docs/old". Deleting the same file is exempt at 1021 because "it holds no document".

Fix: skip the root `CLAUDE.md` in the unread branch too, or state in the W5 note that only its deletion is exempt.

### 8. P3 — an invalid *current* `ignore`/`core.dir` is taken as absent when a usable baseline profile exists

`src/check.mjs:992` (the guard lists `["ignore"]` and `["core","dir"]` only when `!baseline.profile`).

Input A: base profile usable; the current profile sets `ignore: "docs"` (a string — invalid for `files`, so `usableProfile` drops it). The checks read `docs/` as if it were not ignored, so a base document the profile now means to exclude counts as read and no `current-doc-unread` appears; A6 says a setting the check reads and cannot read is unknown, not absent — the exact rule round 1 fixed for the base side.

Input B: base profile usable; the current profile sets `core: { "dir": "core/", … }` (`dir^` invalid, so the whole `core` is dropped). `p.inCore` now matches nothing, so a base document moved into `core/` is picked up as an ordinary current document — and if its text is unchanged it can even be claimed as a "rename" at 1041 — instead of `current-doc-unread`.

Fix: ask `unknown(["ignore"])` and `unknown(["core","dir"])` for the current profile as well, independent of the baseline, and extend the note's wording accordingly (the *base* side already uses the base profile's valid settings, so it needs no change).

### 9. P3 — the W5 note still claims more than the code does

`research/design/modes-impl.md:48–49`.

Two sentences are still untrue. "`baseline()` … 供读基线 profile 或文件的检查共用" leaves out the history gate (`src/check.mjs:919`) and `changedFiles` (131), which read the base themselves — the same fact as finding 6. "`readBaseline` 的说明分两种：`notes` 是每个读基线的检查都要带的" is untrue of the log aid (`src/check.mjs:971`), which keeps only `baseline.degraded` and drops `baseline.notes`.

Fix: name the history gate and `changedFiles` as readers of their own (or route them through `baseline()` as finding 6 suggests), and either add `baseline.notes` at 971 or say the log aid reads the base's files only and needs neither note.

### 10. P3 — the dev/inode test can excuse a document that no longer is read at its path, through a hard link

`src/check.mjs:1004–1010`.

Input: base `docs/a.md`; the current profile ignores `docs/a.md`; `docs/b.md` is a hard link to the same inode (a link-dest copy tool, or `ln docs/a.md docs/b.md`). `p.all` drops `docs/a.md` (ignored) but keeps `docs/b.md`, whose node equals `node("docs/a.md")` → `stillRead` true → kept, though no current document of the check is read at that path (without the identity test it would be `current-doc-unread`).

The identity test exists for "the same file under another spelling"; a hard link is another *name*, not another spelling of the same path. Fix: compare the on-disk spelling — `realpathSync.native` of a path `lstat` says is a regular file, made relative to the root, which is what `onboard.mjs`'s `actual()`/`identity()` do — rather than dev/ino. A final symlink must not be resolved (a link is not read), so gate on `lstat(...).isFile()` first. That also removes finding 4.

Windows: I could not check it. The `${dev}:${ino}` string with `bigint` is safe against a 64-bit file index, but the behaviour still depends on the filesystem: a Windows volume that reports `ino` 0 (FAT, some network shares) hits finding 4, and if `dev` were shared between two volumes, a link from one to the other could collide. Both need a real Windows run.

### 11. P3 (may be intended) — the version aid says nothing at all in a first onboarding

`src/check.mjs:1054–1060`.

When `readBaseline` returns `state: "first"` (nothing at `docaxioms.json` in the base tree — the normal case for a brand-new project), `degraded` is null and `notes` is empty, so the aid returns `{ findings: [], notes: [], checked: 0 }`: a check that looked at nothing and says nothing. The design asks for a note only when there is *no* baseline, and here there is a baseline without a profile, so this may be deliberate — but a line saying so would match the A6 pattern used everywhere else (the invariant aid in the same state compares documents and is silent about the missing profile too).

Fix: one note when `state === "first"` — "the base has no docaxioms.json, so no core version was compared" — in both aids or in neither.

## Coverage gaps (not findings)

`test/invariant.test.mjs` has no test for: a document retired under the `README.project.md` spelling (finding 1); two same-named documents where the retirement's text belongs to the second (finding 2); a case-only rename together with a deletion, on a case-insensitive volume (finding 3); a disk without file numbers (finding 4); a document replaced by a folder **as the other checks see it** (finding 5 — the existing folder test inspects only the invariant result); the history gate and `codeToDocs` against the same commit `baseline()` chose (finding 6); a root `CLAUDE.md` made a link out or a folder (finding 7); an invalid current `ignore`/`core.dir` with a usable baseline profile (finding 8); a hard link (finding 10). There is still no test feeding one tree through both `baseDocuments` and `currentDocs`, which round-1 Pi asked for when the rule was shared.

P1 or worse: 1
