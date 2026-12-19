You review code, read-only: your tools cannot write; do not build, test or make temporary folders; read and compute in memory. You did not write this code.

This is docaxioms step 7 after its last repair. Read AGENTS.md and research/design/graph-step7-plan7.md (the agreed plan), then `round7.diff` (the repair alone, against the form reviewed before) and the functions it changes in src/, with their callers. `final.diff` is the whole of step 7 against main, for context.

Do two things:
1. For each of A to E and the five missing tests: is it done as agreed, at the cause, and does its test notice the fault? Say done / not done, with file and line.
2. Look for new P0 or P1 that this repair brings: something that held before and no longer does, a negative ("none", 0, "no file", "gone", "ok", "not changed") said by what cannot prove it, a reading command that writes, a crash in an ordinary project.

Do not report again what plan 7 or the earlier plans settled as a limit, unless the fix is wrong. Crafted repositories, odd file names and races are limits. The wording in GUIDE about where the pause mark stands is with the owner.

Severity: P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: file:line, an ordinary example with the commands, what comes out and what should, the cause, and whether it is certain or suspected; does main do the same?

Answer in Chinese, at most 80 lines. Say what you checked and what you could not. The last line is exactly `P1 or worse: <number>`.
