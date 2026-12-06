# Review: W4 governance report + same-batch intersection (round 3, branch `w4-governance-report`)

## What I read and could not check

- As committed: `src/governance.mjs` (whole), `src/onboard.mjs` (imports, 419–465), `bin/docaxioms.mjs` (176–215), `src/onboarding.md` 110–116, `test/governance.test.mjs` (whole), plus the modules the report leans on: `src/relaxations.mjs` (`differences`, `canonical`, `baseline`), `src/baseline.mjs` (`resolveBase`, `readBaseline`, `files`, `decisionRows`, `degraded`), `src/git.mjs`, `src/check.mjs` (`measures`/`asNamed`, `ignoredPath`, `measuredAgentFiles`, the code-doc check at :552, the budget check at :822), `src/profile.mjs` (SCHEMA, `invalidSettings`, `usableProfile`), `templates/docaxioms.json`.
- Both patches (`w4-diff.patch`, `w4-diff-r2fix.patch`) against those files; the r2 patch matches the committed code I read.
- Spec: `mode-agreed.md` §3 (baseline rules, same-batch rule), §5 (governance item), `principle-agreed.md` item 11, `modes-impl.md` W4 + its note, `w4-review1.md`.
- I ran nothing: no build, no tests, no git commands. Git path conventions are argued from W2's merged code, the git docs and the new tests, not observed. I did not verify the branch identity or that the new tests fail on `3fe6920`.
- While reading the tree I found an unlisted round-3 note, `research/design/codex-w4-3.md`. I checked its claims myself (not taken on trust); where I disagree on severity I say so below.

## Round-2 fixes: what holds

- Three independent diffs (`base→HEAD`, `HEAD→index`, `index→work tree`), each `--name-only --no-renames --relative -z … -- .`, intersected with `base.files()`: the staged-restoration test is genuinely discriminating; rename yields the old path; the nested-project test asserts project-relative paths on both sides.
- `effective()` fills `reachable`/`log`/`history.base` on both profiles; the base-omits-`history.base` case is quiet. Defaults match the checks (`"^docs/"`, no log, `origin/main`).
- “Every changed setting is a line”: `leaves()` + `OWN()` do catch `commands`, `research.openUntil`, added roles, `sections`/`codeToDocs`, and a tightening is `looser:false` (“changed”). `core` is its own section; an added `codeExtensions` is silent.
- Invalid setting: counted as unchanged, named, `complete:false`; `bad()` is by path so `decisionss` leaves rows compared; core is still listed beside an invalid budget (see finding 2 for the real path shape).
- `complete` and the CLI tail: `none`/`unread` keep `complete:false`; “nothing changed” only when complete; `degraded` is a note. The report never escapes `onboard` (own try/catch, called outside `run`/`step`); CLI guards `if (governance)`.
- `sameBatch` narrowing for the named settings, `gonePaths` exempt, `docaxioms.json` dropped from the broad lines — all as described.

## Findings

### 1. P1 — invalid paths are flattened to dotted strings and re-split, which both misroutes comparisons and can rewrite process globals
`src/onboard.mjs:457`, `src/governance.mjs:100`, `src/governance.mjs:102-112` (`105` split, `108` `??=`, `109` write).

`onboard` turns the validator's component paths into `"a.b"`; `bad()` and `known()` split them again and walk with ordinary property lookup, which follows the prototype chain.

- Input: a profile with a top-level key `"decisions.id"` (the validator reports it as an unknown key; the real `decisions` object is kept). `bad("decisions")` is true, so the old rows are **not** compared and the note says the *decisions setting* is invalid, although the checks did compare rows. `known()` then writes the base's value onto `out.decisions.id`, so a legitimate `D-` → `AD-` change in the same batch is reported as unchanged. `"core.dir"` does the same to the whole core section.
- Input: a top-level key `"constructor.prototype"`. `known()` walks `out.constructor` → the `Object` constructor (inherited), then assigns `at["prototype"] = structuredClone(from.constructor.prototype)` — i.e. it **replaces the process's `Object.prototype` with `{}`** (`structuredClone` of it is `{}` because its own keys are non-enumerable, so this does not even throw). `"__defineGetter__.constructor.prototype"` reaches `Function.prototype` the same way. The `catch` in `governanceReport` never sees it; in a library/test process the corruption outlives the report.
- I could not reach a *pollution* through `??=` (every inherited object it can descend into either has no writable `prototype`, is non-writable, or clones a function and throws) — so I rate this P1, not P0. If the report is ever run in a long-lived host process, the global write alone makes it candidate P0.

