# Review brief: W4, the governance report and the same-batch intersection (docaxioms, branch w4-governance-report, round 15)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report on top of main b7f02cb; the working tree is the commit and will not change while you read. Read src/governance.mjs whole (about 230 lines), its call in src/onboard.mjs, its print in bin/docaxioms.mjs, test/governance.test.mjs, the W4 section of research/design/modes-impl.md, and mode-agreed section 5 (the spec). Earlier findings: research/design/codex-w4-{1..13}.md and pi-w4-{1..14}.md.

## What changed since round 13, and why
Rounds 2 to 14 almost all found the same class: a looser/changed label on each setting line, judged between the base profile and the current one, was wrong for one more input (a narrower glob, a broader prefix, a budget rule of several parts, the card). The spec (mode-agreed section 5) does not ask for that label: the report lists what this batch changed, with `from` for the base's value. The label is gone. Against the base, every setting that changed is one line with `from` and `now`; nothing says looser or stricter. In a first onboarding, the lines are still the settings looser than the template, as W2's `differences()` gives them (an existing, reviewed contract). "Looser" for acceptance is defined in the acceptance sheet's line 5, relative to the template; that is W15, not this package.

## Design scale (decided by the owner; not findings)
- No direction judgment against the base, by design. Do not report that a line should say looser or stricter.
- The same-batch list is not narrowed per setting: every base file this batch changed, beside the settings that changed. Naming too many files is not a finding; missing one is.
- An invalid setting is unknown, not absent (A6): its lines are left out, it is named, the report is incomplete, and it counts for the same-batch list.

## What to look for
A setting that changed and is not listed, or one listed that the checks read the same (normalisation); a wrong `from` or `now`; a base file this batch changed and the same-batch list misses; the report failing onboard or throwing; notes, `complete` and `compared` saying something untrue; code made dead by the removal. List all findings in one pass.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
