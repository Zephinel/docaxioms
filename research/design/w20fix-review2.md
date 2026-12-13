# Review brief: the two W20 fixes (docaxioms, branch w20-fixes, round 2)

You are a read-only reviewer: read files and run read-only git commands only; no edits, builds, tests or new folders. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w20-fixes. Round 1's reports: research/design/codex-w20fix-1.md and research/design/pi-w20fix-1.md; round 1's brief, with the scale and the known limits: research/design/w20fix-review1.md. Review the last commit (`git show HEAD`) against them, and sweep the whole change once more (`git diff main...w20-fixes -- src test`).

What round 2 changed, and why:
- P1 (both): `hash-object --stdin-paths` reads paths from the repository's top, so a project in a subfolder hashed the wrong files. The paths given to it now carry `git rev-parse --show-prefix`; matching and reports keep the project's paths. New test: a project in a subfolder, with a file of the same name and other text at the repository's top (fails on the old code).
- P2 (both): the guide's rule now says when onboard looks (once the move is staged) and what it matches (same name and text), and that a renamed or edited copy is for the agent to check.
- P3: the function's comment states the condition; `entry()` reads the tab once; tests add the committed state and an ignored file of a gone name with other text.
- P3 (Pi): the garden check's name now states the rule, with the fallback: "gardening falls due after 10 commits that touch code since the log's latest Garden: line (from the first commit if there is none), or when one check reports findings for 3 or more codeToDocs mappings".
- P3 (Pi): the W20 record notes that both findings are fixed.
- Not taken (Pi P3): a second way out for a file the project stops tracking on purpose. That would be a new feature; the rule "Do not lose text" already rules such a drop out during onboarding.

Scale: as in round 1's brief (P1 = wrong in ordinary use; the listed known limits are not P1). End with one line: "P1 or worse: N".
