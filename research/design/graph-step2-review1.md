# Review brief: graph step 2, impact, waiting, narrower `--all` (docaxioms, branch graph-step2, round 1)

You are a read-only reviewer. Do not edit files, build, run tests or create temporary folders; read the code and compute in your head. Your final reply must be the whole report, in Chinese. Say what you checked and what you could not.

The change is in the working tree, not committed: `git diff HEAD` and the untracked files under src/ and test/. HEAD is the agreed design. Contract: research/design/graph-step2.md (sections 2 to 7, limits in 9; section 8 was decided by the owner and is not open), with section 5 of research/design/graph-step0.md.
Read: src/pin-graph.mjs, src/pins.mjs, src/impact.mjs, `direct` in src/passages.mjs, the changes in src/check.mjs and bin/docaxioms.mjs, the changed parts of core/GUIDE.md, README.md and walkthrough/, test/pin-graph.test.mjs, test/impact.test.mjs.

## Scale
P1 = wrong in ordinary use (a pin written that should wait, one held back that should not, a file damaged, a report that says "none" where it did not compare or leaves out what a reader must review, code pins behaving differently than the design says), or a reader who follows the guide or a message into a failure. Not P1: hand-made odd input (strange HTML, odd names, crafted links or `.git`), very long chains made to exhaust the stack, wording, the limits of section 9. Later steps (hooks, drafting, generated files) are out. A fix should narrow or delete, not add a feature.

## Already verified by running
- The full check passes.
- Waits, roots, levels and what gets written equal those of an independently written model on 600 random document sets (3573 pins, 2347 scoped and `--all` writes), and `impact --json` gives the same.
- 21 deliberate breakages of the code: the tests catch all (one needed a new assertion, now in).
- On a temporary copy of a real project: a chain code, architecture page, design page was reported, settled and cut off.

## Already seen (do not report again)
- The text report says "1 more passages": wording.
- `test/floors.test.mjs` failed once in a sandbox on macOS because the system put `xcrun_db` in the temporary folder; not this change.

List all findings in one pass, each with severity, file:line, an ordinary example, and a fix. End with one line: "P1 or worse: N".
