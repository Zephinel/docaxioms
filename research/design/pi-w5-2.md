# Review, round 2 — W5, invariant A and the core version (branch `w5-invariant-a`)

Read-only. No git, no builds, no test runs, no temp folders; everything below is traced from source and computed by hand.

## What I checked

- `src/check.mjs`: `ignoredBy` (60–64), `baseDocuments` (53–58), `semver`/`semverOrder` (69–97), `project()` in full (144–320), especially `all`/`linked`/`walk` (186–211), `present` (270–273), `invalidSettings`/`unknown` (274–275), `baseline()` (276–281); the W5 aid (974–1024); the version aid (1026–1045); adjacent baseline readers: decisions gate (803–860, `p.baseline()` at 807), history gate (908–944, `resolveBase` at 914), log aid (946–971), codeToDocs (1048–1088, `changedBase` at 1056).
- `src/baseline.mjs` whole (resolveBase, usable/usableAt, `readBaseline`, `notes`, `files()`), `src/profile.mjs` (`validate`, `withoutNulls`, `invalidSettings`, `usableProfile`), `src/eol.mjs` (`toLf`).
- `test/invariant.test.mjs` (all tests, run in the head), `test/findings.test.mjs` (counts and the fixture's missing `origin/main`), `test/baseline.test.mjs` (notes contract), `test/rewrite.test.mjs:252`, `test/self.test.mjs` (AD-7 gating), `docaxioms.json`, `research/design/mode-agreed.md` §3 (invariant A bullet, floor 7) and §7.2, `research/design/modes-impl.md:48–59`, both round-1 reports.

## What I could not check

- Nothing was executed: I cannot claim `npm run check` or any test passes; every runtime claim is traced.
- Without git I could not see the previous text of `project()`/`all`/`linked`; my statement that `all` formerly kept folders and gitlinks but not links rests on the round-1 review (finding 6), the new comment at 205, and the round-2 brief.
- No Windows and no case-insensitive volume: finding 4 assumes macOS/APFS path lookup, reasoned from `lstatSync`/`existsSync`, not observed.
- I did not measure cost. `all` adds one `lstat` per git-listed path; `movedTo` reads every added document's text once. Both look small.
- I did not re-verify every other check that reads `p.all` beyond `core-extra`, `codeToDocs`, onboarding and pins.

## Round-1 findings: verdicts

| Round-1 finding | Verdict |
|---|---|
| Gemini 1 (P1) `core.version: null` bypass | fixed: `invalidSettings` empty for `null`, `now === undefined` → `core-version-removed` (test at 238–241) |
| Gemini 2 (P1) invalid `history.base` falls back to `origin/main` | fixed for the four `p.baseline()` users (279–281, test at 236–247); not fixed for the history gate and `codeToDocs` (finding 3 below) |
| Gemini 3 (P2) invalid `history`/`ignore`/`core`/`init.replaced` taken as absent | fixed (`historyUnknown` 980, `settingsUnknown` 987–989) |
| Gemini 4 (P2) broken/outside link reported deleted | fixed (`present` 270, test at 192–203) |
| Gemini 5 (P2) non-Markdown retirement | fixed (`markdownHistory` requires `.md`, 996; test at 186) |
| Gemini 6 (P2) unstaged folder kept in `all` | fixed (`lstatSync(...).isFile()` 206; test at 195) |
| Gemini 7 (P3) unrelated notes / `core.dir` misnamed | mostly fixed: a drop at `["core"]` is named as `core`, which is truthful; but the *profile* note is now dropped too (finding 1) |
| Pi 1 (P2) plain rename reported deleted | fixed for identical text (owner decision, 1001–1009, test at 176–184); case-only rename with an edit still misreports (finding 4), and an agent file replaced by a link still fires (finding 5) |
| Pi 2 (P2) null | fixed |
| Pi 3, 4, 5 (P3) wrong setting named / “sets no history” / invalid `init.replaced` | fixed |
| Pi 6 (P3) copied ignore rule | fixed: one `ignoredBy` used by both sides (54, 185); still no test feeding one tree through both |
| Pi 7 (P3) path/reach/folder wording | fixed: `present` covers file, folder, link, outside; renamed path in the message |
| Pi 8 (P3) axioms for the version aid | fixed: `A2, A6, M2` (1027) |

`unknown()`/`covers` (86–87) is prefix-comparable both ways, so a drop at `["core"]` (invalid `core` or `core.dir`) and a drop at `["history"]` both match the queried path; a drop at `["core","files"]` or `["history","base"]` does not leak into the other query. `null` is absent in `validate`, so it is never “unknown”. `baseDocuments` and `currentDocs` now agree on the same tree: same three-part test, same `ignoredBy`; the only asymmetry is that the base side uses the base profile's `ignore`/`core.dir` when that profile is usable, which is the owner's decision.

## Findings

### 1. P2 — both W5 aids (and the log aid) drop `readBaseline`'s *profile* note together with the decisions note

`src/check.mjs:985`, `src/check.mjs:1032` (same pattern at `969`): `const notes = baseline.degraded ? [baseline.degraded] : []`.

`readBaseline` puts two kinds of text in `notes` (`src/baseline.mjs:137–145`): the *profile* note (“`docaxioms.json` at the base is not usable, so its last usable version, in `<sha>`, is the baseline profile” / “… no earlier version is, so there is no baseline profile”), and the decisions-file note. The code drops both. The round-2 brief says only the **decision-row** notes are dropped; `baseline.test.mjs:116` and `baseline.mjs:79–89` document that the profile note exists to explain which profile was used.

Input: base commit c2 has `docaxioms.json` = valid JSON with one unknown key `{"typo":1, "core":{"version":"2.0.0"}, …}`; c1 is usable with `core.version "1.0.0"`; current `core.version` is `"1.5.0"`. `baseline.state` is `"profile"`, `profileCommit` is c1, `was` is `"1.0.0"`, `1.5.0 > 1.0.0` → no finding, **no note**, while the base itself pinned 2.0.0. With no earlier usable profile the version aid returns `{findings: [], notes: [], checked: 0}` — a check that looked at nothing and says nothing (A6), and the invariant aid classifies the base's documents with the current or an older profile's `ignore`/`core.dir` without saying so.

Fix: keep the two kinds apart. Either have `readBaseline` return the profile note as its own key (e.g. `profileNote`) and add it to `notes` here, or filter by the decisions note's prefix (`the baseline profile … names … as the decisions file`). This does not break `test/invariant.test.mjs:253–258`, which only asserts the decisions note is absent.

### 2. P2 — one added document can “rename” several dropped documents

`src/check.mjs:1001–1008`: `added` is a fixed list and `movedTo` returns the *first* added file with the same text for every missing document; nothing marks a candidate as used.

Input: base has `docs/a.md` and `docs/b.md`, both exactly `"# Placeholder\n"` (two copied placeholders). The batch deletes both and adds one `docs/c.md` with the same text. Result: `findings: []`, and `notes` contains `"docs/a.md: renamed to docs/c.md, …"` **and** `"docs/b.md: renamed to docs/c.md, …"`. One added file absolves two drops, and the note names the same target twice.

Fix: `const claimed = new Set();` and in `movedTo` pick an added file that is not yet claimed, claiming it on a match; a document with no unclaimed candidate falls through to the `unread`/`deleted` tests. (The residual one-deletion/one-addition coincidence is the owner's rule, not this bug. Two identical base documents remaining in the base are unaffected, since `added` excludes paths the base had.)

### 3. P2 — two baseline readers still fall back to `origin/main` when `history.base` is invalid

`src/check.mjs:1056` (`getChanged`: `baseRef ?? p.profile.history?.base ?? "origin/main"`) and `src/check.mjs:914` (history gate: `resolveBase(p.root, history.base)`; `history.base` is `undefined` after the invalid key is dropped, so `resolveBase` uses `origin/main`).

Input: `history: {"dir":"docs/old","banner":"OLD","erratum":"## Erratum ","base":""}` (only `["history","base"]` is dropped; `history` survives). With `origin/main` present but far behind, the history gate diffs `docs/old` against `origin/main` and can report `history-changed`/`history-deleted` for files that are unchanged since the real base; `codeToDocs` with no per-mapping `base` diffs code against `origin/main` and reports `mapped-doc-unchanged` for the whole drift, with no “no baseline” note.

This is the round-1 cause surviving in two siblings of the fixed ones, and it contradicts `modes-impl.md:48` (“不退回 `origin/main`”).

Fix: route both through the same guard — `p.unknown(["history","base"])` → note + `checked: 0`, else `p.baseline().base` for the history diff and `p.baseline()`/`changedFiles` for `codeToDocs` (keeping `mapping.base` as an explicit override).

### 4. P2 — a letter-case-only rename *with* an edit is reported unread, with a false claim, on a case-insensitive volume

`src/check.mjs:997` (`kept` by exact path) and `src/check.mjs:1014` (`present`).

Input (macOS): base `docs/Guide.md`; batch `git mv docs/Guide.md docs/guide.md` and edits the text. `p.currentDocs` holds `docs/guide.md`, so `kept("docs/Guide.md")` is false; `movedTo` finds no identical text; `p.present("docs/Guide.md")` is `true` because the volume resolves the other spelling to the same file. Result: `current-doc-unread docs/Guide.md: … a current document of the base is there, but no longer read by the checks (… a link, a folder …)`. The file *is* read — as `docs/guide.md` — so nothing was dropped; only the spelling changed.

Fix: decide `kept` by identity, not by string. `onboard.mjs:34–42` already has `actual()`/`identity()` for exactly this; compare `identity(p, file)` with the current documents' identities (or compare `dev:ino`) and treat a match as kept. The renamed-and-edited case then stays silent, which is right: invariant A is about existence and readability, not content.

### 5. P2 — an agent file the batch turns into a link to another agent file is reported unread, though the check itself says such a link is loaded

`src/check.mjs:997` (`kept` uses `p.currentDocs` only) versus `src/check.mjs:208–209` (“a tool still loads an agent file that is one [a link]”), `227–244` (`agentFiles`/`measuredAgentFiles`).

Input: base `CLAUDE.md` = `"@AGENTS.md\n"` (a current document); the batch replaces it with a symlink to `AGENTS.md`. `all` excludes links, `linked` includes it, `agentFiles` includes `CLAUDE.md` (it is `statSync`-readable), but `kept` is false → `current-doc-unread CLAUDE.md`. The message adds “retire it into docs/old”, while the *deleted* branch exempts the root `CLAUDE.md` precisely because it holds no document.

Fix: count `p.agentFiles.includes(file)` as kept (the check already treats such a file as loaded and measured), and/or apply the root-`CLAUDE.md` exemption in the `unread` branch as well.

### 6. P3 — `all` keeping only regular files stops `core-extra` seeing a submodule, and makes a `codeToDocs` note untrue

`src/check.mjs:202–206`, used at `455` (`core-extra`) and `1067` (`matches`).

Input: `core/vendor` is a submodule (git lists it as one path, mode 160000; `lstat` says directory). Before, `has()` was true and it was not a link, so `all` held it and `core-extra` named it (“is in the core folder but is not one of the core files”). Now it is silently absent, so extra content in the core folder — a folder even the pinned core does not own — goes unreported. Second input: `codeToDocs: [{code:"vendor/**", docs:["docs/x.md"]}]` with `vendor` a submodule; when the pointer does not change, `p.all` has no such path, so the aid notes `codeToDocs code "vendor/**" matches no file`, although a change to the submodule *would* be noticed through `changed`.

Fix: in the core check, consider gitlinks explicitly (e.g. keep a `gitlinks` set from `listed` where `mode 160000`, or filter `all` only for paths that *replaced* a listed file with a directory); in `codeToDocs`, decide the “matches no file” note from both `p.all` and the base tree rather than from `p.all` alone.

### 7. P3 — “a same-named history file the base already had does not count” is implemented by exact path, not by name

`src/check.mjs:999`: `!there.has(one)`, where `there` is the base tree's files.

Input: base already has `docs/old/2020/a.md` (a history record for an older `a.md`), and current document `docs/a.md`. The batch deletes `docs/a.md` and adds `docs/old/2021/a.md` with unrelated content. Result: `retired("docs/a.md")` matches the new file (it is not at that exact path in the base) → no finding, even though the base already had a same-named history file. The round-2 brief's sentence reads name-based; `modes-impl.md:55` says “按路径判”, which is path-based.

Fix: decide one reading and pin it. If name-based, compare basenames against the base's history-file names (`baseDocuments`' complement, i.e. base `.md` files under the base profile's `history.dir`); if path-based, say “a file at that path” in `modes-impl.md:55` and add a test for this case (there is none).

### 8. P3 — the W5 note claims more than the code does

`research/design/modes-impl.md:48`: “基线由 `project()` 的 `baseline()` 读一次，供每个与基线比的检查共用 … 不退回 `origin/main`”. The history gate (914) and `codeToDocs` (1056) still read the base themselves, and `codeToDocs` still falls back (finding 3); `governance.mjs:235` also calls `readBaseline` independently. `modes-impl.md:57` (“说明只带基线的 `degraded`”) is true of the code but is the reason finding 1 exists.

Fix: either route those readers through `baseline()` (preferred, and it makes the note true), or narrow the sentence to the checks that do use it.

### 9. P3 — `invalidSettings` marks a whole list setting unknown where `usableProfile` drops only the item

`src/profile.mjs:119–123` (`drop.slice(0, Math.max(1, item))` → `["budgets"]` for a drop at `["budgets", 0]`) versus `src/profile.mjs:144–149` (drops only the item).

No W5 setting is a list (`history`, `core`, `init.replaced`, `ignore` are objects/paths), so nothing changes today; but `unknown()` is now built on this function, and any future list-valued setting would be reported “not valid” to a check even though `usableProfile` kept the good items, causing an unnecessary skip. Fix: keep the item index (`drop.slice(0, item + 1)`) and let `covers` decide, or document that a list is one setting.

## Coverage gaps (not findings)

`test/invariant.test.mjs` has no test for: two base documents with the same text (finding 2); a letter-case-only rename with an edit (finding 4); a base agent file replaced by a link (finding 5); a base profile that is unusable while an older usable one is used (finding 1), which `baseline.test.mjs` covers only at the `readBaseline` level; a same-named history file already in the base at a *different* path (finding 7); a gitlink or a folder at a base document's path in the git branch of `all` (finding 6); `origin/main` present while `history.base` is invalid for the history gate and `codeToDocs` (finding 3); and there is still no test feeding one tree through both `baseDocuments` and `currentDocs`, which round-1 Pi asked for when the rule was shared.

P1 or worse: 0
