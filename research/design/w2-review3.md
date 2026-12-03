# Review brief: W2, reading the baseline (docaxioms, branch w2-baseline, round 3)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line.

Repo: /Users/rexxin/Development/docaxioms, branch w2-baseline, commit 76dece2 on top of main 71acf09. Spec, scope and consumers as in research/design/w2-review2.md (read its "Spec" section). The whole W2 diff of src and test is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w2-diff-all.patch; the round-2 fixes alone (src, test and the W2 note in research/design/modes-impl.md) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w2-diff-r2fix.patch. Read those files instead of running git.

## Round 2 and what was done
Findings: research/design/codex-w2-2.md (one P1) and research/design/pi-w2-2.md. Fixed in 76dece2; the five tests marked (F) fail on 15e45ae, the others are coverage that already passed:
- codex P1 (shallow clone cuts the search back short): the base's own profile is read first; when neither it nor any earlier version is usable and `git rev-parse --is-shallow-repository` is true, `state` is "unusable" with `degraded` saying the earlier versions could not be searched, and no note. (F)
- Pi P2-2 (merge simplification skips a usable version) and codex P2 (log.showSignature; history walked before the base is read): the search back is `git rev-list --full-history <base> -- ./docaxioms.json`, run only when the base's own version is not usable. (F, merge)
- codex P2 (a link or folder at docaxioms.json counted as "first"): "first" only when nothing is at that name; a link or folder there starts the search back. (F)
- codex P2 + own probe (`has("docs/")` true and `read` gives a folder listing; `../x` reads a sibling project; `""`): `modeAt` takes only paths written from the project's root (not empty, no empty, "." or ".." part) and throws on any other spelling; the `ls-tree` entry must name exactly that path. (F)
- codex P2 (NUL in a profile path): `isPath` in src/profile.mjs rejects NUL, so such a historical profile is not usable. (F)
- Coverage: keys and the three throwing methods without a baseline; a merge base that differs from both tips with a file deleted since; base equal to HEAD; `readBaseline(root)` with no profile; current decision settings only without a usable baseline profile, and a baseline profile `{}` gives no rows; modes 100755, 120000, 160000 and a file named `-x`; a file named `docs/[D] a*.md`.
- Wording: doc comment and note list all keys (with `ref`), say the note names the commit, `read` gives the text as stored (CRLF unchanged), and the note says why `rev-list` and `ls-tree` replace the commands mode-agreed section 8 names.
Not acted on: Pi P2-1 (ls-tree treats the path as a glob) is wrong: `git ls-tree` matches `*`, `?` and `[D]` literally, checked on git and now held by a test. Left, written in the note: the search back costs two git calls per version (only with a broken profile history); `resolveBase` keeps its HEAD wording for check.mjs while `readBaseline` says there is no baseline (different consumers); HEAD is not returned (W7 takes it when it needs it).

## What to look for
First verify the round-2 fixes: is each right and complete, and did any bring in a new problem (for example: the shallow-clone `degraded` with a base that exists, which W8 gathers; `modeAt` throwing where a caller passed a path from a profile or a changed-file list; `rev-list` order and merges; a project inside a larger repository). Then look for new P0/P1 anywhere in W2. Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