Fix: stop round-tripping through strings. Pass the component arrays (`invalidSettings` already returns them; format only for the notes/CLI), compare `bad()` on the first component (`path[0] === "decisions"`), and in `known()` traverse with `Object.hasOwn` only, never assigning through a non-own property. Tests: a top-level `"decisions.id"` key beside a real id change; a `"constructor.prototype"` key (assert the report completes and `Object.prototype` still has `hasOwnProperty`).

### 2. P1 — one invalid budget rule restores the whole baseline `budgets` list, hiding a valid loosening in a sibling rule
`src/profile.mjs:121-126` (`invalidSettings` truncates at the first numeric index), `src/governance.mjs:102-112` via `src/onboard.mjs:457`.

`usableProfile()` drops only the bad list item (`["budgets", 0]`), but `invalidSettings()` reports it as `["budgets"]`, and `known()` therefore restores the **entire** baseline list before comparing.

- Input: base `budgets: [{files:"docs/*.md",maxLines:100},{files:"notes/*.md",maxLines:100}]`; current raises the first cap to 200, grows tracked `docs/a.md` to 150 lines, and gives the second rule `"maxLines": "100"`. The budget check keeps the 200 rule; the report restores both rules to 100, so there is no `looser: budgets.maxLines 100→200` line and no `docs/a.md` in `sameBatch`. The loosening and its path vanish.
- The new test injects `invalid: ["budgets.0.maxLines"]`, a shape `onboard` never produces for this input, so it passes while the real path is broken.

Fix: give governance the validator's *drop* paths (`usableProfile`'s `["budgets", 0]`), restore only that item, and test through `onboard` with a real profile.

### 3. P2 — once one looser line exists for a setting, `covered()` hides every other change to it
`src/governance.mjs:117-129`, especially `123` and `124-127`.

Leaf paths for list settings are the whole array (`"ignore"`, `"budgets"`), and `covered()` matches by prefix, so any looser line under that prefix suppresses the “changed” comparison for the entire setting.

- Input: base `ignore: ["vendor"]` → current `ignore: ["build"]`, tracked `vendor/a.md` edited. `differences()` emits only the addition of `build`; the removal of `vendor` (vendor/a.md is now checked) is never printed as “changed”.
- Input: base `budgets: [{files:"docs/*.md",maxLines:100,maxChars:8000}]` → current lowers `maxChars` to 4000 and raises `maxLines` to 200. Only `looser: budgets.maxLines` appears; the new cap is invisible.
- Same shape for `gonePaths`, `garden.exempt`, `budgets.exempt`, and a rewritten `codeDocExempt`/`pathExempt` (whole-value line shows old and new, so those are only misleading in direction — see finding 8).

Fix: account per member/rule. Either enumerate list members with index paths (`budgets.1.maxChars`) so `covered()` matches only the same member, or have `differences()`' consumer mark each looser line's member path and compare the remainder.

### 4. P2 — an `ignore` addition loosens a check outside the ignored path, and the narrowed mapping misses that path
`src/governance.mjs:55`, `src/check.mjs:552` (`folders` derived from `p.all`).

Ignoring a folder removes it from the folder set the “documents named in code exist” gate searches, so code files elsewhere stop being checked for references into that folder.

- Input: base has tracked `manual/index.md` and `src/help.js` (mode `.js`) that mentions `manual/missing.md`; the batch adds `manual` to `ignore` and edits `src/help.js`. Under the base settings the missing-document finding exists; after the change it is gone. `affected()` only names paths containing `manual`, so `sameBatch` is empty for the line.
- Fix: treat `ignore` (and folder exemptions generally) as broad, or include the changed code files when an added `ignore` entry names a folder that exists in the base tree.

### 5. P2 — a budget intersection misses the regular file an agent-file link is measured through
`src/governance.mjs:45-49` (`budget` → `measures` on paths), `src/check.mjs:201` and `:828-835`.

`measuredAgentFiles` keeps a symlinked `AGENTS.md`; the budget check reads it, so the bytes it measures come from the link target, but `measures()` only matches the *name*.

- Input: base has tracked `AGENTS.md` → `instructions/team.md`; the batch raises `**/AGENTS.md` from 100 to 200 lines and grows `instructions/team.md` to 150. `base.files()` contains only the target (the link is mode 120000), the target is touched, but `affected()` tests `instructions/team.md` against `**/AGENTS.md` and emits nothing.
- Fix: include the base tree's regular link targets of agent-file links in the budget mapping, or fall back to the broad touched-file list when the budget names agent files.

### 6. P2 — first onboarding can print “nothing changed” for a profile that is only *tighter* than the template
`src/governance.mjs:116-131` (changed lines are only computed for `base.state === "profile"`), `bin/docaxioms.mjs:208`.

