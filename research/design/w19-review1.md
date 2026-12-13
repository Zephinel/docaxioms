# Review brief: W19, the six-line acceptance sheet and two-stage delivery (docaxioms, branch w19-acceptance-sheet, round 1)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w19-acceptance-sheet on top of main 3c67cfe; the working tree is the commit and will not change while you read. The change is `git diff main`: core/GUIDE.md ("Accept a change": a paragraph and a numbered list; the "An item is delivered" row of the table), core/GARDEN.md (one sentence), src/onboarding.md (one sentence in step 8), research/design/modes-impl.md (the W19 implementation record), test/docaxioms.test.mjs (two tests).

This package is text only. Before it, the onboarding guide (step 8, hooks) sent a line to "line 3 of the acceptance sheet" and the CLI prints "line 5 of the acceptance sheet", but no document defined the sheet. W17 already wrote mode-agreed §6 into the GUIDE table (delivered, accepted or dropped, the owner says it is wrong; silence is not acceptance; direct may accept in one step; upkeep has no acceptance round). W19 adds the sheet's definition and its links.

Spec: the W19 paragraph of research/design/modes-impl.md, and what it points to: research/design/mode-agreed.md §5 item 1 and §6; research/design/principle-agreed.md §3 (the items on who accepts and the six-line sheet). Line 5's tool output (`changedChecks`, W15) is in src/onboard.mjs and bin/docaxioms.mjs.

## Scale (what counts as P1)
- P1: the spec not met, or a sentence that a reader, following it, would act on into a failure or a wrong report to the owner, or that promises a guarantee that does not hold.
- Not P1: a sentence stricter than what a tool checks; the sheet's form (ten lines, plain words, written into the log) not being checked by a tool, which is stated in the record as agent behaviour; wording that could be shorter. Report those as P2 or P3.
- Out of this package: the deliver / accept commands (dependency graph step 5); README (at its size budget); what W17 already wrote, unless the new text contradicts it.

## Decided (not findings)
- AD-18: new core text goes into existing second-level sections; no new second-level title. The core names no tool, platform, decision number, or the word "git" (test "the core holds none of the listed names" in test/check.test.mjs).
- The GUIDE row "An item is delivered" and the `(delivered <date>)` form are the owner's (AD-24).

## What to look for
- Each item of mode-agreed §5 item 1 and §6 and principle-agreed §3 on acceptance: is it written, and does it say what the designs say? When the sheet is given, its six lines, the limits (ten lines not counting line 5's entries, at most three in lines 4 and 6, a default answer in line 6, "none" when empty), log and conversation, only outside direct, and what direct does instead.
- Do the places that send to a line by number (src/onboarding.md step 8, bin/docaxioms.mjs) agree with what the GUIDE's lines say?
- A sentence a cold-start agent would misread: a rule that reads as applying in direct when it is only for balanced/delegated, or the reverse.
- The two tests: does each hold what its name says, and would it fail on main?

List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: as in the scale above.
- P2: unclear or incomplete in a way a reader could act wrongly on.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
