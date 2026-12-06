# Review: W4 governance report and same-batch intersection (round 4, branch `w4-governance-report`)

## What I read and could not check

- Whole current files: `src/governance.mjs`, `src/relaxations.mjs`, `src/baseline.mjs`, `src/profile.mjs` (`SCHEMA`, `invalidSettings`, `usableProfile`), `src/onboard.mjs` (419–470), `bin/docaxioms.mjs` (170–215), `src/onboarding.md` (97–116), `test/governance.test.mjs` (whole), `templates/docaxioms.json`, plus the check code the report leans on (`makeMatcher`, `ignoredPath`, `logFiles`, `descriptionDocs`, the `pathPrefixes` and `entries` checks).
- Both supplied patches (`w4-diff.patch`, `w4-diff-r3fix.patch`); the r3 patch matches the committed code I read.
- Spec: `w4-review1.md`, `mode-agreed.md` §3/§5 (and §8 notes), `principle-agreed.md` item 11, `迭代方案.md` §2 "其他小项", `modes-impl.md` W4 + its implementation note.
- Earlier findings: `codex-w4-{1,2,3}.md`, `pi-w4-{1,2,3}.md`, and the already-present `codex-w4-4.md`, which I checked rather than trusted.
- I ran nothing: no build, no tests, no git, no temp folders. Branch identity, actual CLI output, and "the new tests fail on `80581ce`" are not verified. Path conventions of `git diff --relative` and `ls-tree` relative to a project in a subdirectory are argued from W2's code/docs and the new tests, not observed.

## Round-3 fixes: what holds

- **Invalid settings by key path, no restore, no write.** `onboard` passes `invalidSettings(given)` arrays (`onboard.mjs:422-425`, `:457`); `covers`/`unread` match component arrays, `known()` is gone, nothing is assigned anywhere. `p.profile` is the sanitized profile, so an invalid setting cannot look like a removal; lines under an invalid path are dropped from `compared` (`governance.mjs:136`) and `complete` is false with the setting named (`:101-102`). The dotted-key test now only exercises an unknown key; the real decisions object stays compared, and the `constructor.prototype` write is gone.
- **Per-member accounting.** `explained()` (`:57-67`) leaves a set's leaf change out only when every added/removed name appears as a `from`/`now` of a line of the same setting; `normal()` makes sets order- and one-name-spelling-insensitive; `x-` is compared whole; absent vs `null` differ in the change test. Additions and removals of `ignore`/`entries`/`gonePaths` in one batch now both show (test "every added and removed member").
- **Same-batch simplification.** `sets` from the reported settings minus `gonePaths`, `paths` = `touchedFiles()` ∩ `base.files()` minus `docaxioms.json` (`:146-148`, `:75-82`). Three independent diffs keep the staged-restoration and commit-then-revert cases; rename keeps the old path; project-relative in a subdirectory. This is the fact §3 asks to show (per the r3 note), and it no longer guesses per-setting reach.
- **Pi-only labels.** `reachable`, `log`, `decisions.file/id`, `research.dir/items`, `history.*`, `card.file` and a replacing budget rule set are now `looser:false` (`:17`, `:49`).
- **First onboarding / degraded.** The heading says "nothing looser than the template" for `first` (`bin:208`); `complete = !base.degraded` (`:96`) and `none` returns `complete:false`, so "nothing changed" is not printed with a degraded reason. The missing-base test passes on the old commit only because that path was already `none` (as the brief says).
- **No new failure path.** `governanceReport`'s try/catch is outside `onboard`'s failing steps; `governance` only adds output, exit code untouched.

## Findings

### 1. P2 — a change to only `core.dir` produces no same-batch line
`src/governance.mjs:146-148` (sets come only from `compared`), `:133-141` (core in its own section); guide `src/onboarding.md:113`.

Input: base profile `core: {dir:"docaxioms",…}`; current the same but `core.dir:"manual"`; the batch also edits/deletes a tracked base file under `manual/` (e.g. deletes a `docaxioms/` file and edits `manual/a.md`). Result: `lines` is empty, `core` holds the `core.dir` value change, `sets` is empty, `touchedFiles()` is never called, `sameBatch` is `null`: the owner sees the core line but no "base files this batch changed while … changed" line, although the r3 note says the list appears when a setting changed (only `gonePaths` is exempt) and the guide says "when a setting changed, the base's files this batch changed". Fix: add `core.dir` (at least) to `sets` when its core line shows a change, keeping the value in the core section; decide explicitly whether other `core.*` changes also feed `sets` (including them would make every `update` plus doc edit list the spec files — noisy, but that is what the note currently says). Add a regression where a core setting is the only change.

### 2. P2 — narrowing an exemption regex (or moving `landedSection` earlier) is printed as `looser`
`src/governance.mjs:17`, `:49`; the lines come from `src/relaxations.mjs` (`pathExempt`/`codeDocExempt`/`decisions.citeExempt`/`decisions.landedSection` are emitted whenever the new value differs, without direction).

Input: base `pathExempt:"^docs/"`, current `pathExempt:"^docs/archive/"`, nothing else. Result: `looser: {"set":"pathExempt","from":"^docs/","now":"^docs/archive/"}` although the check now examines more documents; same for `codeDocExempt`, `decisions.citeExempt`, and for moving `decisions.landedSection` to an earlier heading (more rows under status/landing checks). This contradicts the r3 note ("only mark looser where it can be judged") and the guide's definition of `looser`. It is the leftover of `pi-w4-3.md` §8: the fix covered scope/role/budget but not these four. Fix: add these four to `UNJUDGED` (or add a `judged` field), keeping `looser:true` only for a new exemption/cap raise/removal; test a narrowing regex and an earlier-heading move.

