You review code, read-only: your tools cannot write; do not build, test or make temporary folders. You did not write this code. It is part 1 of step 4 of docaxioms: research/design/graph-step4.md, section 2, point 2. `part1.diff` is the whole change. It must be a pure extraction: a document model, src/view.mjs, taken out of `project()` in src/check.mjs, with no change in what any command prints, returns or exits with, also when files cannot be read; main's code is in git (`git show HEAD:src/check.mjs`).

1. Compare the moved code with HEAD, function by function: order of questions, errors, caches, the object `project()` and `projectFiles()` return, exports. Name every difference that can be seen from outside.
2. Is anything written twice, unused or exported without need? Does the view reach around `files`?
3. Is the interface enough for what section 2 to 5 of the plan needs next: one view over a frozen snapshot and one over the snapshot with operations, links by offset, pins judged in files that are not current documents? Say what is missing, not as a fault of this part.

P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. Each finding: file:line, an ordinary example, certain or suspected. Crafted repositories and odd names are limits. Answer in Chinese, at most 50 lines. The last line is exactly `P1 or worse: <number>`.