In a first onboarding only `differences()` lines are shown; `complete` stays `true`.

- Input: base commit has no `docaxioms.json`; the profile is the template except `card.maxLines: 40` (45 in the template). `looserCaps` stays quiet, no lines, `complete:true` → `governance report, read only (against the template; …): nothing changed`.
- Fix: for `baseline === "first"` end with “nothing looser than the template” (or mark `complete:false` when tighter-than-template changes are suppressed).

### 7. P2 — a baseline that fell back to HEAD still counts as complete, so “nothing changed” can accompany the note that committed changes were not compared
`src/governance.mjs:93-95` (`complete` only set false by `unknown()`), `src/baseline.mjs:17` (`degraded` on the HEAD fallback).

`resolveBase` returns `base = HEAD` with a `degraded` reason when the ref is missing; `made()` copies the reason into `notes` but leaves `complete:true`, and `diff(base, HEAD)` is empty by construction.

- Input: repo with no `origin/main` (or a renamed remote), a commit on the branch raises a budget, `onboard` runs afterwards. The profile comparison is HEAD-profile vs work-tree-profile, so the committed loosening is invisible, yet the heading can read “: nothing changed” while the next line says “… so HEAD was used instead (committed changes were not compared)”.
- Fix: `if (base.degraded) complete = false` (at minimum when the fallback base is HEAD). Test: a fallback base with one committed change → no “nothing changed”.

### 8. P3 — `looser: true` is printed for `differences()`’ “cannot be told” changes, which include tightenings and renames
`bin/docaxioms.mjs:203`, `src/relaxations.mjs` (`scope`, `role`, `scope("reachable")`).

`scope()` reports any change, so narrowing `reachable` from `(^|/)docs/` to `^docs/a/`, renaming `card.file`, or moving `research.dir` prints as `looser:`. That contradicts the round-2 statement that “a tightening included” is `looser:false`, and mislabels the direction for the owner. Fix: print `changed` when `differences()` cannot tell the direction (e.g. add a `judged: "looser" | "unknown"` field), keeping `looser` for genuine additions/cap raises/removals.

### 9. P3 — `leaves()` flattens key paths, so a shape change can compare equal
`src/governance.mjs:17-19`, `:124-127`.

`"x-policy": {"a.b": 1}` and `"x-policy": {"a": {"b": 1}}` both become `x-policy.a.b = 1`; project checks receive different objects, the report prints nothing, and (with nothing else changed) the CLI says “nothing changed”. Fix: keep component arrays for comparison, or compare each `x-` value as a whole.

### 10. P3 — the guide’s sentence describes only one direction, and does not define the two labels
`src/onboarding.md:113`: “… the base’s files it changed where a changed setting may let more through.” A “changed” (tighter) line does not let more through, yet it prints the same file list; the guide also never says what `looser:` vs `changed:` or `complete` mean. Fix: “where a setting that changed, or that was loosened, may reach”, plus one clause on the two prefixes.

### 11. P3 — normalisation differences produce spurious “changed” lines
`src/governance.mjs:124-127`. `log: "docs/log.md"` → `["docs/log.md"]`, or reordering `log`/`ignore`, is identical to the checks but differs in `canonical()`, so a `changed` line appears (the `differences()` `logs()`/`unique()` comparison does not fire, so `covered()` does not suppress it). Harmless over-report; normalise the list-valued settings before the leaf comparison.

### 12. P3 — test gaps that let findings 2, 3, 6, 7 through
`test/governance.test.mjs`: the invalid-budget case injects `["budgets.0.maxLines"]` (never produced by `onboard`, see finding 2); there is no test for a simultaneous addition and removal in one setting, none for a first-onboarding tighter profile, none for a fallback/degraded baseline, none for `ignore`’s reach beyond the ignored folder or for a link target under a budget, and none for a dotted key through `onboard`. The `budgets.exempt`, `codeDocExempt`, `decisions.citeExempt`, `budgets.maxChars`, `card.maxLines` mappings also remain unasserted.

## On the unlisted `research/design/codex-w4-3.md`

I confirmed its items 2–5 and 7 by reading the code (they are my findings 3, 2, 4, 5, 6); item 6 is my finding 9. I do **not** adopt its P0 framing of item 1: I could not construct a write outside the clone through `at[key] ??= {}` (the shapes that descend into inherited objects either target non-writable properties or clone a function, which throws and is caught). The genuine global write is the two-segment `"constructor.prototype"` case above, through the last assignment, and I rate it P1.

P1 or worse: 2
