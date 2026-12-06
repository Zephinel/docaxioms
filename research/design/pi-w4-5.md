# Review: W4 governance report and same-batch intersection (round 5, branch `w4-governance-report`)

## What I read and could not check

- Whole current files: `src/governance.mjs`, the parts of `src/relaxations.mjs` the report leans on (`baseline`, `canonical`, `differences`, `looserCaps`, `looserBudgets`, `scope`, `role`), `src/baseline.mjs` (`resolveBase`, `readBaseline`, `files`, `decisionRows`, notes/degraded), `src/git.mjs`, `src/profile.mjs` (`SCHEMA`, `KINDS`, `invalidSettings`, `usableProfile`), `src/check.mjs` (`project`, `read`/`isFile`/`markdown`, `currentDocs`, `ignoredPath`, the `entries`/`reachable`/`budgets` checks), `src/decisions.mjs` (`parseDecisionRows`, `rewrittenRows`/`statusMoves` for comparison, `decisionRows`), `src/onboard.mjs` (378–470), `bin/docaxioms.mjs` (170–215), `src/onboarding.md` (97–116), `test/governance.test.mjs` (whole), `templates/docaxioms.json`.
- Both supplied patches (`w4-diff.patch`, `w4-diff-r4fix.patch`); the r4 patch matches the committed code I read line by line. Earlier findings: `codex-w4-{1,2,3,4}.md`, `pi-w4-{1,2,3,4}.md`; `codex-w4-5.md` is empty. Spec: `mode-agreed.md` §3/§5(64), `principle-agreed.md` item 11, `迭代方案.md` §2, `modes-impl.md` W4 + its note, `w4-review1.md`.
- I ran nothing (no build, tests, git, temp folders). Not verified: branch identity, that each r4 test fails on `0359ef3`, real CLI output, actual `git diff --relative`/`ls-tree` path prefixes in a nested project (argued from W2's merged code and the new test, not observed), performance of the extra `readBaseline` + three diffs per `onboard`.

## The round-3 and round-4 fixes: what holds

- **Key paths are lists end to end.** Each line carries `path` (`reported` :56-59, the `codeExtensions` line :116, the leaf line :127); `explained()` compares `canonical(line.path)` and uses `covers()` (:66-67), never a joined string; `compared` filters by `line.path` (:130); `shown()` renders a dotted key as a JSON list in both the set name (:40, :127) and the invalid note (:108). `x-policy` and `"x-policy.strict"` are two settings; removal of both shows two lines; a removal can no longer be swallowed by a sibling's prefix. The prototype write and the invalid-path round-trip are gone (arrays from `invalidSettings` only).
- **Absent reads apart from `null`.** Leaf lines omit the absent side (:127); `usableProfile` drops `null` for every non-`x-` key, so only `x-` values can be `null`, and for those the omission distinguishes the directions (test covers both).
- **Per-member accounting.** `explained()`'s set branch builds `named` from `normal()`-ised members of list-valued `from`/`now` (:68-73), so a `log` change is one line, an added and a removed member in one setting both appear, and order/one-name spellings do not. `normal()` strips `./` only for `log` (:44-50), matching `logFiles`; `garden.exempt` and `pathPrefixes` are no longer equated with a `./` spelling, so the `./docs/b.md` case now yields the removed exemption as a `changed` line.
- **`looser` vs `changed`.** `UNJUDGED` covers scope and role placement; `PATTERNS` plus `from !== null` makes a *replaced* `pathExempt`/`codeDocExempt`/`decisions.citeExempt` and any `decisions.landedSection` move `changed` (:17-19, :57), while a *new* exemption (base had none) stays `looser`. `budgets` whole-rule replacements stay `changed`; cap raises/removals stay `looser`.
- **`core.dir` and `sameBatch`.** `sets` = the reported settings minus `gonePaths`, plus `core.dir` when its core line shows a change (:155); the value itself stays in `core` (:135-145). A batch that changed only `core.dir` now names the touched base files (test).
- **Same-batch design.** Three independent diffs (`base→HEAD`, `HEAD→index`, `index→work tree`), `--no-renames --relative -z … -- .`, intersected with `base.files()` (regular/executable blobs of the base tree), `docaxioms.json` excluded (:76-84, :156). Rename keeps the old path, a staged change reverted in the work tree and a commit undone by a staged restoration both stay in, a project in a subdirectory yields project-relative names, added files and files outside the project are not named, `gonePaths` alone is exempt. Because the list is the whole touched set, no path a looser setting reaches can be *missing*; over-listing is the accepted cost.
- **Read only / no new failure.** `governanceReport` has its own `try/catch` (:170-177), is called outside `run`/`step` (`onboard.mjs:457-458`), writes nothing, and only adds output; `onboard`'s early return (project() throws) has no `governance` key and the CLI guards `if (governance)`. `complete` is false for `none`, `unread`, `degraded` (HEAD fallback / shallow cut), `unusable` base, and invalid settings, so "nothing changed" is not printed with a reason beside it. `governanceReport` uses the sanitised `p.profile`, so an invalid setting is never read as a removal; `made()` cannot reach `decisionRows(p)` on a missing file because `was` falls back to the current `decisions` and the `p.isFile` branch runs first.
- **Guide.** The sentence now defines `looser` and `changed` correctly (stricter or undecidable → `changed`), and says the report is read only and not for a `docaxioms-allow` block. The W4 note matches the code on `core.dir`, the four unjudged exemption/section changes, list key paths, the absent side, `log`/`./`, and the same-batch simplification.
- **CLI.** `said` order (settings, core, rows, same-batch) and the empty case are right; the `nothing` wording is chosen by baseline (`first` → "nothing looser than the template"); `sameBatch` text is right for `core.dir` too.

## Findings

### 1. P2 — an empty object in the base or the profile becomes a leaf whose path collides with the container, so the report claims the object was added/removed
`src/governance.mjs:27-30` (`leaves` keeps `{}` as one value), `:122-127` (change test and emit).

Input: base `docaxioms.json` has `"garden": {}` (valid: `exempt` is optional); the batch writes `"garden": { "exempt": ["docs/b.md"] }`. Result: `leaves(against)` yields `["garden"] = {}`, `leaves(current)` yields `["garden","exempt"] = [...]`. The leaf `["garden"]` is present only on one side, `explained(["garden"], …)` finds no line with that path (`differences()`'s line has path `["garden","exempt"]`), so the CLI prints

```
looser: {"set":"garden.exempt","now":"docs/b.md"}
changed: {"set":"garden","from":{},"looser":false}
```

The second line reads as "`garden` was removed from the profile", which is false — `garden` is still there, with a new exemption. The reverse direction (`{"garden":{"exempt":[…]}}` → `{"garden":{}}`) produces the mirror line `{"set":"garden","now":{}}` beside the real removal line. `evolutionary: {}` has the same shape. Neither template nor any common profile has an empty object, so this is rare, but it is a wrong line rather than noise, and the owner cannot tell it from a real role removal. Fix: do not treat an empty object as a leaf (skip `value && typeof value === "object" && !Array.isArray(value) && !Object.keys(value).length` in `leaves`, so `{}` on both sides stays quiet and one side only is compared at the container's children); or, for a path where one side is an empty object and the other is an object, compare the whole object at the container path. Test: base `"garden": {}` → current `"garden": {"exempt":[…]}`, assert one line.

### 2. P3 — absent vs empty set still prints a "changed" line where the checks read the same (residual of `pi-w4-3` #11)
`src/governance.mjs:122`.

Input: base `"ignore": []` (or `"entries": []`), current profile without the key — the checks read `[]` either way (`list(undefined)` = `[]`). The skip test requires equal presence *and* equal `normal()` value, so the leaf line is emitted: `changed: {"set":"ignore","from":[]}` (and `[]` present in the base gives the same for a deletion). Harmless over-report, but it is exactly the normalisation class the round-3 fix closed for `log`/order. Fix: for a non-`x-` path compare only `normal(path, …)` (which maps `undefined`/`[]`/single-name to the same set), keeping the presence test for `x-` values where `null` vs absent matters. Test: base `ignore: []`, current no `ignore` → no line.

### 3. P3 — the guide describes `from` and the same-batch line as always present, and "nothing changed" beside a silent stricter change
`src/onboarding.md:113`, `bin/docaxioms.mjs:204-209`.

Three small mismatches with what the report now does: (a) "with `from` for the value compared with" — after the round-4 change, a line whose setting is absent on the base side has no `from` (and a removal has no `now`), which is the intended encoding and is only described in `modes-impl.md`; (b) "and, when a setting changed, the base's files this batch changed" — that line appears only when the intersection is non-empty, so "when a setting changed" over-promises; (c) "`changed` any other change: stricter, …" reads as if every stricter change is listed, while an added `codeExtensions` entry is deliberately silent (per `mode-agreed` §5 line 64) and, with no other change, the heading says `: nothing changed`. Fix: one clause on the `from`/`now` omission, "when that intersection is not empty", and "an added code extension is not listed; only removals are". (Not a re-report: the round-4 wording fix is right, these are the leftovers it did not cover.)

## Test gaps

- No CLI assertion of the same-batch line text (`base files this batch changed while … changed: …`), the only CLI lines tested are "nothing changed" and one `looser:` line.
- No test for a *replaced* `codeDocExempt` or `decisions.citeExempt` (only `pathExempt`), although all three share the `PATTERNS` rule.
- No test for the `decisions` setting itself being invalid (the `unread(["decisions"])` note in `made()`) — the existing test uses an unknown key `decisionss`, which exercises only the `covers()` sibling case.
- No test for *removing* `decisions.landedSection` (only moving it), nor for a `budgets` whole-list removal beside per-rule lines.
- No test for the empty-object leaf (finding 1) or for absent-vs-empty set (finding 2); no test that an *added* `codeExtensions` is silent (it would pin the `mode-agreed` rule).

## Judgement on the two ordinary-use candidates I did not report

- `changedRows` compares `cells`, so a base row whose only edit is the Landing cell or a link target is printed as "decision row changed". Both edits are explicitly allowed by W3 and `迭代方案` §2 says "改动的旧决策行", so this is literal truth plus noise, not a defect (the guard is the gate; the report only names changes). Comparing `row.bare` would be quieter, but I would not change it this round.
- A batch touching many files prints one very long same-batch line. That is the deliberate round-3 simplification, and a *missing* path is the defect class; over-listing was accepted, so it is not a finding.

P1 or worse: 0
