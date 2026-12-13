# Review brief: W18, git hooks (docaxioms, branch w18-hooks, round 2)

You are a read-only reviewer. Do not edit files, build, run tests or create temporary folders; read the files and compute in your head (read-only git commands such as `git diff`, `git show` and `git log` are fine). Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w18-hooks. The change is `git diff main` (commit e12f3ea, the W18 commit f7241e5 and the round-1 fix 1bab8ef): src/hooks.mjs (new), bin/docaxioms.mjs (the `hooks` command), test/hooks.test.mjs (new), src/onboarding.md (step 8), README.md (the local-hook bullet), docs/decisions.md (AD-26, AD-27), research/迭代方案.md, research/design/modes-impl.md (the W18 paragraph and its implementation note). The working tree is the commit and will not change while you read.

Spec: the W18 paragraph of research/design/modes-impl.md and what it points to: research/design/mode-agreed.md §0 (hooks) and §4 (hooks); research/design/principle-agreed.md §6 item 5 and research/design/balanced-agreed.md item 5 (balanced); AD-20, AD-26, AD-27 in docs/decisions.md. GUIDE's rule that under balanced or delegated, until the owner's row records the mode, the agent installs no hooks (core/GUIDE.md, "Which document owns what").

## Round 1 and what changed
Round-1 reports: research/design/codex-w18-1.md and research/design/pi-w18-1.md. The fix (1bab8ef, `git show 1bab8ef`) rebuilt the inspection around one rule: every hook that setting `core.hooksPath` would turn on or off must be one this command wrote, else nothing changes. So: `core.hooksPath` is read raw (`--null`, status kept; empty counts as set) and only exactly `.githooks` points here; git's own hooks folder and the `.githooks` of every work tree (`git worktree list`) are read, counting only files named as git hooks (githooks(5)); a file is ours only as a regular, non-link, executable file with our exact bytes; git paths drop only their line ending. Files git ignores refuse. Each new file is registered for undo once opened and chmodded explicitly. The README shows what a hook runs (the example after a no) and lists `hooks`; the guide says where hooks live, the per-mode place for the not-installed line, and that a missing install stops commits. The tests no longer read the user's or system git configuration. The implementation note in modes-impl.md W18 states the known limits.

## Design scale (owner's, for this package)
- Not handled, on purpose: another process changing `.githooks` or the git config between the inspection and the write; a hook checked out with CRLF or written by an older docaxioms reads as the project's own (safe: nothing changes); per-work-tree config (`extensions.worktreeConfig`); a `core.hooksPath` spelled differently but leading to the same folder reads as the project's own (safe). A finding on these is P1 only if it makes the command overwrite, delete, or turn on or off a hook or setting the project had, or report an install that did not happen.
- A sentence in the guide or README stricter than the code is not P1; only one a reader could follow into a failure, or one promising what does not hold.

## Decided (not findings)
- Owner, 2026-12-12 (AD-27): the tool installs, by a command (`docaxioms hooks`) the agent runs; the earlier "no install command" is dropped. The agent decides when to run it: under direct only after the owner's yes (the tool cannot know that), under balanced or delegated once the mode is recorded (the tool enforces this).
- The hooks are `.githooks/pre-commit` and `.githooks/pre-push`, tracked by git, with `core.hooksPath` set locally (mode-agreed §4). `core.hooksPath` is not in the repository, so each clone runs the command again. A hook is a local reminder, not a gate; CI's `check --require-base` is the gate.
- Broader than the spec on purpose: any active hook in git's own hooks folder (not only same-name ones) and any other file in `.githooks` count as the project's own, because setting `core.hooksPath` would turn the former off and the latter on. "Never over what the project has" is the owner's rule.
- A file in `.githooks` counts as ours only when it is byte-identical to what this version writes; a project that moves its folder, or an older docaxioms's hook, reads as the project's own. Known limit, not a finding unless it leads somewhere wrong.
- `core/` does not change (GUIDE already says no hooks before the mode is recorded). The six-line acceptance sheet itself is W19; here the guide only says to write the line there.
- README is held to 8000 characters. The agent-hook example of the plan's "hook examples" item is outside W18.

## What to look for
- Every case where the command could overwrite, delete, turn off or turn on a hook or config the project had, or leave a half-done install (a later step failing after files are written). Every git layout: subfolder project, linked work tree, a repository whose `.git` is a file, `core.hooksPath` set globally or to a relative or `~` path, `.githooks` as a file or symlink, a symlinked project folder, Windows.
- The mode gate: can it install under balanced or delegated before the owner's row, or refuse when it should not? Does it use the same predicate as floor 1 (src/authority.mjs `modeAuthorized`)?
- The hook script: does it run the check in the right folder from where git runs hooks, quoted for odd paths? What does it do when docaxioms is not installed in the project?
- Exit codes and messages: is "not installed: own hooks" with exit 0 right, and are errors exit 1? Can the agent copy the line the guide tells it to write?
- The onboarding guide step 8 and README against AD-26 and AD-27: ask once under direct with yes as default, install only after yes, examples after no, where the not-installed line goes in each mode.
- The tests: does each hold what its name says, and would it fail on main?
- The records (AD-27, the plan, the implementation note) against the code.

First check each round-1 finding: fixed, still open, or answered by the design scale. Then sweep the whole change again. List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, a hook or config of the project overwritten or switched, or a wrong statement of a rule.
- P2: unclear or incomplete in a way a reader could act wrongly on.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
