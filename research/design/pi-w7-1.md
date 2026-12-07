# Review: W7, the floors made visible (branch `w7-floors-visible`)

Read in full: `research/design/principle-agreed.md` §1–2 (item 10), `mode-agreed.md` §3 and §8, `balanced-agreed.md` §3–4, the W7 paragraph and its bullets in `modes-impl.md`, `src/floors.mjs` (all), the six new `CHECKS` entries and `project()`/`baseDocuments`/`ignoredBy`/`logFiles`/`reachableFrom`/`resolveTarget` in `src/check.mjs`, the four `relaxations.mjs` functions, `readBaseline`/`resolveBase`, `git()`/`LOCAL`, `AXIOMS`/`CORE_SOURCE`/`coreRecord`/`templateProfile`, `src/onboarding.md` §7, `test/floors.test.mjs`, plus `profile.mjs` (SCHEMA/KINDS), `manage.mjs` (`toRename`/`replaced` direction), `bin/docaxioms.mjs` (rendering/exit codes), `onboard.mjs` (aid filtering).

Could not check: I did not run git, node, or the tests (read-only brief). So every claim about git's own behaviour (`check-ignore` with a trailing slash, type detection on paths that do not exist in the work tree) is reasoned from the documented semantics, not observed. Those places are marked.

---

## P1

### 1. Floor 6: a `.gitignore` rule that names a *folder* does not hide the files put inside it, and the folder question itself is unreliable
`src/floors.mjs:214-229` (scratch work tree holds only `.gitignore` files; one `check-ignore --stdin -z` per level), `:288` (`held`), `:298-302` (skip callback), `:316-318` (`asked`, `ignoredThen`, `excluded`), `:329-331` (`md-unread`).

Two inputs, one root cause — the exclusion set never carries a folder-level rule down to the files inside a folder that was not skipped:

(a) **Certain, no git internals needed.** Base `.gitignore` contains `docs/`; the base tree holds `docs/a.md` (tracked). `held` contains `docs`, so the folder is *not* asked (`floors.mjs:299`), but it is walked into (needed, so its tracked files stay candidates). The batch adds `docs/c.md`, untracked. `p.all` (`git ls-files --cached --others --exclude-standard`) leaves it out, so it lands in `unreadMd`; it is not in the base tree so it goes into `asked`; `check-ignore docs/c.md` cannot match a directory-only pattern against a *file* path; `excluded` is false. Result: `md-unread` — "1 Markdown file is left out by ignore or git … stop leaving it out" — for a file the base's own `.gitignore` already left out and the project must not "stop leaving out". Same for any base rule naming the folder without a slash (`vendor`) when `vendor/` holds a base file. This contradicts `onboarding.md` §7 ("What the base's own `.gitignore` files ignored is not counted") and `modes-impl.md:87`.

(b) **Depends on git internals (unverified).** `baseGitignore` writes only `.gitignore` blobs into the scratch work tree (`:218-223`), so the folders it asks about (`:299-300`) do not exist. Git decides whether a path is a directory by `lstat` (then the index) before honouring a `dir/` pattern; for a path that exists nowhere it is `DT_UNKNOWN`, so `vendor/` in the scratch `.gitignore` is not a match. Then a folder no base file is in (`.venv/`, `vendor/`, `dist/`, `build/` — the ordinary way projects write `.gitignore`) is not skipped, and every `.md` inside is walked in and named by `md-unread`. If git instead treats a trailing-slash argument as a directory, this half collapses into (a).

