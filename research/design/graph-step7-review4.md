# Design and review brief: graph step 7, the copy of the index (docaxioms, branch graph-step7, round 4)

The owner asked that both of you are told about this problem and take it into account. Read-only: do not edit, build, run tests or create temporary folders. Your final reply must be the whole report, in Chinese, short. Read `indexCopy` and `git` in src/git.mjs, and the test "git diff leaves the index as it was..." in test/start.test.mjs. Round 3: codex-graph-step7-impl3.md (no P1) and pi-graph-step7-impl3.md (one P1), both in research/design.

## The problem, as it was found
1. The design promises that the work tree and the index stay as they are. `git diff` writes the index when a file has a new time and the same text; `--no-optional-locks` and GIT_OPTIONAL_LOCKS=0 do not stop it, and diff.autoRefreshIndex=false lists the unchanged file as changed. So `git diff` was given a temporary copy of the index.
2. Pi, round 3: with a split index, git still writes `sharedindex.*` in the real `.git/`.

## What running it showed (git 2.54; 10 files, 8 with a new time, three runs each; number of index files in .git before -> after)
| Repository | plain `git diff` and the code before | with the copy | with the copy, `-c core.splitIndex=false` |
|---|---|---|---|
| split by `update-index`, setting not set | 2 -> 2, index written | 2 -> 2, unchanged | unchanged |
| `core.splitIndex=true`, already split | 2 -> 2, index written | 2 -> 2, unchanged | unchanged |
| `core.splitIndex=true`, not yet split | 1 -> 2, then stays 2 | 1 -> 2 -> 3 -> 4 | unchanged |
| the same with `splitIndex.maxPercentChange=0` | 2 -> 3 -> 4 -> 5 | 2 -> 3 -> 4 -> 5 | unchanged |

So Pi's finding holds, in the last two rows; the third was a regression made by the copy. The list of changed files was right in every cell. The last column is now in the code, with a test that fails without it.

## Questions for both
1. Is the fix right and enough? Is there another file that `git diff` with this copy can write in the real `.git/` in ordinary use (fsmonitor, untracked cache, sparse index, submodules, a linked work tree)? Say which are from the code of git you know and which you only suspect.
2. Is there a simpler way that keeps the promise and lists the right files? Only if it deletes code; no new feature.
3. Do you agree with this as the final form? Answer AGREE or say what must change.

P1 = wrong in ordinary use: a change missed or invented, a new failure, a file written in the repository. Hand-made odd input is not. End with one line: "P1 or worse: N".
