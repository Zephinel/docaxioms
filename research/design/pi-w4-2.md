## What I read and checked

- Full W4 diff (`w4-diff.patch`) and the round-1 fix diff (`w4-diff-r1fix.patch`); then the files as committed: `src/governance.mjs`, `src/onboard.mjs` (380–470, 101–200 of the step wiring), `src/relaxations.mjs` (`differences`/`notCompared`/`canonical`), `src/baseline.mjs` (all four states, `files`, `decisionRows`, `degraded`), `src/git.mjs`, `src/check.mjs` (`measures`/`asNamed`, `ignoredPath`, `logFiles`, `descriptionDocs`, `reachableFrom`, the exempt gates, `codeExtensions`), `src/profile.mjs` (SCHEMA, `invalidSettings`, `usableProfile`), `bin/docaxioms.mjs` (28–36, 176–215), `test/governance.test.mjs` whole, and the existing `test/onboard.test.mjs` assertions that the changed code could disturb (steps list, CLI stdout, `Object.keys` uses).
- Spec: `modes-impl.md` W4 and its implementation note, `mode-agreed.md` §3 (baseline rules, …… baseline-profile keys, same-batch rule), §5 (governance item, acceptance line 5), `principle-agreed.md` item 11, `迭代方案.md` §2.
- **Could not run** anything: no `npm run check`, no `node --test`, no `git` output observed. Git path conventions (that `ls-tree -- .` and `diff --relative` both print project-relative paths, `--cached <base>` = base↔index) are argued from W2's merged code, the git docs and the new tests, not observed. Branch identity and runtime exit codes unverified.

## Round-1 fixes: verified correct

1. **Never fails onboard** — `governanceReport` wraps *everything* in try/catch (governance.mjs:142-149), returns `baseline:"unread"` + one note; onboard calls it at onboard.mjs:457, outside `run`/`step`, so nothing enters `stopped`/`failing`; `Object.keys` identical in `none`, `unread`, and `made` (EMPTY at :15). CLI guards `if (governance)` and the early-return path (project() throws) still has no key.
2. **Invalid setting** — `made` disables `against` and adds a note naming the settings (:96-98); decision rows guarded separately by `invalid.some(startsWith("decisions"))` (:122). Over-reach noted below (finding 1).
3. **Batch union** — `touchedFiles` (:84-89) unions `--cached <base>` with the index↔worktree diff, both `--name-only --no-renames --relative -z … -- .`, then intersects `base.files()`. Committed, staged, work-tree and deleted paths are covered; a rename yields the old path. The staged test is genuinely discriminating (base V, index W, work tree V would be missed by the old single `git diff <base>`).
4. **`reachable`/`log` defaults** — `effective()` (:96) fills `^docs/` and `[]` for the base profile only, so setting them is a line with the check's own default as `from`; absent-both stays quiet.
5. **Mapping per check** — `budget()` (:32-35) reuses `measures()`, so `**/AGENTS.md` reaches `docs/agents.md` through `asNamed` (both `budgets.files` and `budgets.exempt`); role keys go through `role()` (:42) so `history.banner/erratum/base` reach the history folder and `card.maxLines`/`cap` reach the card file; `decisions.id` is every file; a removed extension is a `looser:` line with `from: ".py"` and `endsWith` matching, gated on `base.state === "profile"` per §5.
6. **Decision rows** — a changed `decisions.file`/`id` or a missing file now gives one note (:122-128); rows compare with `canonical(row.cells)` (:73), so the parser's cells are compared as read (no re-trim), and `changedRows` pairs by name with duplicates in order.
7. **CLI** — heading names what it was compared with and only omits the value clause when there is no comparison; `nothing looser or changed` appears only when `against` exists and no "cannot be told" note is present (finding 3 for the remainder). `removedCodeExtensions` is gone; the guide (onboarding.md:113) states template/base/no-base.
8. **Tests** — nested project, committed change, staged-and-reverted, rename old path, six setting kinds, removed extension, invalid setting, unmakeable report, onboard-failures-unchanged: all present; I traced each fixture and assertion by hand and found no assertion that contradicts the code (`report()` base commit, `effective`, `measured` mapping, note texts, `canonical` cell output).

## Findings

### 1. P2 — one unrelated invalid setting switches off the whole report, including settings it never reads
`src/governance.mjs:96-98` (with `src/onboard.mjs:457`)

`onboard` passes *every* invalid path (`invalidSettings(given)`, unfiltered), and `made` uses the bare presence of any of them to drop `against`, hence `lines`, `sameBatch`, the removed-extension lines and the `core` listing.

Concrete: base profile valid; current `{...base, pathExempt: "^docs/a", "command": []}` (a typo for `commands`), or `init: {replaced: "bad"}`, or `budgets: [{…, maxLines: "100"}]`, or `research: {…, openUntil: 7}`. Result: no `looser: {"set":"pathExempt",…}` line, no `changed in this batch where pathExempt is looser: docs/a.md`, no `core` lines, and the note says *"so what this batch loosened cannot be told"* — which is untrue for every setting except the broken one. Round 1 kept the report running for exactly these (`unless: notCompared`), so this is a coverage regression introduced by the fix.

