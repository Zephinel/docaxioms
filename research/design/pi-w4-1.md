# Review: W4 governance report + same-batch intersection (branch `w4-governance-report`)

## What I read and checked

- The whole diff (`/private/tmp/.../w4-diff.patch`): `bin/docaxioms.mjs`, new `src/governance.mjs`, `src/onboard.mjs`, `src/relaxations.mjs` (export-only), `src/onboarding.md`, new `test/governance.test.mjs`.
- Context that the new module depends on: `src/baseline.mjs` (all four states, `files()`, `decisionRows()`), `src/git.mjs` (`git()`, `inGitRepo`), `src/check.mjs` (`makeMatcher`, `ignoredPath`, `measures`/`asNamed`, `logFiles`, `descriptionDocs`, `reachable`/`entries` gates, `pathExempt`/`codeDocExempt`/`citeExempt` gates, `budgets` gate), `src/onboard.mjs` (`run`/`step`/`skip`, `budgetFailures`, `failing` → `process.exit`), `src/relaxations.mjs` (`differences`, `notCompared`, `baseline`), `src/profile.mjs` (SCHEMA path kinds, `usableProfile`).
- Spec: `research/design/modes-impl.md` W2/W3/W4 (full note), `mode-agreed.md` §3 (baseline rules, same-batch rule), §5 (governance item), §7 item 2, `principle-agreed.md` item 11, `迭代方案.md` §2 "其他小项".
- I verified by hand that every line class `differences()` can emit is mapped in `affected()` and that `from` is derived correctly for each; `affected()` matches the mapping table in the W4 note exactly.
- I could **not** run anything: no `npm run check`, no test run, no `git`, no access to git man pages outside the repo. So git output conventions below are argued from the code and from W2's merged behaviour, not observed.

Summary of the positive side, so the findings read in proportion: the four baseline states are all handled and the notes match the spec; `from` is right for all scalar/role/cap/list cases I traced (including `template: null` vs "absent"); `gonePaths` is listed among relaxations and excluded from the intersection; `core.*` and removed `codeExtensions` are gated on a baseline profile; old decision rows are compared by raw cells with new rows excluded; the report is not merged into `pending`/`notes` and cannot be mistaken for a `docaxioms-allow` line; output order is deterministic; the added `onboarding.md` paragraph does not disturb the "first ```docaxioms-allow block in the guide" test (`test/onboard.test.mjs:751`).

---

## P2

### 1. A report that cannot be made becomes a FAIL and changes onboard's exit code
`src/onboard.mjs:456-457` (step wiring), `src/governance.mjs:98-100` (throwing calls).

The design scale is explicit: "The report is read only: it never fails and does not change onboard's exit code." But `run("the governance report", [[]], () => governanceReport(p), …)` goes through `step()`, whose `catch` pushes `failure("check-not-run", "the governance report: could not run: …")` into `stopped`, and `bin/docaxioms.mjs:170` exits `failing.length ? 1 : 0`.

Concrete input: a repository whose `git diff` fails (index lock held by a concurrent git process, read-only `.git`, I/O error), or any future failure inside `readBaseline`/`base.files()`/`decisionRows()`. Result: `FAIL the governance report: could not run: …` / `1 to fix before mechanical acceptance passes` / exit 1 — from a section that is documented as never failing.

Mitigating fact (checked): the same git calls already run elsewhere in `check` (`readBaseline` in the W3 guard, `git diff --relative` in `changedFiles`), so in practice an error here is almost always preceded by an error there and the exit code would already be 1. It is still the wrong shape for a read-only step, and any future git call added to `governance.mjs` widens it.

Fix: keep the step out of `failing` — wrap the body in `try { … } catch (error) { return { baseline: "unread", notes: [`the governance report could not be made: ${why(error)}`] }; }` (and print that note), or call `governanceReport` outside `run` and catch there.

