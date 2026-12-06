# Review, round 4 — W5, invariant A and the core version (branch `w5-invariant-a`)

Read-only. No git, no builds, no test runs, no temp folders; every claim below is traced from source and computed by hand.

## What I checked

- `research/design/modes-impl.md:48–61` (the W5 note as it is now), `research/design/mode-agreed.md:31–52` (§3, invariant A and floor 7), `research/design/w5-review1.md` ("Decided by the owner"), `*-w5-{1,2,3}.md` for round 1–3 findings and which of them the redesign removed.
- `src/check.mjs`: `baseDocuments`/`ignoredBy` (53–63), `semver`/`semverOrder` (71–89), `project()` in full (146–320) with `all`/`linked` (202–212), `currentDocs`/`agentFiles` (228–244), `present` (271–273), `unknown`/`baseRef`/`baseline` (275–284); the invariant-A aid (978–1031); the version aid (1033–1053); adjacent base readers: decisions gate (807–835), history gate (913–947, the `*/README.md` filter at 926), log aid (950–975), `codeToDocs` (1057–1087).
- `src/baseline.mjs` whole (`resolveBase`, `readBaseline`, `notes`/`decisionNotes`, `files()`), `src/profile.mjs` (`validate`, `withoutNulls`, `invalidSettings` 118–124, `usableProfile`), `src/git.mjs` (`git`, `inGitRepo`, `commitOf`), `src/manage.mjs` (`REPLACED`, `aside`, `replaced` orientation), `src/onboarding.md` steps 4–5 (retirement paths, `README.project.md`), `templates/docaxioms.json` (`history.dir: docs/history`, `entries` includes `docs/README.md`) and `templates/docs/history/README.md`.
- `test/invariant.test.mjs` (all tests), `test/findings.test.mjs:117–118` (counts).

Verified clean by tracing: the path-only rule behaves as the brief states for a deletion, a rename, an ignored/profiled path, an untracked-and-git-ignored file, a link, a broken link, a folder, a link out of the repository, an `init`-renamed file (both kept and unread), a retirement at any depth, the `README.project.md` alias, a history file the base already had, a non-Markdown retirement, a first onboarding, an unusable base profile. `semver` parses the SemVer 2.0 grammar used here (numeric identifiers without leading zeros, alphanumeric ones, build metadata dropped) and `semverOrder` implements the precedence rules (`BigInt` for numeric parts, pre-release below release, numeric below alphanumeric, ASCII order, longer identifier set higher when a prefix). The A6 guards hold: `history`/`history.dir`, `history.base`, `ignore`, `core.dir`, `init.replaced`, `core.version`, whole-`core` drops, `null` as “unset”, `first`/`unusable`/`none` states all become notes with `checked: 0`, never a finding or a silent pass; `covers()` is prefix-symmetric, so a drop at `["history"]` or `["core"]` does reach `["history","base"]` and `["core","version"]`. No dead code from the removal: `node()`/`loaded`/`leadsToLoaded`/`measuredAgentFiles` still serve the budget check (231–244, 891), and the invariant aid's `read`/`there`/`regular` are used.

## What I could not check

Nothing was executed: I cannot claim `npm run check` or any test passes. No git, so I could not see the pre-redesign text; statements about “removed” rest on the brief and rounds 2–3. No case-insensitive volume and no Windows. The sparse-checkout claim (finding 2) relies on git's documented behaviour (`ls-files --cached` lists skip-worktree entries; `existsSync` is false for files outside the cone), not on an observed run. Cost of the extra `files()` call was not measured.

## Findings

### 1. P2 — a history record named `README.md`, moved in the same batch, silently excuses a dropped `README.md` document

