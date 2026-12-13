# Review brief: W19, the six-line acceptance sheet (docaxioms, branch w19-acceptance-sheet, round 3, narrow)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w19-acceptance-sheet; the working tree is the commit and will not change while you read. This round is narrow: review only what round 3's commit (the last one) changed, and whether it closes round 2's findings without opening new ones. Round 2's reports: research/design/codex-w19-2.md and research/design/pi-w19-2.md; the brief before: research/design/w19-review2.md. Spec: the W19 paragraph of research/design/modes-impl.md, research/design/mode-agreed.md §5 item 1 and §6.

## What round 3 changed, and why
- Codex P1 / Pi P3, the ten-line cap: back to the spec's unit, "at most ten lines, not counting the entries under line 5"; the plain-words exception stays for what line 5 copies (core/GUIDE.md, the acceptance sheet paragraph).
- Both P2, the onboarding occasion: "when the agent has done its part of a move to docaxioms" (src/onboarding.md:7 says the move is done only after the owner too has acted, and line 2 asks the owner to try it).
- Pi P2, step 8: the sheet is given "in place of this list", so the four bullets are not read as the sheet's lines (src/onboarding.md, end of step 8).
- Pi P2, GARDEN: "the working session reports it on line 6", as the audit session only reads (core/GARDEN.md:18).
- Pi P2, the test read enumerated files back through a URL, which breaks on Windows paths: now read by path. Both reviewers on the test's coverage (second time): its name narrowed to what it holds, "each "line N of the acceptance sheet" in the package's files names a line the guide defines"; the record states the limit (other phrasings and comments are not told apart).
- Not taken (P3): "run now" for line 5; W15's "(see the notes and FAIL lines)" trailer; capping line 6 again in GARDEN (line 6 already says at most three); more assertions in the first test.

## Scale (what counts as P1)
- P1: the spec not met, or a sentence that a reader, following it, would act on into a failure or a wrong report to the owner, or that promises a guarantee that does not hold.
- Not P1: a sentence stricter than what a tool checks; the sheet's form not checked by a tool; test coverage beyond what a test's name claims; wording that could be shorter.
- The core names no tool, platform, decision number, or the word "git" (test/check.test.mjs).

## Severity and output
P0 data loss or security; P1 as above; P2 unclear in a way a reader could act wrongly on; P3 wording. For each finding: severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
