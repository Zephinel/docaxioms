# Implement dependency graph step 7: `docaxioms start` (docaxioms)

You implement; another session reviews, commits and merges. Work only in the current folder, a throwaway clone with its packages installed. No network. Do not commit, push or change git settings of this clone. You may run tests.

## Spec
`research/design/graph-step7.md` is the contract (AD-32): sections 2 to 7. Read it whole first, then AGENTS.md, core/GUIDE.md, `src/impact.mjs`, `src/git.mjs`, `src/baseline.mjs`, `project` and the check "open research is linked from an open item" in `src/check.mjs`, `update` in `src/manage.mjs`, `bin/docaxioms.mjs`, `templates/AGENTS.md`, `src/onboarding.md` step 8, README.md, and the tests `test/impact.test.mjs`, `test/docaxioms.test.mjs`, `test/upkeep.test.mjs`, `test/self.test.mjs`. If the spec cannot be met as written, keep to it as far as it goes and say where in your report; do not change it or anything else under `research/` or `docs/`.

## Order of work
1. One function that reads uncommitted changes (NUL separated, every untracked file on its own, whatever `status.showUntrackedFiles` says, only the project's folder, no index refresh, paths from the project's root). `impact` uses it for `dirty`. A repository without a commit works too.
2. Which items of the plan are open: one place, used by the research check and by `start`. The check's findings stay as they are.
3. `src/start.mjs` and the command: section 3. The function returns the fields the section names; the CLI prints text or `--json`. It takes the result of `impact` as it is and recomputes nothing. A part that cannot be read says so with its reason and leaves the others. It writes nothing.
4. `update`: the note of sections 5 and 6, item 4.
5. The texts of section 6, word for word: core/GUIDE.md (two places), templates/AGENTS.md, src/onboarding.md, README (budget: 8000 characters; shorten other sentences without losing a fact), the usage text. The core names no other tool or language, and no second-level title changes.
6. Tests: every case of section 7 except the trial on Dex, which the reviewing session does. A test of new behaviour is seen to fail without the code it tests.

## Not in this step
Stored state, guessing which item changes belong to, finding other sessions, stashes, other work trees or branches, running `check`, expiry of marks, `--fix` or `--resume`, new profile keys, a check or an `onboard` finding about the entry, configuration for any agent product.

## How
- Smallest correct change, in the style of the code around it: plain sentences in comments, no new dependency, no unrelated refactoring. Do not add messages, options or special cases the spec does not ask for.
- Odd hand-made input (odd file names, strange Markdown) needs a sane result, not a feature.
- Keep the exports of `src/index.mjs` working; add `start`.
- AD-7: `test/self.test.mjs` says what blocks in this repository. Do not widen it.
- While working, run single test files with `node --no-warnings --test test/<file>`. Run `npm run check` once at the end; it takes several minutes. On macOS the test "floor 6: the scratch repository is removed after use" can fail in your sandbox because the system puts `xcrun_db` in the temporary folder; report it, do not change it.

## Report
Your final reply, in Chinese: what changed by file, decisions you made that the spec left open, how you saw the new tests fail without the code, the last `npm run check` result as printed, and what you did not do or could not verify.
