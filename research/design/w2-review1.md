# Review brief: W2, reading the baseline (docaxioms, branch w2-baseline, round 1)

You are a read-only reviewer. Your tools cannot write: do not build, run tests, run git or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check.

Repo: /Users/rexxin/Development/docaxioms, branch w2-baseline, commit bb3629d on top of main 71acf09. Changed: src/baseline.mjs (new), src/check.mjs (resolveBase moved out, imported back), test/baseline.test.mjs (new), research/design/modes-impl.md (W2 implementation note).

## Spec
research/design/modes-impl.md section 2, paragraph "W2": implement in full mode-agreed section 3 "有没有基线" and section 8 "基线读取" (research/design/mode-agreed.md). Where they conflict, research/design/principle-agreed.md wins, then balanced-agreed.md, then mode-agreed.md. W2 has no consumer yet: W3–W8 will use `readBaseline` (W3 compares decision rows with the baseline's; W4 a governance report; W5–W7 compare profile keys; W8 `check --require-base` gathers every `degraded`). Judge whether the contract serves them as the spec describes.

Points to judge:
- Spec: "`resolveBase` 的 `degraded` 非空（含无 git、零提交、缺远端、浅克隆而退回 HEAD）→ 拿不到基线。退回的 HEAD 不当基线用." The code returns base null with the degraded text, which still says "HEAD was used instead" (that text is shared with the existing checks that do fall back to HEAD).
- Usable profile: parses, is an object, `profileProblems()` empty, then `usableProfile()`. Walk back with `git log --format=%H <base> -- ./docaxioms.json`, skipping versions where the path is not in the tree (`git rev-parse --verify --quiet <rev>:./<path>`, exit 0/1; exit 1 with stderr throws).
- State "first" when the base tree has no docaxioms.json; "unusable" when no version is usable (note, not degraded, no template fallback).
- `decisionRows()` uses the baseline profile's `decisions` settings, else the current profile's.
- The project may be a folder inside a larger repository (paths are `./<path>` from `git -C root`).

## What to look for
Sweep everything in one pass and list all findings at every level: the spec items above and anything in mode-agreed section 3 and 8 that the code misses; git edge cases (a path that is a folder, a submodule, a symbolic link, file names with special characters or leading dashes, a profile renamed in history, merge commits in the walk-back, a base equal to HEAD, CRLF and a byte order mark in the base profile, very large histories); errors that should be findings or notes and the reverse (A6); the tests (do they hold what they claim; what is missing); and whether the moved `resolveBase` still behaves the same for its existing callers in check.mjs.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
