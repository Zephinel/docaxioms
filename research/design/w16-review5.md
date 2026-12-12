# Review brief: W16, `onboard` suggestions (docaxioms, branch w16-onboard-suggestions, round 5, narrow)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w16-onboard-suggestions; the working tree is commit bf95d6a plus this brief and will not change while you read.

Scope: only round 4's change, `git diff 5b5c3dd bf95d6a`: src/profile.mjs (`isPath` exported), src/onboard.mjs (`entrySuggestions` offers only paths the profile can hold and lists the others apart; `baseSuggestions` drops only git's trailing line ending), test/suggestions.test.mjs, and the W16 note in research/design/modes-impl.md. Rounds 1 to 4 and their reports (research/design/{pi,codex}-w16-{1,2,3,4}.md) settled the rest; their decisions and stated limits are not findings.

Look for: a wrong result or a stated rule not met that round 4's change brings in or leaves; an exception that escapes `onboard()`; a test of round 4 that does not hold what its name says. Do not sweep the earlier rules again.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, or a wrong result.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
