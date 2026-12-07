# Review brief: W8, `check --require-base` (docaxioms, branch w8-require-base, round 1)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w8-require-base on top of main 1bd61c1; the working tree is the commit and will not change while you read. `git diff 1bd61c1` is the change.

Read:
- The spec: research/design/mode-agreed.md section 4 (the `check --require-base` bullet) and section 3 (`history.base`, items 5); research/design/balanced-agreed.md section 4 (`history.base`: what fails under `--require-base`).
- The W8 paragraph and its implementation bullets in research/design/modes-impl.md, and the W5 bullets on what compares with the base (the second item left for W8).
- src/baseline.mjs, all of it: `findBase` (new; it takes over `resolveBase`), `readBaseline` (its new third parameter).
- src/check.mjs: `project()` (`baseRef`, the new `baseCommit`, `baseline`); `changedFiles`; the history file check ("a history file changes only …"); the codeToDocs aid ("code changed, but …"); `BASES` and `check()` (the new option).
- bin/docaxioms.mjs, the `check` command; README.md "Run the check"; src/onboarding.md (the `history.base` row).
- test/require-base.test.mjs (new); the changed tests in test/check.test.mjs and test/findings.test.mjs.
- For callers of the baseline: src/floors.mjs (`against`, `baseRefSound`), src/relaxations.mjs, src/governance.mjs.

## Decided (not findings)
- Without the flag nothing changes but one thing the plan asks for: the history file check and codeToDocs no longer fall back to HEAD when there is no base. They take their commit from `findBase`, the same rule as the baseline (W2: HEAD is never a base; in a shallow clone only what ancestry proves). So without a base they compare nothing and only note, where before they compared uncommitted changes with HEAD.
- `--require-base` is one gate row, present only when asked. It looks at whether each base was found, not at whether any check had something to compare, so it resolves the base even when no check would. One item per base ref (deduplicated), the history base first, then codeToDocs bases in the order written. The history base item also fails when the baseline profile cannot be told in a shallow clone (`readBaseline`'s `degraded` with a base commit). An invalid `history` or an invalid `codeToDocs` makes its bases unknown, and that is an item too.
- `--report` applies to this row as to any gate (exit 0 on findings, 1 on errors). Combining `--report` with `--require-base` is the caller's choice.
- The exit of the delegated mode's gate (W12) and the governance report (`onboard`) are not in this package.
- A base given as `HEAD` in `codeToDocs[].base` resolves to HEAD; floor 5's aid reads only `history.base`. Not changed here.
- Do not propose inferring more than the spec asks (for example a base for a check that does not compare with one, or a fallback that picks some other commit): W4 and W5 showed each such inference brings the next counterexample.

## What to look for
- A check that compares with a base and still chooses its commit some other way, or a base it compares with that the `--require-base` row does not name; a base named that no check compares with.
- `findBase` deciding differently from the old `readBaseline` start (same states, same messages, same shallow rule), or `readBaseline` with its new parameter deciding the profile search's edges differently (it now takes the edges below the base, not those below HEAD or the ref and then filtered).
- The row: dedup by ref, order, labels, the history base taken from `baseline()` while the others come from `baseCommit()`, a codeToDocs index that points at the wrong mapping, the note when all are found; an error (git failing, the profile not an object, the repository not readable) taken as a pass.
- A6: anything ordinary that makes a check throw; a note dropped; a message, the README, the onboarding guide or the W8 note saying something untrue.
- Tests that pass on the old code, or that would pass if the change were wrong.

List all findings in one pass.

## Severity and output
- P0: data loss or security.
- P1: wrong behaviour in ordinary use.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
