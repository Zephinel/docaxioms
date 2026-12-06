# Review brief: `project().all` holds regular files only, submodules apart (docaxioms, branch fix-all-regular-files, round 2)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch fix-all-regular-files; the working tree is the commit and will not change while you read. Round 1 is research/design/fix-all-review1.md, with the findings in research/design/{gemini,pi}-fix-all-1.md.

## What changed since round 1, and why
Round 1 put submodules back into `all` to keep W5 round 2's `core-extra` and `codeToDocs` behaviour, and both reviewers found the cost: a submodule named like a document or a code file (`docs/spec.md`, `vendor/chart.js`) is a folder that every reader of `all`, `currentDocs` and `code` reads, and one in history named like a deleted document retired it. So the two meanings are now two lists in `project()` (src/check.mjs):
- `all`: the paths `lstat` says are regular files, from git's list or from `walk()` without git (FIFOs, sockets and devices are out on both sides). `lstat` goes through a helper that cannot throw.
- `submodules`: mode 160000 in the index (`git ls-files -z --stage`), whose path is a folder on disk now (not a link) and not ignored. Only the core check (`core-extra`) and the `codeToDocs` match take them; they look for a path, they do not read it.

Tests: test/check.test.mjs, the folder test (now asserting codes) and four new ones (submodules named like a document, a history file and a code file; a submodule path that is a link now; a project in a folder of a larger repository; a named pipe without git), and test/invariant.test.mjs, "a submodule in history named like a deleted document ...". Each new one fails on the round-1 commit. The W5 note in research/design/modes-impl.md says what `all` and `submodules` hold.

## Decided (not findings)
- A regular file that cannot be read still fails the check that reads it (round-1 Pi finding 4): the comment says so.
- A submodule whose folder is not on disk is not listed (Pi finding 5).
- One more `git ls-files` call per `project()`, and paths repeated in a conflicted index (Pi NITs 9 and 10), are left.

## What to look for
- Every user of `all`, `submodules`, `currentDocs`, `code` and `agentFiles`, in src/check.mjs and in the modules that call `project()`: does any need a submodule it no longer gets from `all`, or still read a path that is not a file?
- Whether anything that reads files outside `all` can still meet a folder or a non-regular file at a tracked path.
- Whether the tests prove what their names say.

List every finding at every level in one pass, with the input, the wrong result and a fix. End with "P1 or worse: N".