Fix (covers both): ask git about **every** folder (drop `held` from the filter, keep the walk-in), record a folder matched at base as "ignored at base", and treat files inside it that the base tree does not contain as excluded while still walking in for tracked ones; and make the folder real before asking — `mkdirSync` the folder inside the scratch work tree (or write the base tree's directory skeleton) so git sees a directory. Then add the two fixtures: base `.gitignore` `vendor/` + new `vendor/x.md` → no finding; `docs/` + new `docs/c.md` → no finding.

---

## P2

### 2. The "the base's `.gitignore` left it out" half of floor 6 is never asserted to exclude anything
`test/floors.test.mjs:209-221`, `:222-232`, `:95-106`.

Every existing assertion of that half takes the negative path or is satisfied by another mechanism:
- `hidden` (:209) puts `.gitignore` in **this batch**, so the base tree has no rule at all;
- `before` (:217) has `docs/c.md` **in the base tree**, so it is dropped by `there.has` (`floors.mjs:316`) and never asked;
- `tracked` (:219) relies on `held`, and `vendor` (:228) on the base **profile** ignore.
So the scratch repo's positive answer — a base-tree rule that makes `ignoredThen` drop a path — is never exercised, which is exactly where finding 1 lives. Also untested: the project in a **subfolder** of the repository (the `show-prefix` arithmetic at `:227-229`, the design's known-fragile point in mode-agreed §8), a worktree, a submodule, a SHA-256 repository (all named in `modes-impl.md:84`), a base profile that exists but is **unusable** (the `!baseline.profile` branch at `:36` — the "not valid is unknown" test only covers `state: "none"` and an invalid *current* setting), and that the temp folder is removed.
Fix: one fixture per missing case; at minimum `{ files: { ".gitignore": "vendor/" } }` + `put("vendor/x.md")` → `[]`, and the same sequence with the project under `sub/`.

### 3. Floor 6's `check-ignore` failure is a thrown error, not "exclude nothing + note"
`src/floors.mjs:296-302`, call at `:228`.

Only the *setup* of the scratch repo is wrapped (`:289-295`). A failure from `check-ignore` inside the walk (a git that dies, a partial clone that cannot materialise the scratch index, a sandbox that refuses the spawn) leaves `protectedRead`'s `try`, `finally` only closes the scratch dir, and `runCheck` (`check.mjs:1320-1327`) turns it into `errors`, so plain `check --report` and `onboard` exit 1 — while mode-agreed §3 and `modes-impl.md:84` require "不排除任何路径 + note" (P only grows, only false red). Fix: wrap the `ignored()` call (and remember the failure) and fall back to the empty exclusion set with the note already used for the setup failure.

---

## P3

### 4. `init-docs-changed` fires when the base profile simply has no `init.docs`
`src/floors.mjs:125-127`.

