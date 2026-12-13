# Review brief: W18, git hooks (docaxioms, branch w18-hooks, round 3, narrow)

You are a read-only reviewer. Do not edit files, build, run tests or create temporary folders; read the files and compute in your head (read-only git commands such as `git diff`, `git show` and `git log` are fine). Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w18-hooks. This round reviews only the round-2 fix: `git show 943011d` (src/hooks.mjs, src/git.mjs, bin/docaxioms.mjs, test/hooks.test.mjs, src/onboarding.md, README.md, research/design/modes-impl.md W18 note). The working tree is the commit and will not change while you read. Earlier rounds: research/design/w18-review1.md and w18-review2.md (the spec, the decided points and what to look for are there and still hold), and the reports codex-w18-1.md, pi-w18-1.md, codex-w18-2.md, pi-w18-2.md.

## Owner's decision after round 2 (not a finding)
The guarantee is closed by git's documented hook lookup, read once from the repository on disk: every hook that setting `core.hooksPath=.githooks` would turn on or off must be one this command wrote. The rule set is in the W18 implementation note of research/design/modes-impl.md: each work tree's effective setting and the repository's own (`--local`) value; same-name hooks in git's hooks folder always, all hooks there when any work tree has no setting; `.githooks` at each work-tree top and in each git folder (common and per work tree); hook names from githooks(5), compared without case.

## Design scale (owner's)
- Out of scope, stated as limits: configuration from the environment or `-c`; another process changing files or configuration between inspection and write; per-work-tree configuration (`extensions.worktreeConfig`); a hook checked out with CRLF or written by an older docaxioms, or a `core.hooksPath` spelled differently but leading to `.githooks`, reads as the project's own (safe: nothing changes).
- A finding is P1 only if, from repository state on disk, the command overwrites, deletes, or turns on or off a hook or setting the project had, or reports an install that did not happen; or a sentence a reader could follow into a failure, or one promising what does not hold. A sentence stricter than the code is not P1.

## What to look for
1. Each round-2 finding (both reports): fixed, still open, or answered by the decision or the design scale.
2. Whether the rule set as implemented matches git's documented lookup, and any case inside the scale it still misses; whether anything new in 943011d is wrong (parsing `git worktree list --porcelain -z`, the dedupe of folders, the reasons, the write, `inGitRepo`).
3. The tests added in 943011d: does each hold what its name says?
4. README (7999 of 8000 characters) and the guide paragraph against AD-26 and AD-27.

List all findings in one pass, at all levels.

## Severity and output
- P0: data loss or security.
- P1: as in the design scale above.
- P2: unclear or incomplete in a way a reader could act wrongly on.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
