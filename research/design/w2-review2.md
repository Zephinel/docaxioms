# Review brief: W2, reading the baseline (docaxioms, branch w2-baseline, round 2)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line.

Repo: /Users/rexxin/Development/docaxioms, branch w2-baseline, commit 15e45ae on top of main 71acf09. Commits: bb3629d (W2 itself) and 15e45ae (fixes for round 1). Changed: src/baseline.mjs (new), src/check.mjs (resolveBase moved out, imported back), test/baseline.test.mjs (new), research/design/modes-impl.md (W2 paragraph in section 2: the implementation note). The whole W2 diff (src and test) is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w2-diff-all.patch; the round-1 fixes alone are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w2-diff-r1fix.patch. Read those files instead of running git.

## Spec
research/design/modes-impl.md section 2, paragraph "W2": implement in full mode-agreed section 3 "有没有基线" and section 8 "基线读取" (research/design/mode-agreed.md). Where they conflict, research/design/principle-agreed.md wins, then balanced-agreed.md, then mode-agreed.md. W2 has no consumer yet: W3–W8 will use `readBaseline` (W3 compares decision rows with the baseline's; W4 a governance report; W5–W7 compare profile keys; W8 `check --require-base` gathers every `degraded`). Judge whether the contract serves them as the spec and the implementation note describe.

## Round 1 (Pi only; codex was out) and what was done
Findings are in research/design/pi-w2-1.md (no P1, P2 1–5, P3 6–16). Fixed in 15e45ae, each with a test that fails on bb3629d:
- 1, 2: `readBaseline` always returns the same shape. Without a baseline: `state: "none"`, `base: null`, `ref` (the ref asked for, from `resolveBase`), `degraded` says there is no baseline and nothing was compared (no longer "HEAD was used instead"); `has`/`read`/`decisionRows` throw. `resolveBase` now also returns `ref`; its two callers in check.mjs keep their HEAD fallback and wording.
- 3: when the baseline profile came from an earlier commit and names a decisions file that is not in the base tree, a note says so (rows stay read from the base tree, as the spec's 基线读取 says).
- 4, 5, 14: the shallow-clone test asserts origin/main exists in the clone; new tests for a different decisions file and id in the baseline profile, a folder outside any repository, a ref never fetched, an empty file, notes empty on the normal path.
- 6: `has`/`read` accept only regular and executable files (`git ls-tree`), not folders, symlinks or submodules.
- 8, 9, 11, 13: doc comment and implementation note now state the shape, the deleted-at-base case as "first", that git failures throw, and that the module is internal (not exported).
- 10: a byte order mark at the start of a base profile is removed before parsing.
Left on purpose (written in the note): 7 walk-back in `git log` order without --follow (the spec names that command); 12 the history gate in check.mjs still runs its own `git show`; 15 no cache for has/read; 16 the `profile` field name is kept.

## What to look for
First verify the round-1 fixes: is each right and complete, and did any bring in a new problem? Then sweep everything in one pass and list all findings at every level, not only the first: spec items in mode-agreed sections 3 and 8 the code misses or gets wrong; the new `ls-tree` check (how `git ls-tree <commit> -- ./<path>` matches paths: pathspec magic and glob characters, a path that is a prefix of others, paths with spaces, newlines, leading dashes or `..`, a project folder inside a larger repository); the walk-back (merge commits, a base equal to HEAD, a profile deleted and re-added); errors that should be findings or notes and the reverse (A6); whether `resolveBase` behaves the same for its existing callers in check.mjs; the tests (do they hold what they claim; what is missing); and whether the implementation note in modes-impl.md matches the code. Do not report again what round 1 found unless the fix is wrong or incomplete; items left on purpose may be argued only with a concrete wrong result in ordinary use.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