`src/check.mjs:1012–1016` (`addedHistory`, `retired`) together with `src/check.mjs:926` (the history gate's filter). The W5 note (`modes-impl.md:60`) says the moved-record limit is visible because “history 文件检查会报旧路径被删”; that is false for a record whose path ends in `/README.md`, and the template ships exactly one (`templates/docs/history/README.md`).

Input: base profile with `history.dir: "docs/history"`; base holds the current document `docs/README.md` (the template's index, `entries` contains it) and the history record `docs/history/README.md`. The batch runs `git mv docs/history/README.md docs/history/2026/README.md` and deletes `docs/README.md` without retiring it. Then `addedHistory` = `{"README.md"}` (the new path is not in the base tree), `retired("docs/README.md")` is true, so `findings` is empty; the history gate's diff has a `D` at `docs/history/README.md`, dropped by the `!file.endsWith("/README.md")` filter; no other check requires `docs/README.md` (the entries gate needs only one entry to exist, `check.mjs:760`). A current document of the base disappears with no finding at all, and the note says this cannot be silent.

Fix: apply the `*/README.md` exemption only to content changes — e.g. at `check.mjs:926` keep `kind === "D"` and filter `M` only (`--diff-filter=M` for README paths, `MD` otherwise). The moved record is then reported as `history-deleted`, which is what the note promises. (If the owner prefers to accept the silence, `modes-impl.md:60` must stop claiming the history check reports it.)

### 2. P2 — a document that is tracked but not checked out (sparse checkout / skip-worktree) is reported `current-doc-deleted`, with a false message

`src/check.mjs:271–273` (`present`, working tree only) and `src/check.mjs:1003–1029` (`readPaths` from `p.all`, which is filtered by `has(file)`, `check.mjs:203`), against `baseDocuments` from `baseline.files()` (git tree).

Input: base holds `docs/a.md`; the clone is run with `git sparse-checkout set src` (cone mode: root files stay, `docs/` outside the cone). `docs/a.md` is still in the index (skip-worktree) but absent from the working tree, so `has`, `p.all`, `readPaths` and `present` are all false and nothing is added to history. Result: `current-doc-deleted docs/a.md: a current document of the base is no longer at this path, and no file of its name was added to docs/history; retire it …` — a finding where nothing was dropped and the path is unchanged, with a message that is untrue.

Fix: before calling a path deleted, ask the index: `git ls-files -v` marks skip-worktree entries with `S` (or compare `git ls-files --deleted` with `sparse-checkout list`). A base document the index still lists as skip-worktree should be a note (“not checked out here, so not compared”), not `current-doc-deleted`. A plain `rm` of a tracked file (index entry without `S`) must keep reporting deleted.

### 3. P3 — when the base profile is not usable, the aid classifies the base's documents with the current profile but does not say so

`src/check.mjs:995` adds the “current profile says which files were current documents” note only for `state === "first"`. For `state === "unusable"` (`baseline.profile` undefined) `baseDocuments(all, p.profile)` is used too (`check.mjs:998`), and the only note is `readBaseline`'s “there is no baseline profile” (`baseline.mjs:169`), which reads as “nothing was compared” although `checked` counts several documents and findings are produced from the current profile.

Input: base tree has `docaxioms.json` = `{ broken` and `docs/a.md`; current profile is valid; `docs/a.md` is deleted. Result: `current-doc-deleted docs/a.md` with notes `… at the base is not usable and no earlier version is …`, `checked: 5` — the owner is not told the current profile did the classifying, though `modes-impl.md:55` promises “说明里写明”.

Fix: push the same note when `baseline.profile` is undefined and the state is `unusable` (word it “the base's docaxioms.json is not usable, so the current profile says which of its files were current documents”), or narrow the note text in `modes-impl.md:55`.

### 4. P3 — the version aid says nothing when the base profile sets no `core.version`

`src/check.mjs:1043`: `if (was === undefined) return { findings: [], notes, checked: 0 }` — no note. This repo's own `docaxioms.json` is exactly this input (no `core.version` at the base), so the CLI line for the check is `ok  the core version of the base is kept and does not go down (A2, A6, M2)` although nothing was compared. Round 3 finding 11 fixed the same silence for `state === "first"`; the “base has a profile but no version” case was left.

Fix: one note, e.g. “the base sets no core.version, so nothing was compared”, as the `first` branch does at 1042.

### 5. P3 — the `current-doc-unread` message names reasons that do not cover two cases it reports, and is untrue for one of them

`src/check.mjs:1024`: “no longer read by the checks (ignored by docaxioms.json or git, under the core's folder, a link, a folder, or outside the repository)”.

- A base document that is now inside a submodule (a folder that a subsequent commit turned into a gitlink) is present on disk but not in `git ls-files`; it is reported `unread`, but none of the listed reasons applies (the log aid's message does name “in a folder that is a link or a submodule”, `check.mjs:965`).
- On a case-insensitive volume, a case-only rename (the documented known limit) reports `unread` and says “no longer read by the checks”, although the file *is* read as `docs/guide.md`; only the spelling of the path differs.

Fix: add “inside a submodule (not a file git has under this name)” and word the first clause as “not read at this path”, which stays true for the case-only rename.

### 6. P3 — the W5 note's claim about invalid settings is untrue for `ignore`

`research/design/modes-impl.md:52`: “`invalidSettings()` 把列表里坏的一项记成整个列表 … W5 读的设置都不是列表，暂不影响。” `ignore` is the `files` list and *is* read by the aid (`check.mjs:992`). Input: `ignore: ["docs", "docs/"]` — one bad item; `invalidSettings` records `["ignore"]` (`profile.mjs:119–123`), so the aid returns the “ignore is not valid … nothing was compared” note (`checked: 0`) for that run. That is conservative and safe (the profile check fails anyway), but “暂不影响” is false; a single bad item turns this comparison off.

Fix: say “a bad item in `ignore` marks the whole setting unknown, so the check only notes”, or keep the item index in `invalidSettings` and let `covers` decide.

### 7. P3 — the W5 note misattributes the `README.project.md` fix to the removed inferences

`research/design/modes-impl.md:59` lists “按指南退役的 `README.project.md` 被误报” among the errors of the text/inode inferences and says all were “规格之外的推断”. That round-3 P1 was a missing name alias, not an inference; it is fixed by the alias in `retired` (`check.mjs:1013–1016`), not by removing the inferences. As written the note implies the alias came free with the removal.

Fix: say the alias was added to `retired` for `README.md`, separately from the removal.

### 8. P3 — invariant A covers current *documents* only, while §3 names “每份现行文档或记录”; a base record can still fall between the checks

`modes-impl.md:48`/`54–55`, `baseDocuments` at `check.mjs:53–57`. `mode-agreed.md:50` says “每份现行文档或记录”. The implementation leaves records to the history gate (which diffs only the *current* `history.dir`, `check.mjs:924`), the log aid (which follows the current `log`) and W3. So a batch that changes `history.dir` (or `log`) and, in the same batch, deletes a base record under the old folder is reported by neither the invariant aid (excluded as history) nor the history gate (old path outside the current pathspec). Changing `history.dir` is forbidden later by floor 4 (W12), which is why I rate this P3, but the note should say records are out of invariant A's scope, or the history gate should diff the base profile's `history.dir` as well.

### 9. P3 — a test name left over from the removed inference

`test/invariant.test.mjs:251`: “an empty document names no rename, and a document still there is never taken as renamed”. There is no rename inference any more; the test now only pins path-only behaviour (empty text, and a copy beside an ignored original). Nothing is wrong with the assertions, but the name describes a design that no longer exists — the “code left dead by the removal” the brief asks about.

Fix: rename it, e.g. “empty or copied text names no rename: only the path and a history file decide”.

## Not findings (traced, judged intended or out of scope)

- Ordering `present` before `retired` (`check.mjs:1023–1026`): a document whose old path still holds an unread file and that was *also* retired is reported `unread`; this is exactly what the brief and the link/folder test say.
- A path that now holds a *different* document (a swap) is silent: judged by path, that is the design (“its path holds a regular file that the checks read”).
- Duplicate reporting of a dropped log/decisions/card file by the invariant aid and the log aid / W3 gate: noise, not a wrong result.
- The `all`-lists-a-folder issue (`check.mjs:202–207`) and the history-gate/`codeToDocs` choosing their own base commit (`check.mjs:919`, `130–140`) are the two issues the W5 note puts out of scope; I did not treat them as findings (the sparse-checkout finding is a distinct working-tree/index mismatch).
- History files ending `/README.md` are exempt from *content* checking by design (`check.mjs:926`); only the deletion half is finding 1.

## Coverage gaps

No test for: the moved history `README.md` (finding 1); a sparse checkout / skip-worktree file (finding 2); an `unusable` base profile asserting what the note says about the current profile (finding 3); a base profile with no `core.version` (finding 4); a document inside a submodule (finding 5); a bad item in `ignore` (finding 6); a case-only rename on a case-insensitive volume with its message; the ordering “present and retired at once”; and still no test feeding one tree through both `baseDocuments` and `currentDocs` (round-1 request). `semverOrder` is never tested on `1.10.0` vs `1.9.0` (the string-compare trap); the code is safe (`BigInt`) but nothing pins it.

P1 or worse: 0
