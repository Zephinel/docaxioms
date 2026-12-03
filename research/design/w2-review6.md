# Review brief: W2, reading the baseline (docaxioms, branch w2-baseline, round 6)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line.

Repo: /Users/rexxin/Development/docaxioms, branch w2-baseline, commit b973f06 on top of main 71acf09 (a later commit may only add review records). Spec, scope and consumers as in research/design/w2-review2.md (its "Spec" section). The whole W2 diff of src and test is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w2-diff-all.patch; the round-5 fixes alone (src, test, the W2 note in research/design/modes-impl.md) are in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w2-diff-r5fix.patch. Read those files instead of running git. Earlier briefs: research/design/w2-review3.md to w2-review5.md; findings: pi-w2-1.md, and codex-w2-N.md and pi-w2-N.md for N = 2 to 5.

## Design scale for shallow clones (decided by the owner; do not report its strictness as a defect)
Rounds 2 to 5 each found a new shallow-clone case. The rule is now fixed: W2 trusts a shallow clone only on what ancestry proves, and never compares the dates of commits that are not ancestors of one another. Whatever it cannot prove is `degraded` (stricter than a full clone, never a wrong result); fetching the whole history resolves it. A result `degraded` where a full clone would decide is by design, not a finding. A finding is a result taken without `degraded` that a full clone of the same refs would give differently, or a thrown error, or a `degraded` where the clone does prove the result by ancestry alone.
- Merge base: trusted when it is the commit HEAD or the base ref points at, or when every edge (shallow-file id that is still a commit here and that HEAD or the base ref reaches) is an ancestor of it or is it. Otherwise `state` "none".
- Profile: the base's own usable version is taken with no search. A version found by `git rev-list --full-history <base> -- ./docaxioms.json` is taken only when every edge the base reaches is a strict ancestor of it (an edge itself is never taken: with its parents missing it can look like a change). Otherwise, and when nothing was found while such edges exist, no version is taken: `state` "unusable", `degraded`, no note. This rests on commit dates rising along ancestry, which rev-list's order also assumes.

## Round 5 and what was done (b973f06)
- codex P1 (an edge looks like the commit that added the profile and was taken): the strict-ancestor rule; test with a hand-written shallow file in which E alone is an edge.
- codex P1 = Pi P2 (a PR merge checkout at depth 2: the merge base is the base ref's tip, yet it was rejected): a merge base equal to either tip is trusted; profile checks use only edges the base reaches; test at depth 2.
- codex/Pi P3: messages say a version past an edge could be the latest one and that none was taken; "past an edge"; the decisions note says "not a file in the base tree".
- Not acted on: codex P1 on a sibling branch whose edge is older by date (decided above: no date comparison between unrelated commits); grafts and replace refs (read as git reads them; written in the note); the per-edge git calls (written in the note).

## What to look for
First verify the round-5 fixes against the rule above: is the code the rule, is the rule's proof right in each step, and do the tests hold it. Then look for new P0/P1 anywhere in W2 (spec sections 3 and 8, the contract for W3 to W8, the tests, the note). Do not report again what earlier rounds found unless the fix is wrong or incomplete.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
