# Review: W4 governance report + same-batch intersection (round 7, branch `w4-governance-report`)

## What I read and could not check

- Whole current files: `src/governance.mjs`, `src/relaxations.mjs` (`differences`, `looserBudgets`, `looserCaps`, `scope`, `role`, `allowed`), `src/baseline.mjs`, `src/git.mjs`, `src/profile.mjs` (`SCHEMA`, `validate`, `invalidSettings`, `usableProfile`), the parts of `src/check.mjs` the report rests on (`project`, `inCore`/`currentDocs`, `ignoredPath`, `logFiles`, `descriptionDocs`, `reachableFrom`, `budgets`, `sections`, `commands`, `codeToDocs`, `evolutionary`, gone-path check), `src/decisions.mjs` (`parseDecisionRows`, `name`), `src/onboard.mjs` (388–470), `bin/docaxioms.mjs` (164–218), `src/onboarding.md` (110–116), `templates/docaxioms.json`, all of `test/governance.test.mjs`.
- Both supplied patches (`w4-diff.patch`, `w4-diff-r6fix.patch`); spec `w4-review1.md`, `mode-agreed.md` §3 (same-batch rule, 底线 2/3/4/8), §5 (governance item), §7 item 2, `principle-agreed.md` item 11, `modes-impl.md` W4 + its note, `迭代方案.md` §2. Earlier findings `codex-w4-1..6`, `pi-w4-1..6`.
- I ran nothing: no build, tests, git, no temp folders. Not verified: branch identity, that each r6 test fails on `67b7048`, real CLI output, `git diff --relative`/`ls-tree` path prefixes in a nested project (argued from W2's merged code and the new test), the repo's own `npm run check`, runtime cost of `readBaseline` + three diffs per `onboard`.

## The round-6 fixes (checked by hand, each against a concrete input)

- **`core.dir` as written on both sides** (`:182`). Right and complete for the cases that matter: base omits `dir` + current sets `"docaxioms"` and edits `docaxioms/GUIDE.md` now yields `sets:["core.dir"]` + that path (r6 codex #1); the mirror (`"docaxioms"` → omitted) also triggers; an `unread(["core","dir"])` still suppresses it; the template has no `core` key (`templates/docaxioms.json`), so a first onboarding with any `core.dir` counts, which matches `check.mjs:184` (`inCore` false when `dir` is absent). I traced `leaves()` for the r6 test `bare`/`PROFILE` pair and got exactly `{sets:["core.dir"], paths:["docaxioms/GUIDE.md"]}`.
- **Budget labels pattern by pattern, `rules > 1`** (`:72`). Right. Verified: cap raise with a second overlapping rule → `budgets.maxLines` not `looser` and the whole-list `changed` line present (r6 codex #2); one rule left → cap line `looser`; all rules gone (`now === null`, `rules === 0`) → `looser`; a *replacement* rule set (`now` = rules) → never `looser`; a cap remove/raise with `rules === 1` → still `looser`. No path in `looserBudgets` emits a cap line when `rules === 0`. Off-by-one clean.
- **Rows skipped only for invalid `decisions.file`/`decisions.id`** (`:174`). Right. `covers(["decisions"], ["decisions","file"])` is true (whole role dropped), `covers(["decisions","typo"], …)` is false both ways, so an unknown sibling keeps its own (filtered) line and leaves the rows compared — the r6 test path holds, and `decisions.citeExempt` invalid still lets rows through.
- **`x-` is one value at any depth** (`:27`). Right: the test case `garden:{}` → `garden:{"x-policy":{}}` produces exactly `{"set":"garden.x-policy","now":{},"looser":false}` (three lines in my trace: `commands:[]`→absent quiet by `:49`, `gonePaths` trailing `/` filtered by `respelt` at `:131`, then the one `x-` line).
- **Absent list = empty list; respelled set names** (`:49`, `:131`). Right for the lists the checks default to `[]` (`budgets`, `commands`, `sections`, `codeToDocs`, and `SETS`) — I checked every `?? []` read in `check.mjs`. `respelt` filters exactly the `log`/`gonePaths` lines `differences()` still emits, in both directions, and `normal()`/`logFiles()` use the same `^(?:\.\/)+` and `p.has(path.replace(/\/$/,""))` rules. It cannot fire for `entries`/`pathPrefixes`/`ignore`/`garden.exempt` (no strip ⇒ member sets unchanged), and a `log` whole-value line is an array so `respelt` leaves it. One residual from this rule is finding 2.
- **Guide** (`onboarding.md:113`): `null`, the absent side, and "core listed only against a base profile" are all there — but the "leaves out" clause is still false for comparison-derived lines (finding 3).

**Round-3 fixes and the simpler same-batch design: still right.** Key paths stay arrays end to end (`leaves`/`explained`/`reported`/`compared`/`shown`); `unread` is a component-array prefix test both ways and filters lines only; `invalid` reaches the report as arrays; nothing is written to any profile object (`effective` shallow-spreads, every helper builds new arrays). The tightened-time restore is gone. The intersection is `sets` (all reported sets except `gonePaths`, plus `core.dir`) × `base.files()` ∩ three independent diffs (`base→HEAD`, `HEAD→index`, `index→worktree`, `--no-renames --relative -z -- .`), `docaxioms.json` excluded, regular/executable base blobs only — a rename keeps the old path, a staged restoration and a commit undone by one stay in, new files and files outside a nested project are not named, and because the list is the *whole* touched set, no path a changed setting reaches can be missing once a set is in `sets`. Report errors are inside the module's own `try/catch`, `governance` is outside `run`/`step`, and the CLI guards the `onboard` early return — exit code unaffected.

## Findings

**1. P1 — a member replaced by a narrower/broader one is labelled `looser`, contradicting the coverage test 底线 4/6 use.**
`src/relaxations.mjs:53` (`budgets.exempt` member), `:86` (`added()` → `ignore`, `garden.exempt`), `:100` (`entries` removal), `:102` (`pathPrefixes` removal), `src/governance.mjs:141-142` (`codeExtensions` removal), label at `src/governance.mjs:73`.

Each line claims a direction from *literal membership* only, while the checks read *coverage*:

- base `ignore: ["vendor"]`, current `["vendor/generated"]`, one tracked `vendor/a.md` edited. `ignoredPath()` now ignores strictly fewer files (`vendor/a.md` becomes a current document and starts being checked). Report: `looser: {"set":"ignore","from":null,"now":"vendor/generated"}`.
- one budget rule `{files:"docs/*.md",maxLines:100,exempt:["docs/*.md"]}` → `exempt:["docs/a.md"]`. Base exempted every `docs/*.md`; now a 150-line `docs/b.md` fails. Report: `looser: {"set":"budgets.exempt","files":"docs/*.md","from":null,"now":"docs/a.md"}` — and `from:null` hides that the base had an exemption at all. Beside it the leaf line says `changed: {"set":"budgets","from":[…exempt:["docs/*.md"]],"now":[…exempt:["docs/a.md"]]}`, so the pair also contradicts itself.
- base `entries: ["docs/a.md"]`, current `["docs/b.md"]` where `docs/b.md` links `docs/a.md` (same reachable set). Report: `looser: {"set":"entries","from":"docs/a.md","now":null}`.
- base `pathPrefixes: ["docs/api/"]`, current `["docs/"]` (the named-document regex keeps every old match). Report: `looser: {"set":"pathPrefixes","from":"docs/api/","now":null}`.
- base `garden.exempt: ["**/CLAUDE.md"]`, current `["CLAUDE.md"]` (narrower). Report: `looser`.

Fix: in `differences()`/`reported()`, a member line is `looser` only when the current state is not covered by a base member this change dropped. Decidable per setting with the check's own relation: `ignore` — a dropped member is a path part or a path prefix of the added one; `pathPrefixes` — a current prefix is a prefix of the dropped one; `codeExtensions` — a current extension is a suffix of the dropped one; `entries` — no name-level relation exists, so a removal beside an addition is `changed`; glob lists (`budgets.exempt`, `garden.exempt`) — any replacement is `changed` (same reasoning as the round-5 `PATTERNS` rule). Also give `budgets.exempt` lines the base rule's `exempt` as `from`, so the owner sees the replacement. Regressions: the five inputs above; keep the pure-addition cases (`ignore` gains `build`, `gonePaths` gains a path) `looser` — none of the existing tests conflicts, including the `garden.exempt` `./docs/b.md` case, which only asserts the `changed` leaf line and the set names.

**2. P2 — an opaque `x-` list added as `[]` is read as no change, so a project check can be silently disabled.**
`src/governance.mjs:49-50`.

Input: a profile gains `"x-required": []`; the project's check reads `p.profile["x-required"] ?? ["docs/a.md"]` and a tracked `docs/a.md` is edited in the same batch. `unchanged()` treats `undefined` and `[]` as the same for *every* list, so no line is printed and `sameBatch` is `null` — the report says `nothing changed` while the project check now processes zero files. (The reverse, removing `[]`, is equally invisible.) This overshoots the round-6 rule, which was justified by "as the checks read them": for an `x-` value it is the *project's* code that reads it, and a `x-` value is compared whole with presence (the same reason `null` vs absent is kept, `:52`).

Fix: apply the empty-list equality only to the lists docaxioms' own checks default to `[]` (`SETS` plus `budgets`, `commands`, `sections`, `codeToDocs`); compare any other path — in particular `x-` values — by presence and value, as `null` already is. Regressions: add `x-required: []` and remove it, both with an edited base file.

**3. P3 — the guide still says a `changed` line leaves out an absent side, which the comparison-derived lines do not do.**
`src/onboarding.md:113`, with `src/governance.mjs:68` (`from = before ?? null`).

Input: an existing `decisions` role gains `decisions.landedSection: "## Landed"`. `differences()` emits `allowed(...)`, `reported()` resolves `before` to `undefined` and writes `from: null`, and the CLI prints `changed: {"set":"decisions.landedSection","from":null,"now":"## Landed"}` — a `changed` line *with* a `null` side where the base had nothing. The mirror exists for `now: null` (a budget pattern no rule names now, while another rule is left).

Fix: "…`null` where the compared value was not there; the report's own per-setting lines leave out a side where the setting is absent (`a changed line` in the current text is what is wrong — it describes only those lines)."

**4. P3 — the CLI loses filename boundaries in the same-batch line.**
`bin/docaxioms.mjs:205` (`sameBatch.paths.join(", ")`, `sets.join(", ")`).

Input: one changed base file named `docs/a, notes.md` prints identically to two files `docs/a` and `notes.md`; a newline in a filename splits the report line. The array is correct; only the rendering is ambiguous. Rare, but one `JSON.stringify(sameBatch.paths)` (and `sets`) removes it. No test asserts this line's text at all, so add one with a comma in a name.

**5. P3 (test) — the `history.base` default case is vacuous.**
`test/governance.test.mjs:65`.

The fixture runs `git init -b main` and commits; nothing creates `refs/remotes/origin/main`. The current profile asks for `origin/main`, `resolveBase` falls back to HEAD with `degraded`, `readBaseline` returns `state: "none"`, and `governanceReport` returns `lines: []` before any comparison — so `assert.deepEqual(base.lines, [])` passes even if the omitted-vs-explicit `history.base` default were broken. Fix: `git update-ref refs/remotes/origin/main HEAD` before `switch`, and assert `base.baseline === "profile"` before the lines.

**6. P3 — `core.x-*` is invisible.**
`src/governance.mjs:13` (`OWN` skips every `core` descendant), `:163-170` (the core section enumerates only `dir`/`source`/`version`/`commit`/`files`).

`validate()` accepts `x-` keys inside `core`, and `usableProfile` passes them to project checks, so `core["x-policy"]: true → false` produces no line and no `sets` entry. The W4 note enumerates the core fields deliberately, so this needs a design word, not just code; if accepted, compare valid `core.x-*` whole in the core section (whether it counts for `sameBatch` is the open question). No test.

## Test gaps beyond the two above

No test for a *replaced* `ignore`/`entries`/`pathPrefixes`/`budgets.exempt` member (finding 1) — only pure additions; none for `x-` values that are lists (finding 2); still none for a replaced `codeDocExempt`/`decisions.citeExempt`, the `decisions` role itself invalid (only the `decisionss` sibling), removing `decisions.landedSection` (only moving it), or any CLI assertion of the same-batch text (finding 4).

## Considered, not raised

A core-pin *name* added to `core.files` (e.g. `docs/setup.md`) removes that document from `descriptionDocs()`, and `sets` does not count `core.files` — but the core line already names the added pin, the W4 note counts only `core.dir`, and the operation is not ordinary; I would not widen the intersection for it. A whole-budget removal prints both the per-pattern `looser` line and a `changed` line with the full old array (redundant but truthful, and the tests pin the cap-raise pair). `changedRows` compares written cells, so a landing-cell-only edit prints as `decision row changed` (accepted in earlier rounds). A very long same-batch line for a mass rename is the deliberate "one whole touched set" cost.

P1 or worse: 1
