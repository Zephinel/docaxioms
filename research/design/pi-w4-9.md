# Review: W4 governance report + same-batch intersection (round 9, branch `w4-governance-report`)

## What I read, what I could not check

Whole current files: `src/governance.mjs`, `src/relaxations.mjs`, `src/baseline.mjs`, `src/git.mjs`, `src/profile.mjs` (SCHEMA/`validate`/`withoutNulls`/`usableProfile`/`invalidSettings`), `src/check.mjs` (`project`, `ignoredPath`, `logFiles`, budgets gate, `measures`, gone-path gate, code-doc), `src/onboard.mjs:378-470`, `bin/docaxioms.mjs:174-215`, `src/onboarding.md:96-125`, `templates/docaxioms.json`. Both patches (`w4-diff.patch`, `w4-diff-r8fix.patch`); spec `w4-review1.md`, `mode-agreed.md` §3/§5/§7, `principle-agreed.md` item 11, `modes-impl.md` W4 + note, `迭代方案.md` §2; earlier rounds `codex-w4-{1..8}`, `pi-w4-{1..8}`.

Ran nothing: no build, no tests, no git, no temp dirs. Not verified: that the branch is what the patches say, that each r8 test fails on `bd82cbe` (traced by hand instead), real CLI output, `npm run check`, and that `git ls-tree -r … -- .` prints project-relative paths in a nested project (argued from W2's merged `modeAt`/`readAt` plus the nested test). Nothing waited on.

## Round-8 fixes: each traced with a concrete input

1. **Both-ways rule after the lines are made, first onboarding included** (`:160-170`). The loop now sits after both line sources and gates only on `against`, so it sees first-onboarding lines. Traced: template entries `["AGENTS.md","README.md","docs/README.md"]` → `["docs/README.md","docs/guide.md"]` gives two removal lines plus one addition, all cleared to `looser:false` (`both()` on `normal()`-ised members). One-way cases keep the label. Right.
2. **Core same-batch against the selected baseline** (`:205-217`). `before = against?.core` is the same object the core section uses for a base profile and the template in a first onboarding; `pins()` compares pin *names*, `own()` whole `x-` values, `dir` by value, each gated by `unread`. Traced: base `{}` core + `core:{dir:"manual"}` + edited `manual/a.md` → `sets:["core.dir"]`; base with pins absent + pin added → `core.files`; hash-only change → no same-batch. Core section still `base.state === "profile"` only. Right.
3. **Budget pattern named by more than one rule** (`:161-168`). `rules(profile, files)` filters by exact pattern on both sides; `>1` on either side clears the label, plus the independent `both()` on the originating rule's exemptions. Both test orders produce `changed`. Right, and conservative (overlapping *different* patterns are covered too, because `reported()` already withholds the label whenever the current profile has more than one budget rule — `:74`).
4. **`gonePaths`** (`:217`). `sets` is empty only when every reported setting is `gonePaths`; beside others it is named (test pins `["gonePaths","ignore"]`). Right.
5. **Sorted sets** (`:216`). `[...new Set(...)].sort()`; `paths` inherit `ls-tree` order, which is byte order. Right.
6. **History-default test** (`test:65-72`). Traced with `history.base ?? "origin/main"` removed from `effective()`: `scope()` skips a `before === undefined`, the leaf line then has no `from`, so `deepEqual` to `{from:"origin/main",…}` fails. The test now discriminates. Right.

## Round-3 invariants and the simpler same-batch design: still right

Key paths stay arrays end to end (`leaves`/`explained`/`reported`/`shown`/`invalid`); `unread()` is a two-way component test used only to filter lines and clear `complete`; `p.profile` is `usableProfile`-sanitised, so a `budgets:[null]` or `log:7` in the raw file can no longer make `differences()`/`rules()` throw — invalid settings are dropped first and then named; `effective()` shallow-spreads, no helper writes into a profile object; `leaves()` cannot reach `constructor.prototype`. Intersection is the whole touched set: `base→HEAD`, `HEAD→index`, `index→worktree`, each `--name-only --no-renames --relative -z -- .`, intersected once with `base.files()` (regular/executable blobs of the base tree) minus `docaxioms.json` — so commit-then-staged-restore stays in, a rename keeps the old path, deleted base files appear, new files and files above a nested project do not. `sets` covers every changed setting (leaves cover all non-`core`/non-`codeExtensions` paths; `core` enters through `moved`; `codeExtensions` additions are excluded by design). `complete` is false for `none`, `unread`, `degraded`, unusable base, invalid settings, and each skipped comparison. No new failure path: the module has its own `try/catch`, `onboard` calls it outside `run`/`step` and only adds a key, the CLI guards `if (governance)`, and printing cannot throw (`JSON.stringify` of plain values).

## Findings

**1. P2 — a base profile that sets no `decisions` leaves the old decision rows uncompared, with no note, and `complete` stays true.**
`src/governance.mjs:193-199` with `src/baseline.mjs:143,160-162`.

Input: base (`origin/main`) `docaxioms.json` = `{entries, history}` — valid, no `decisions` key (the role is optional in `SCHEMA`); base tree has `docs/decisions.md` with row `D-1`; the branch adds `decisions:{file:"docs/decisions.md", id:"D-"}` and edits `D-1`'s status cell, changing nothing else.
Result: `was` falls back to the current `decisions` (`:193`), so the file/id equality check passes and no note is emitted; but `base.decisionRows()` reads the base tree with the *base* profile's settings (`baseline.mjs:143` → `undefined`), returns `[]`, so `changedRows([], …)` is empty. `decisions` is `[]`, `notes` empty, `complete` true, and the CLI prints `governance report, read only (against the base; from is its value): nothing changed` — the report's main subject (an old row changed) is absent while completeness is claimed. The first-onboarding and unusable-base branches do compare those rows (they read the base tree with the current settings), so the three states disagree.
Fix: treat "the base profile sets no decisions file" as a comparison not made — `unknown("the base profile sets no decisions file, so the old decision rows were not compared here")` — or read the base rows with the current `decisions` settings (which is what the `was` fallback already implies), via `base.read()` + `parseDecisionRows` in `governance.mjs`. Add the input above as a test.

**2. P3 — the guide's same-batch sentence omits the `gonePaths`-only case.**
`src/onboarding.md:113`.

Input: profile changes only `gonePaths` (`["src/old"]` → `["src/old","src/older"]`) and the batch edits a tracked base file. Code (`governance.mjs:217`) gives no same-batch line, per the note ("只变了 `gonePaths` 的不算"); the guide says "when a setting changed and this batch changed files of the base, those files", which promises one. Fix: "…and, when a setting other than a path listed as gone changed and this batch changed files of the base, those files".

**3. P3 — a spelling-only change inside a budget rule is a `changed` line and pulls a same-batch list.**
`src/governance.mjs:52` (`unchanged`) and `:152-156`.

Input: base `budgets:[{files:"docs/*.md",maxLines:100}]`, current `budgets:[{files:["docs/*.md"],maxLines:100}]` (or `exempt: []` added), nothing else, plus one edited tracked base file. Every check reads both the same (`makeMatcher`/`list()`), `looserBudgets()` emits nothing, but the leaf compare is `canonical()` of the whole array, so the report prints `changed: {"set":"budgets","from":[…],"now":[…]}` and `sets` contains `budgets`, producing a same-batch intersection for a batch that changed no rule. Fix: compare budget rules through `list()`/`unique()`-normalised fields (name sets sorted, `exempt`/`files` as sets, absent = empty), the way `SETS` are compared; or drop the leaf line when `looserBudgets` reports nothing for the same rules.

**4. P3 (tests)** — no test for the two-way rule on `budgets.exempt` in a *first onboarding* (only `entries` is pinned, though the loop now runs there); the CLI same-batch test uses a comma in a file's *content*, so `JSON.stringify` of `paths` is still untested against a filename with a comma/space; and no test for finding 1's base-without-`decisions` input.

## Considered, not raised

`core.dir`/`core.files` counting as same-batch settings in every first onboarding (template has no `core`, init writes one) — asked for in round 8, note states it; the same-batch list stays unnarrowed per setting (round 3). Removing `log`/`reachable` still prints `changed`, not `looser` (round 4 decision). `entries` additions stay `looser` (W2 `differences()` semantics). A command rule's `exempt` expansion shows only as a whole-array `changed` line (round-3 "凡变都列" fix; label conservatism is deliberate). `init.*` changes on a re-init become `changed` lines and can pull a same-batch list — rare, and init refuses most re-runs. A `core.x-` key with a dot renders as a nested JSON string in `sets` (P3, noted in round 8). Duplicate `note` lines when a check and the report both report a degraded base — cosmetic.

P1 or worse: 0
