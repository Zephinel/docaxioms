# Review brief: W4, the governance report and the same-batch intersection (docaxioms, branch w4-governance-report, round 1)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report on top of main b7f02cb; the working tree is the commit and will not change while you read. The diff of src, test and bin is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w4-diff.patch; read it instead of running git.

## Spec
- research/design/modes-impl.md, paragraph "W4" and its implementation note (the note says what was decided where the design papers are silent).
- research/design/mode-agreed.md section 5, the governance report item; section 3 "有没有基线" (the baseline rules) and the same-batch rule.
- research/迭代方案.md section 2, "其他小项": "治理文件变更的报告".
- research/design/principle-agreed.md section 2, item 11: the same-batch intersection is visible in the governance report in all three modes.
- The baseline is read by W2's src/baseline.mjs (merged); the decision-row guard is W3 (merged).

## Design scale (deliberate)
- The report is read only: it never fails and does not change onboard's exit code. The same-batch rule as a gate (for By: agent relaxations) is a later package; here it is only listed.
- Approval of a core swap or an old decision-row change (迭代方案 section 3 item 9) is not recorded by this package.
- The affected paths of a relaxation are computed per setting as the check reads it, over the base's files that this batch changed or deleted; the note lists the mapping. Over-listing a path is acceptable; missing a path that a looser setting lets through, among changed base files, is a defect.

## What to look for
Wrong or missing lines against the spec; wrong `from`; a relaxation whose affected files are computed differently from how the check reads that setting; the baseline states (none, first, unusable, profile); git invocation (paths relative to a project inside a larger repository, renames, staged and unstaged changes, deleted files); anything that can make onboard throw or fail where it did not before; test gaps. P0/P1 first.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