Fix (round 1's own wording: "governance's own set of input dependencies"): give each block its own set instead of one flag — lines: `invalid.filter((path) => !notCompared(path) || path[0] === "codeExtensions")`; core listing: additionally require `!invalid.some((path) => path[0] === "core")` (the sanitized profile drops invalid hashes, which would fake a pin removal); rows: already `decisions.*`. Test: valid base + `pathExempt` loosened + an invalid `commands` rule → the line and its same-batch path still appear.

### 2. P3 — a role the base profile omits and this batch adds is no line, so no same-batch path
`src/relaxations.mjs:106` (`scope` returns when `before === undefined`) via `role` at :111-118; surfaced through governance.

Concrete: base profile (hand-trimmed, or written before the role existed) has no `history`; the batch adds `history: {dir: "docs/history", banner: …, erratum: …}` and moves/edits a base document `docs/old.md` into it. Adding `history.dir` (or `research.dir`) removes those files from `currentDocs`, so the K3/K4 and invariant-A checks stop reading them — a relaxation — but `differences` emits nothing, so the report has no line and `sameBatch` no path. This is the same class as the round-1 P1 for `reachable`/`log`, fixed there via `effective()` only for those two keys.

Fix: in `differences`, report an added role (`template[key]` absent, `now[key]` present) as `difference(set, null, now[key])`; the template comparison is unaffected (the template sets every role), and `affected`'s `role()` already names the folder from `line.now`. Low probability — most base profiles carry all roles from `init`.

### 3. P3 — "nothing looser or changed" is printed while the decision rows were not compared
`bin/docaxioms.mjs:208`

The summary is withheld only when a note matches `/cannot be told/`. The other notes that mean "a comparison did not run" do not match: *"the decisions file or its id prefix changed, so the old decision rows were not compared here"* and *"there is no decisions file now, …"* (`governance.mjs:124-125`). Concrete: base profile with `decisions.id: "D-"`, current `"AD-"`, nothing else changed → heading ends `: nothing looser or changed`, next line says the rows were not compared.

Fix: have `governanceReport` return the fact (`compared: true|false`, or a `partial` list of the blocks that were skipped) and let the CLI decide the tail from that, instead of matching English note text. No test asserts this line at all (see finding 6).

### 4. P3 — the baseline's `degraded` reason is dropped in every state
`src/governance.mjs:92` (`notes = [...base.notes]` only)

Every other baseline consumer appends `baseline.degraded` as a note (`check.mjs:910`). For `state: "unusable"` from a shallow-clone cut, the report says *"the base has no usable docaxioms.json, so what this batch loosened in it cannot be told"* without the reason (`fetch --unshallow`). For `state: "none"` the spec's fixed sentence is correct, but the reason ("no commit", "no shared history", "shallow") is available and would cost one note.

Fix: `if (base.degraded) notes.push(base.degraded)` (both in `made` and before the `none` early return).

### 5. P3 — `decisions.id` names every touched base file, `docaxioms.json` included
`src/governance.mjs:54` (`() => true`), printed by `bin/docaxioms.mjs:206`

Over-listing is allowed by the brief, but the `docaxioms.json` entry is always there whenever the profile changed (it is how the line came to exist), and a wide batch prints its whole changed-file list on one line. Cheap improvement: keep `() => true` but drop `docaxioms.json` (and, when unchanged, the decisions file) from `paths` for this line only.

### 6. P3 — test gaps the new code leaves unasserted
`test/governance.test.mjs`

- No CLI test: the heading (`against the base` / `against the template` / neither), the summary tail, and the note prefix are unasserted — finding 3 would be caught by one.
- `onboard`'s own `invalid` mapping (`onboard.mjs:457`: `path.map(key => key || '""').join(".")` and `startsWith("decisions")`) is untested end-to-end: the invalid-setting test injects `invalid: ["codeExtensions"]` directly, so the string form and the rows-still-compared branch are never exercised from a real profile.
- Mapping table coverage is still thin: the six-case test exercises `history.banner`, `budgets`, `decisions.id`, `reachable`, `log`, `garden.exempt`; nothing covers `budgets.exempt`, `budgets.maxLines`/`maxChars` via `measures` with an agent-file name, `card.maxLines`, `codeDocExempt`, `decisions.citeExempt`, `decisions.landedSection`, `pathPrefixes`, `decisions.file`, `research.dir`/`items`, `history.dir`/`base`, or the unusable-base row comparison that round 1 called out.

## Not findings, checked and deliberately not raised

- `entries` removed names only the entry file although reachability shrinks transitively — the W4 note fixes this mapping ("`entries` 为那个文件"), and the transitive effect makes other documents *stricter*, not looser.
- A widened `budgets.files` pattern with a raised cap names only the base's pattern: the files newly measured were unmeasured at the base, so measuring them is a tightening, not a loosening.
- `history.base`, `decisions.file` and `pathPrefixes` reach further than the note's mapping in reality; the note fixes that mapping, so no defect.
- The `.git`/`node_modules` half of the ignored set, regex-vs-path spellings for the three exempt regexes, `logFiles`' "a name that exists is that file", and `codeExtensions` `endsWith` all match how the checks read them.
- Existing tests are not disturbed: the step-name set in `onboard.test.mjs:281-285` filters by an explicit list that never contained "the governance report", and no test compares full CLI stdout or the `onboard` key set.

P1 or worse: 0
