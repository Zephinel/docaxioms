# Review brief: `project().all` keeps only regular files and submodules (docaxioms, branch fix-all-regular-files, round 1)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch fix-all-regular-files; the working tree is the commit and will not change while you read.

## The bug
When a tracked file's path is a folder on disk and the change is not staged (`rm docs/a.md && mkdir docs/a.md`), `git ls-files --cached` still lists `docs/a.md`. `project()` in src/check.mjs kept every listed path that exists and is not a link, so `all`, `currentDocs` and `code` held the folder. Checks that read it (`p.read`, `p.markdown`) threw `EISDIR`, and an error in a check fails `check`. Reported in research/design/pi-w5-3.md, finding 5. The owner put it in its own small package.

## The fix
`all` keeps a listed path only if `lstat` says it is a regular file, or if the index lists it as a submodule (mode 160000, from one `git ls-files -z --stage`). Round 2 of W5 (research/design/pi-w5-2.md, finding 6) wanted submodules kept, so a submodule in the core folder is still `core-extra` and a `codeToDocs` pattern over one still matches. Without git, `walk()` is unchanged.

Tests in test/check.test.mjs: "a tracked file whose path is a folder now, not staged, ..." (fails with `EISDIR` on the old code) and "a submodule is listed as a path of the project ..." (passes on both, guarding the round-2 behaviour). The W5 note in research/design/modes-impl.md marks the item done.

## What to look for
- Every user of `all`, `currentDocs`, `code`, `agentFiles` and `notOwnFile` in src/check.mjs, and the other modules that call `project()` (src/pins.mjs, src/governance.mjs, src/manage.mjs and others): does any of them need a path `all` no longer holds, or read a path `all` still holds that is not a file (a submodule)?
- Other non-regular paths: a FIFO, a socket, a file that cannot be read, a submodule path that is a file now, a project inside a larger repository (paths relative to the root), a path with a tab or newline in its name.
- Whether anything else that reads files outside `all` can still meet a folder at a tracked path.
- Missing tests.

List every finding at every level in one pass, with the input, the wrong result and a fix. End with "P1 or worse: N".
