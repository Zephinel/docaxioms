# Review brief: graph step 1, anchor pins (docaxioms, branch graph-step1, round 1)

You are a read-only reviewer. Do not edit files, build, run tests or create temporary folders; read the code and compute in your head. Your final reply must be the whole report, in Chinese. Say what you checked and what you could not.

Repo: /Users/rexxin/Development/docaxioms, branch graph-step1. The change is the last commit that touches src/ (its parent is the spec). Contract: research/design/graph-step0.md sections 2, 3, 4, 5.4, 6, 7, 9; task: research/design/graph-step1-brief.md.
Read: src/passages.mjs, src/pin-cycles.mjs, src/pins.mjs, the end of src/markdown.mjs, the pin checks in src/check.mjs, the pin command in bin/docaxioms.mjs, src/baseline.mjs for what relocate relies on, core/GUIDE.md "Code pins, review aids, and gardening", test/anchor-pins.test.mjs.

## Scale
P1 = wrong in ordinary use (an ordinary content change missed, upkeep reported, a pin led to the wrong passage, a file damaged by a write, code pins behaving differently than before), or a reader who follows the guide or a message into a failure. Not P1: hand-made odd input (strange HTML, odd names, crafted links or `.git`), wording, the limits of section 9. Steps 2 and later (`impact`, waiting, truncation, narrowing `--write --all`) are out. A fix should narrow or delete, not add a feature.

## Already verified by running
The full check passes (969 tests). Digests equal those of an independent prototype on all 3118 anchors of this repository; pins put before every block, and CRLF with a byte order mark, change none. New, changed, refreshed, renamed and relocated pins work from the command line.

## Already found, to be fixed (do not report again; say if you disagree with the fix)
1. A pin to a block of the same section's direct prose is reported as a cycle. The sibling rule of 5.1 is too wide. Fix: it counts only sibling pins that lead out of that prose; pins inside the block still count, so two blocks that pin each other are still a cycle.
2. No test fails when the rule that keeps code blocks as written is removed. Add one with a run of blank lines in a fence.
3. `renamed` checks twice that the name is new in the base. Drop one.
4. The message for a missing anchor does not say that `pin --relocate` can follow a renamed heading.

List all findings in one pass, each with severity, file:line, an ordinary example, and a fix. End with one line: "P1 or worse: N".
