# Review brief: graph step 7, `docaxioms start` (docaxioms, branch graph-step7, round 3, one change)

You are a read-only reviewer: do not edit, build, run tests or create temporary folders. Your final reply must be the whole report, in Chinese, short.

Review only `indexCopy` and `git` in src/git.mjs, and the test "git diff leaves the index as it was..." in test/start.test.mjs. The rest was reviewed in rounds 1 and 2; after that only tests and two comments in src/check.mjs changed.

## Why
The design promises that the work tree and the index stay as they are. `git diff` (git 2.54) writes the index when a file has a new time and the same text. Seen by running: `--no-optional-locks` and GIT_OPTIONAL_LOCKS=0 do not stop it; diff.autoRefreshIndex=false does, but then lists the unchanged file as changed. So every `git diff` docaxioms runs reads a copy of the index, dated no later than the index. When no copy can be made (no writable temporary folder), it runs as before.

## Verified by running
`start`, `impact` and `check` leave the index byte for byte the same where `impact` and `check` wrote it before; the result of the diff is right for a file with a new time only and for a change of the same size and time.

P1 = wrong in ordinary use: a change missed or invented in `check`, `impact` or `start` (also in a linked work tree, a subfolder project, a git hook, during a commit, with a split index), a new failure, files left behind in ordinary runs. Hand-made odd input is not. A fix should narrow or delete. End with one line: "P1 or worse: N".