### 3. P2 — a dotted key name is still joined and re-split in `explained()`, which can hide a removal
`src/governance.mjs:60` (`set.startsWith(`${line.set}.`)`), `:119` (`shown(path)`, `:100`), `:112-120`.

Input: valid top-level project keys `"x-policy": 1` and `"x-policy.strict": true` in the base; current profile removes both. Result: the removal line for `x-policy` is pushed; when `x-policy.strict` is processed, the first branch of `explained()` treats the literal dot as a parent/child separator (`"x-policy.strict".startsWith("x-policy.")` and `is === undefined`) and suppresses it, so the owner sees only one of the two settings that disappeared. The same dotted join leaves nested `x-` objects flattened, so `{"a.b":1}` and `{"a":{"b":1}}` can produce two lines with the same `set` string (detected, but indistinguishable). Fix: carry the component array on each line and compare components in `explained()` (never a joined string), rendering with dots only for display; test removal of two top-level `x-` keys where one name is a dotted prefix of the other.

### 4. P2 — an absent `x-` key and an explicit `null` print the same `from`/`now`
`src/governance.mjs:119` (`from: before ?? null`, `now: after ?? null`).

Input: base has no `"x-policy"`, current has `"x-policy": null` (and the reverse). The change is detected (`canonical(undefined) !== "null"`), but both directions print `{set:"x-policy", from:null, now:null}`. Project checks receive different objects in the two cases and the owner cannot tell which happened; this is the "有无与 `null` 分开" half of the r3 note, which the comparison satisfies but the line does not. Fix: keep presence in the emitted line (omit the absent side, or use a sentinel distinct from JSON `null`), and test both directions.

### 5. P3 — a changed `log` setting is printed twice, with two spellings
`src/governance.mjs:61-66`, `:116-119`; `src/relaxations.mjs:110,116`.

Input: base `log: "docs/log.md"`, current `log: "docs/b.md"`. `differences()` emits one line whose `from`/`now` are the normalized arrays; the leaf loop then emits a second line for the same setting with the raw spelling, because `explained()`'s set branch builds `named` from `line.from`/`line.now` (here arrays) and never finds the string members, so it cannot suppress it. Result: two `changed: {"set":"log",…}` lines for one setting (arrays vs raw strings). (A whole-list removal of all `budgets` rules similarly gets a per-rule `looser` line plus a whole-`budgets` `changed` line; that one is at least different information.) Fix: in the set branch, expand `line.from`/`line.now` with `list()` before comparing names, or skip the leaf when a line of the same setting already gives the full value; add a test asserting a single line for a `log` change.

### 6. P3 — the guide's definition of `changed` is too narrow, and of `looser` too strong
`src/onboarding.md:113`.

"`looser` marks a change known to let more through, `changed` one that cannot be judged that way." A known tightening (e.g. `card.maxLines` lowered from 45 to 40) is also printed `changed`, so "cannot be judged" is wrong; and a narrowing `pathExempt` is printed `looser` (finding 2), so "known to let more through" is wrong there. Fix: "`looser` marks a change that lets more through; `changed` any other change, including one that is stricter or whose direction cannot be told", and either fix finding 2 or say that a rewritten exemption is listed as a change, not judged.

### 7. P3 — `normal()` strips a leading `./` from every set, but the checks strip it only for `log`
`src/governance.mjs:31-34`; `src/check.mjs:294` (`logFiles` strips `./`), `:331` (`garden.exempt` via `makeMatcher`, no strip), `:576` (`pathPrefixes` used literally).

Input: `garden.exempt` changed from `"docs/b.md"` to `"./docs/b.md"` (both valid `globs`). The exemption is now ineffective, i.e. the change is a tightening, but the leaf comparison treats the two as equal and only `differences()`'s addition line survives: the report claims `looser: {"set":"garden.exempt","now":"./docs/b.md"}` and never shows the effective exemption that was removed. `pathPrefixes` has the same shape (`./docs/` matches no normalized path). Fix: apply the `./` strip only to `log` (or to exactly the sets whose check normalizes it). Low impact, but `normal()` currently does more than its comment says.

### 8. P3 — the invalid-setting note still renders a dotted key as if it were a path
`src/governance.mjs:100-101` (`shown`).

Input: profile with the unknown top-level key `"decisions.id": 1` and a real id change. The note reads `invalid setting (decisions.id, …)` while the decisions rows *were* compared, so a reader can mistake an unknown key for the real `decisions.id` field. Fix: mark keys that contain a dot (or show the component list) in the note, as the validator does, or list only the first component with a "…" for deeper paths.

### Test gaps
No test for: a core setting as the only changed setting (finding 1); a narrowing exemption or an earlier `landedSection` (finding 2); two `x-` keys where one name is a dotted prefix of the other (finding 3); `x-` absent vs `null` (finding 4); a `log` change producing exactly one line (finding 5); the CLI's same-batch line text (the only CLI test asserts "nothing changed" and a `looser:` line); the guide's sentence. The `x-` "shape change" and "whole compare" cases, per-member accounting, invalid-path filtering, first-onboarding wording and the missing-base `complete:false` are covered.

### On the other round-4 review
I confirm `codex-w4-4.md` items 1–4 technically (they are my findings 1–4), but I rate 1 and 2 P2 rather than P1: item 1 needs `core.dir` (or only core settings) to be the sole change, and item 2 changes only a label in a read-only, non-failing report. If the team reads the r3 note's "变了的设置" as including `core.*`, item 1 becomes P1; the fix is cheap either way.

P1 or worse: 0
