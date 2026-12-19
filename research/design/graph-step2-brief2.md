# Design discussion: dependency graph step 2, impact and waiting (docaxioms, round 2)

You are a design partner, read-only. Do not edit files, build, run tests or create temporary folders; read the code and compute in your head. Your final reply must be the whole report, in Chinese.

Repo: the current folder, branch graph-step2. The tree will not change while you read. No code of this step exists yet: you are judging the design.

Read: research/design/graph-step2.md (second draft; section 10 says what was done with each round-1 finding); the round-1 reports codex-graph-step2-1.md and pi-graph-step2-1.md beside it; as needed graph-step0.md (AD-30, section 5), src/pins.mjs, src/pin-cycles.mjs, src/passages.mjs, src/baseline.mjs, `mappingOutcome` and `changedFiles` in src/check.mjs, the `pin` command in bin/docaxioms.mjs.

## The scale (as in round 1)
P1 = wrong in ordinary use: a passage that needs review is reported as settled, an upkeep change wakes the downstream, a pin nobody can ever refresh, a report that claims what it did not look at, or a reader who follows the text into a failure. P2 = rare or minor. P3 = wording.
Hand-made odd input (strange HTML, odd file names, files made inside .git, crafted links or profiles) is a known limit, not P1. So are the limits section 9 and column 7 state. A sentence stricter than the code is not P1; one that promises a guarantee that does not hold is.
Settled: the digest (AD-30), the levels, no stored state, no inference from prose, no waiting inside a cycle.

## Do
1. For each P1 of round 1, yours and the other reviewer's: is it solved by the new text? Say yes, or no with the exact replacement.
2. Judge the one finding lowered to a limit (a whole-file code pin on a document, refreshed together with that document) and the one rejected (`covered` and code pins of the same file). If you disagree, give an ordinary case that the gate does not report.
3. Look for new P0 or P1 in what changed: sections 2, 3, 4, 5 and the GUIDE text in 6. Do not report round-1 findings again unless the fix is wrong, and do not propose additions for P2 or P3: say what to narrow or delete instead.
4. Section 8 goes to the owner. Is each item there stated truly and completely, the `--all` one above all?

End with one line: "结论：同意" or "结论：不同意，P1 有 N 条".