### 2. The intersection's two halves use two different path conventions; nothing tests a project inside a larger repository
`src/governance.mjs:98-100`:
```js
const files = base.files();                       // git ls-tree -r -z <base> -- .
const changed = new Set(git(p.root, ["diff","--name-only","--no-renames","--relative","-z", base.base, "--", "."]).out …);
const touched = files.filter((file) => changed.has(file));
```
`--relative` makes the diff paths relative to the project root — certain. `base.files()` is project-relative only because `git ls-tree` prints paths relative to the *current directory* by default (W2's assumption, merged and reviewed, but no test asserts it: `test/baseline.test.mjs` and `test/governance.test.mjs` always make the project the repository root — `report()` does `git init` in `root` itself). `--relative` is also why the existing `changedFiles()` comment says "also when it is a folder inside a larger repository".

If those two conventions ever disagree (ls-tree printing from the repo root, a git version or option change, a `--full-tree`-style refactor in W2), `changed.has(file)` is false for every path and `sameBatch` is **silently empty** for every project inside a larger repository — the item-11 output vanishes with no note, while the `looser:` lines still print.

Fix: add the test the brief asks for — repo root containing `sub/` (project), `sub/vendor/v.md` changed and `ignore: ["build","vendor"]` added — and assert `sameBatch` is `[{set:"ignore", …, paths:["vendor/v.md"]}]`. Also assert a base file outside `sub/`, changed in the same batch, is *not* in `paths`.

### 3. Budget relaxations miss base files the check measures under their agent-file name
`src/governance.mjs:36-38` vs `src/check.mjs:34-37` (`measures`/`asNamed`, used at `check.mjs:829-831` and `onboard.mjs:344-345`).

`measured = candidates.filter((file) => measures(matchers, file))` matches `rule.files` and `rule.exempt` against **both** `file` and `asNamed(file)` ("`docs/agents.md` → `docs/AGENTS.md`"). `affected()` for `budgets`, `budgets.maxLines`, `budgets.maxChars` and `budgets.exempt` only runs `makeMatcher(...)` on the raw base path.

Concrete input: base file `docs/agents.md`; base budget `{files:"**/AGENTS.md", maxLines:100}`; the batch raises it to 300 **and** edits `docs/agents.md`. The check does measure that file (asNamed), so the relaxation lets a changed base file through, but `glob("**/AGENTS.md")("docs/agents.md")` is false and the path is missing from `sameBatch` — the exact defect class ("missing a path that a looser setting lets through, among changed base files") the brief names.

Narrow (needs an agent file spelled in other letters on a case-sensitive disk), and the W4 note's own wording ("`budgets` 的 `files` 按 glob") could be read as endorsing the current code — but the brief's criterion is "as the check reads that setting". Fix: reuse the check — test `[file, asNamed(file)].some(matcher)` (export `asNamed` from `check.mjs`, or take `measures` with `{files: matcher, exempt: () => false}`). Same for `budgets.exempt`.

---

## P3

### 4. Header says "from is the base's value" where there is no base
`bin/docaxioms.mjs:207`: for `baseline === "none"` the line prints `governance report, read only (from is the base's value):` with no values and a note underneath. Fix: omit the parenthetical when `governance.baseline === "none"` (or `"unusable"`, where there is likewise no base value and no lines).

### 5. The same-batch line repeats `set` inside its own JSON
`bin/docaxioms.mjs:206`: `changed in this batch where a looser setting applies: vendor/v.md ({"set":"ignore","now":"vendor"})` — `set` is already implied by the parenthetical's purpose; and for `lines`/`core`/`decisions` the JSON is the whole record, so the shapes differ. Cosmetic; either drop `set` from the parenthetical or print `from`/`now` for every line uniformly.

### 6. `governance` has a different shape in the "none" state
`src/governance.mjs:74`: `return { baseline: "none", notes: [NO_BASELINE] }` — no `lines`, `removedCodeExtensions`, `core`, `decisions`, `sameBatch`. The CLI happens to guard with defaults (`bin/docaxioms.mjs:200`), but `onboard()` is a public export (`src/index.mjs`) and every other state returns all keys; W2's `readBaseline` deliberately keeps one fixed shape. Fix: return the empty lists too.

### 7. The guide describes only the "with a base" case
`src/onboarding.md:113`: "what this batch changed **against the base** … with `from` for **the base's value**". In a first onboarding `from` is the template's value, and with no baseline there is nothing at all. The CLI states the template case, the guide does not. One clause suffices ("against the base, or the template in a first onboarding; nothing when there is no baseline").

### 8. An index-only change is not "this batch"
`src/governance.mjs:99` uses one worktree diff (`git diff <base>`), while the code comment and the W4 note say "the work tree and index both". A base file staged with new content and then restored to the base content in the worktree (`git add docs/a.md; git checkout -- docs/a.md` for one path) is in the batch by `git status` but absent from `git diff <base>`, so its path is not in the intersection. Same semantics as the existing `changedFiles()`; a second `--cached` diff would close it. Rare enough for P3.

### 9. One invalid setting silently removes the whole section
`src/onboard.mjs:457` uses `[[]]` as the read set, and `covers(path, [])` is `true`, so **any** invalid setting outside `notCompared` (e.g. `budgets: [{…, maxLines: "100"}]`) makes the report `not run` and the CLI prints nothing at all — not even "no baseline". The FAIL line does name the setting, so nothing is hidden, but the step could read about as much as `differences()` really reads instead of "everything".

### 10. Rows reported as changed when the table or its id prefix disappears
`src/governance.mjs:96`: `current.decisions && p.isFile(current.decisions.file) ? decisionRows(p) : []`. If the batch drops `decisions` from the profile, points it outside the repository, or puts a folder there, every base row is reported as `from: "<cells>", now: null` — i.e. "changed/removed" for each row, where what happened is one setting. Same for a change of `decisions.id` (all names stop matching). W3 already fails for those cases with a precise message; consider a note instead of N row lines.

---

## Test gaps (the suite passes over the risky parts)

- **No project inside a larger repository** (finding 2), no rename case (`--no-renames`: base `docs/a.md` renamed to `docs/b.md`, only the old path may appear), no committed-on-branch change (every test changes the worktree only after `git switch -qc work`), no `decisions.file` change, no `decisions.id` change.
- **Affected mapping largely untested**: only `ignore`, `pathExempt` and `entries` are exercised (`test/governance.test.mjs:88-100`). Nothing covers `budgets`/`budgets.maxLines`/`budgets.maxChars`, `budgets.exempt`, `garden.exempt`, `codeDocExempt`, `decisions.citeExempt`, `decisions.landedSection`, `reachable`, `pathPrefixes`, `log`, `card.maxLines`, or the role keys (`card.file`, `decisions.file`, `research.dir`/`items`, `history.dir`) — i.e. the exact table where a wrong mapping would do damage. Finding 3 would have been caught by a budget test.
- **No CLI test**: the heading, the "nothing changed" tail, the template/base distinction, and the "no baseline" header are unasserted (`grep` finds "governance report" only in the test file's own comment).
- **`test/governance.test.mjs:124-133` does not test what its title says.** It asserts `out.governance.baseline === "none"` on a non-git temp folder — the one state in which the report cannot fail — and never inspects `out.failing` or the exit code. The trailing `git("init", "-q")` in `finally` is dead (root is removed right after). For the title to hold, the fixture needs a git repo with a base plus a looser setting, asserting `failing` is empty and the CLI exits 0, and (per finding 1) a fixture where the report's git call fails, asserting the exit code is unchanged.
- **Baseline state "profile via an earlier usable version"** (base tip unusable, usable version found) is only tested for `readBaseline`; the governance note passthrough and the decision rows read from that older profile are not tested here.
- **`npm run check` self-check**: I traced the repo's own gates by hand (no new `.md` paths or inline-code paths in `src/onboarding.md`, `test/governance.test.mjs` names only folders that exist under `docs/`), and they should pass, but I could not run it.

---

P1 or worse: 0
