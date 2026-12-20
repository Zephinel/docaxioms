# Review brief: graph step 7, `docaxioms start` (docaxioms, branch graph-step7, round 2, narrow)

You are a read-only reviewer: do not edit, build, run tests or create temporary folders. Your final reply must be the whole report, in Chinese, short.

Review only what changed after round 1 (the whole step is uncommitted in the working tree): `uncommitted` in src/git.mjs, the line that sets `dirty` in src/impact.mjs, `background`, the `impact` part, `impactLines` and the first lines of `formatStart` in src/start.mjs, and the test "what could not be compared is never shown as nothing" in test/start.test.mjs. Round 1: research/design/codex-graph-step7-impl1.md, pi-graph-step7-impl1.md. Contract: research/design/graph-step7.md.

## What was done with round 1, each first reproduced by running
- codex P1, a folder git cannot open was reported as no changes: fixed. The list is then marked not complete, what was found still comes first, and `dirty` is null when nothing was found.
- codex P1, an invalid mapping looked compared: fixed, `start` refuses for its impact part the profile that the `impact` command refuses.
- codex P2, the branch of a repository that ignores the project: fixed.
- Pi P2, a count and "not compared" for the same column: the count is a real finding and stays; the mapping that was not compared is now named, `codeToDocs[1]`.
- Not changed: the pattern that looks for the command in an entry (no such other command exists); the default base shown, by name, when `history.base` is invalid (the impact part says so); the README row of `hooks`, which this step did not touch.

P1 = wrong in ordinary use (changes missed or not first, "none" where nothing was compared, a read-only command that writes, `check` or `impact` behaving differently than the design says), or a reader who follows the guide or a message loses work or is led into a failure. Hand-made odd input is not. Are the round 1 findings fixed, is there a new P1 in the changes? A fix should narrow or delete. End with one line: "P1 or worse: N".