`(was.init?.docs ?? null) !== (now.init?.docs ?? null)`: a base profile without `init` (the state `relaxations.mjs`'s `baseline()` explicitly handles with `inferred`, and `onboard` reports as `inferred`) compared with a current `init.docs: "docs"` gives `null → "docs"` and a finding, though `differences()`/`templateProfile` read both as `docs`. Input: base `{docs/decisions.md …}`, current adds `init: {docs: "docs"}` → "init.docs went from null to \"docs\"; it names the template the differences are counted from". Fix: compare the *effective* folder — `was.init?.docs ?? inferredDocs(was)` vs `now.init?.docs ?? inferredDocs(now)` (the same inference as `relaxations.baseline()`, applied to the base profile).

### 5. `budget-loosened` JSON for an exempt entry has no `base` and puts a member name in `now`
`src/floors.mjs:45-50` (with `relaxations.mjs`'s `allowed()` line shape).

`modes-impl.md:81` asks the message to write `base` and `now`. A `budgets` raised/removed line carries `{"set","files"?,"base","now"}`, but an exempt addition carries `{"set":"budgets.exempt","files":[…],"now":"pkg/AGENTS.md"}` — `now` is the exempt *member*, not the setting's value, and the base value is dropped (`"template" in line` is false for `allowed()`). A reader cannot tell "new exempt entry `pkg/AGENTS.md`" from "value became `pkg/AGENTS.md`". Fix: for `allowed()` lines write `{set, files, added: line.now}` (or `base: null`) — or map the exempt member into a named field.

### 6. Onboarding §7 attaches the `update` exception to the wrong items
`src/onboarding.md`, §7, second paragraph: "core settings, pinned copies or the axioms changed (except when `update` moves the version forward)".

`update` moving the version forward exempts only the **other** pinned copies (`floors.mjs:174`). `core.dir`/`core.source` are always named (`:162-166`), and `axioms-changed` is named "whatever the version" (`:172-173`), as `modes-impl.md:85` requires. Read literally the guide promises silence on an axioms change during an `update`. Fix: "… pinned copies changed at the same core version (when `update` moves the version forward, only the axioms are still named) …".

### 7. `protected-logged` message: number and grammar
`src/floors.mjs:326`.

`say("protected-logged", byLog, (_, they) => "of the base and made a log since, so " + they + " read as records, not as current documents")` yields "1 protected document is of the base and made a log since, so **it is** read as records, not as current documents (docs/b.md)". Fix: give the message its own plural/number ("1 protected document was a current document at the base and is a log now, so it is read as a record …").

### 8. Cost: a git spawn per document, and a full listing per floor
`src/floors.mjs:62` (`baseline.read(file)` per visited document), `:58` (`files.some` per link target), `:96`, `:191`, `:278` (`baseline.files()` three times), `:222` (`cat-file` per `.gitignore`); `src/baseline.mjs:78` (`readAt` → `inTree` → `modeAt`, one `ls-tree` before every `git show`).

The entries walk (`coverageKept`, only when `entries` changed) spends two git processes per document it reaches — `modeAt` re-proves that a file already known to be in `baseline.files()` is in the tree — and each link resolution scans the whole base file list to decide folder-vs-file. On a large repository that is hundreds of spawns per run plus quadratic string work. Fix: list the base tree once per run (cache `files()` and build a folder-prefix set from it), add a "read a path already listed" variant that skips the existence probe, and read the `.gitignore` blobs in one `cat-file --batch`.

---

## Limits (per the brief: no inference beyond the spec, so not findings)

- **Budget pattern rewritten, same coverage.** Base `files: ["**/AGENTS.md","**/CLAUDE.md"]`, current `["**/{AGENTS,CLAUDE}.md"]` with the same caps → `looserBudgets` looks the *pattern strings* up, finds none, and reports "removed" (`now: null`). A false positive, but the fix would be the "do two values cover the same files" inference the brief forbids.
- **`entries-narrowed` judges the base tree only**, so a reorganisation onto new index files is named even when the new entries cover everything.
- **A folder only this machine ignores is walked and named** (`md-unread`/`protected-git-ignored`) — decided, and the guide says to write it into `.gitignore` (see finding 1: for the paths git can *see* as directories, that advice currently does not work).
- **`core.version` deleted while pins change** → no floor 7 finding ("same version" is false); that belongs to W5/W12.

## Checked and sound

`against()`'s four states (invalid setting → note, no base → note, first onboarding → note except floor 6's template stand-in, unusable base profile → note), no throw for an invalid setting on any of the six; the six aids are `level: "aid"` in order after the difference aid, names match the tests and `onboard`'s aid filter; exit codes unchanged (aid findings only reach `--strict-aids`) and `onboard` never puts an aid in `failing`. `fromHead` vs balanced-agreed §4 (all prescribed forms flagged; `head`, `origin/HEAD`, `@topic`, `release@1`, `HEAD-fix` not). Floor 5's four conditions, including "default written or not" and "only in a repository with commits". Floor 4 measured wholly on the base tree, `reacher` mirroring `reachableFrom` (addresses, `#`/`?` split, folder → `README.md`, history not entered, base-side text via `git show`), the prefix rule including "covers nothing → named", the log rule including "a deleted log is the log aid's", `init.docs`. Floor 2 delegated to `looserCaps`/`looserBudgets` with the base profile as the template; the "one current rule at least as strict holds the pattern" shortcut is sound because budget rules measure independently (`check.mjs:937`). Floor 7: dir/source with the `CORE_SOURCE` exception taken from `manage.mjs`, axioms named whatever the version, other pins only at the same version, `core.commit` not compared. Floor 8: extensions removed, base code (extension match, outside the base `core.dir`, not base-`ignore`d) vs the current `ignore`, git not consulted. Floor 6's P membership on both sides (reachable-matched `.md`, logs, agent files in any case at any depth, entries, card, decisions file, `research.items`, `init.replaced` **new** names — `toRename` maps `to → aside(to)`, so `Object.values` is right), the "base file made a log" rule, and the scratch repo's isolation (own repository and index, alternates to `--git-path objects`, `--object-format` from the project, `core.excludesFile` to an empty temp file, `-C` on the scratch tree, `rmSync` in `finally`, `[0,1]` exit codes, one `check-ignore` per depth — the project's index, work trees and config are never written). The `check.mjs ↔ floors.mjs ↔ relaxations.mjs ↔ manage.mjs` cycle is safe for every entry I traced (`bin → check`, `index.mjs`, and `test/floors.test.mjs` importing `floors.mjs` first): every binding read while a module in the cycle loads is a function declaration, which is initialised at instantiation; the `const` exports (`agentName`, `found`, `AXIOMS`, `CORE_SOURCE`) are only read inside functions.

P1 or worse: 1
