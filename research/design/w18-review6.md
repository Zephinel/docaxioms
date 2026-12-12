# Review brief: W18, git hooks, design D (docaxioms, branch w18-hooks, round 6, narrow)

You are a read-only reviewer. Do not edit files, build, run tests or create temporary folders; read the files and compute in your head (read-only git commands such as `git diff`, `git show` and `git log` are fine). Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w18-hooks. This round reviews only the round-5 fix: `git show 5c3cdaa`. Earlier rounds: briefs research/design/w18-review4.md and w18-review5.md, reports codex-w18-4.md, pi-w18-4.md, codex-w18-5.md, pi-w18-5.md. The working tree is the commit and will not change while you read. Your tools cannot write; do not try to build, test or create temporary folders; read the code and compute in memory.

Round-5 P1s (codex) and their fixes: (1) an include that resolves only once the hooks folder exists could set core.hooksPath: after writing, inside the rollback boundary, `core.hooksPath` is read again and any setting undoes the install; (2) `$(...)` dropped trailing line breaks of paths: the hook appends a mark (`echo x`) and strips it; (3) a `docaxioms.json` that is a link was followed: the hook skips it, and install refuses it; (4) "remove it by hand" fired for any file with the header: now only for a file that equals this version's script except the `dir=` line (names that folder; one project of a repository holds the hooks, the owner picks) or equals it but is not executable; anything edited says only "is there". P2/P3: guide and record wording on core.hooksPath, plan and criterion 9 point to AD-28's predicate, `0641` set with chmod, `ELOOP` fixture, verification error message.

New owner decision (round 5): an include that is not live now but becomes live later (a conditional include on another branch, or one that resolves through a link at another time) pointing at one of the two hook files is a known limit, recorded in research/design/modes-impl.md W18. Do not report that class again.

## Owner's decisions (not findings)
- AD-28, after codex, Pi and agy all recommended it (research/design/w18-design1.md and the three answers): `docaxioms hooks` writes `pre-commit` and `pre-push` into git's own hooks folder (the common git dir's `hooks`), untracked, and changes no git setting. It replaces the tracked `.githooks` + `core.hooksPath` of mode-agreed §4. AD-26 (direct: ask the owner once, yes by default) and AD-27 (a command installs) stand.
- It changes nothing, exit 0, with the line `hooks not installed: this repository has its own hooks or hooks setting` and reasons, when: this work tree's effective `core.hooksPath` is set (any value); the folder is a link or not a folder; a link in it leads to nothing; a file whose name equals `pre-commit` or `pre-push` ignoring case is there and is not this command's (regular, not a link, executable for this user, our exact bytes). Other hooks in the folder are installed beside, untouched.
- A hook in a work tree without the project's `docaxioms.json` skips the check with a note on stderr and exits 0.
- The guarantee is codex's first reading: the command does not change how git finds hooks and does not touch hooks already in the destination folder. Out of scope: hooks or scripts elsewhere that change behaviour when a file appears; configuration from the environment or `-c`; another process changing files between inspection and write; another work tree whose own `core.hooksPath` points elsewhere simply does not run these hooks.
- A sentence stricter than the code is not P1.

## What to look for
First: each round-5 finding of both reports, fixed, still open, or answered by the decisions or scale. Then anything wrong that 5c3cdaa brings in. Do not report again what rounds 4 and 5 found unless the fix is wrong.

Also, as before:
- Any input, from repository state on disk, where the command overwrites or deletes a file, changes a git setting, turns a hook already in the destination on or off, writes outside the repository's own hooks folder, or reports `installed` / `already` when git will not run the hooks it wrote in this work tree.
- The hook script: quoting of the project folder, the skip branch, what it does in each work tree, on Windows (Git's sh), with spaces or quotes in paths.
- Rollback: what this run made is taken away on any later failure, including the executable check.
- The mode gate (same predicate as floor 1), exit codes, messages, and whether the guide and README tell the agent and the owner the truth about where the hooks live, what to commit (nothing), clones, and the refusal line.
- The tests: does each hold what its name says, and would it fail on the previous design (commit 943011d)?
- The records: AD-27's status change and AD-28 against AD-21's allowed status moves and the code.

List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: an input of the first bullet above, or a sentence a reader could follow into a failure, or one promising what does not hold.
- P2: unclear or incomplete in a way a reader could act wrongly on.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
