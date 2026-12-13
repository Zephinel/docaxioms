# Review brief: W18, git hooks (docaxioms, branch w18-hooks, round 1)

You are a read-only reviewer. Do not edit files, build, run tests or create temporary folders; read the files and compute in your head (read-only git commands such as `git diff`, `git show` and `git log` are fine). Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w18-hooks. The change is `git diff main` (commits e12f3ea and the W18 commit after it): src/hooks.mjs (new), bin/docaxioms.mjs (the `hooks` command), test/hooks.test.mjs (new), src/onboarding.md (step 8), README.md (the local-hook bullet), docs/decisions.md (AD-26, AD-27), research/迭代方案.md, research/design/modes-impl.md (the W18 paragraph and its implementation note). The working tree is the commit and will not change while you read.

Spec: the W18 paragraph of research/design/modes-impl.md and what it points to: research/design/mode-agreed.md §0 (hooks) and §4 (hooks); research/design/principle-agreed.md §6 item 5 and research/design/balanced-agreed.md item 5 (balanced); AD-20, AD-26, AD-27 in docs/decisions.md. GUIDE's rule that under balanced or delegated, until the owner's row records the mode, the agent installs no hooks (core/GUIDE.md, "Which document owns what").

## Decided (not findings)
- Owner, 2026-12-12 (AD-27): the tool installs, by a command (`docaxioms hooks`) the agent runs; the earlier "no install command" is dropped. The agent decides when to run it: under direct only after the owner's yes (the tool cannot know that), under balanced or delegated once the mode is recorded (the tool enforces this).
- The hooks are `.githooks/pre-commit` and `.githooks/pre-push`, tracked by git, with `core.hooksPath` set locally (mode-agreed §4). `core.hooksPath` is not in the repository, so each clone runs the command again. A hook is a local reminder, not a gate; CI's `check --require-base` is the gate.
- Broader than the spec on purpose: any active hook in git's own hooks folder (not only same-name ones) and any other file in `.githooks` count as the project's own, because setting `core.hooksPath` would turn the former off and the latter on. "Never over what the project has" is the owner's rule.
- A file in `.githooks` counts as ours only when it is byte-identical to what this version writes; a project that moves its folder, or an older docaxioms's hook, reads as the project's own. Known limit, not a finding unless it leads somewhere wrong.
- `core/` does not change (GUIDE already says no hooks before the mode is recorded). The six-line acceptance sheet itself is W19; here the guide only says to write the line there.
- README is held to 8000 characters.

## What to look for
- Every case where the command could overwrite, delete, turn off or turn on a hook or config the project had, or leave a half-done install (a later step failing after files are written). Every git layout: subfolder project, linked work tree, a repository whose `.git` is a file, `core.hooksPath` set globally or to a relative or `~` path, `.githooks` as a file or symlink, a symlinked project folder, Windows.
- The mode gate: can it install under balanced or delegated before the owner's row, or refuse when it should not? Does it use the same predicate as floor 1 (src/authority.mjs `modeAuthorized`)?
- The hook script: does it run the check in the right folder from where git runs hooks, quoted for odd paths? What does it do when docaxioms is not installed in the project?
- Exit codes and messages: is "not installed: own hooks" with exit 0 right, and are errors exit 1? Can the agent copy the line the guide tells it to write?
- The onboarding guide step 8 and README against AD-26 and AD-27: ask once under direct with yes as default, install only after yes, examples after no, where the not-installed line goes in each mode.
- The tests: does each hold what its name says, and would it fail on main?
- The records (AD-27, the plan, the implementation note) against the code.

List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, a hook or config of the project overwritten or switched, or a wrong statement of a rule.
- P2: unclear or incomplete in a way a reader could act wrongly on.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
