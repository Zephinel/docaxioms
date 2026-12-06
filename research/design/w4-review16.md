# Review brief: W4, the governance report, re-review of the round-15 fixes (docaxioms, branch w4-governance-report, round 16)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w4-governance-report; the working tree is the commit and will not change while you read. The round-15 findings are in research/design/gemini-w4-15.md and pi-w4-15.md. The design scale and what to look for are in research/design/w4-review15.md; they still hold.

## What the fixes did (read src/governance.mjs whole, about 240 lines)
The round-15 findings had two causes, fixed at the cause rather than one by one:
- **How a setting is read was a hand-kept list beside the profile schema.** `SETS`, `PATTERNS` and the special case for `budgets` are gone. `kindOf(path)` reads the kind from `SCHEMA` (now exported by src/profile.mjs). A list kind (`globs`, `patterns`, `files`, `folders`, `texts`, `strings`) compares as a set of names, absent as empty; a list of rules (`budgets`, `commands`, `codeToDocs`, `sections`) compares as a set of rules, each rule's name fields as sets, an empty `globs` field as not set. What the schema cannot say is in two small tables: `DEFAULTS` (`reachable`, the three exemption patterns, `history.base`) and the two spellings the checks strip (`log`'s leading `./`, a `folders` value's trailing `/`).
- **The values compared and the values printed were the same objects.** `effective()` is gone. Against the base, settings are compared as the checks read them (defaults filled in `unchanged()` only) and `from`/`now` are printed as the two files have them, a side where the setting is absent left out. In a first onboarding, `from` is the template's value where `differences()` gives it or the setting is one value; a name added to a set of names has no `from`.
- Wording: the CLI same-batch line says "changed or are not valid"; the invalid-setting note says "whether this batch changed it/them"; the first-onboarding note says the core is listed only against a base's docaxioms.json. Duplicate removed `codeExtensions` give one line.

Tests: test/governance.test.mjs, the last three tests and the edits to "a history role added…", "against the base every setting…" and "a first onboarding lists…". The W4 note in research/design/modes-impl.md was rewritten to match.

## What to look for
Whether each round-15 finding is fixed; whether the schema-derived reading treats as the same two values the checks read differently (the dangerous direction: a change hidden), for example a list of rules whose order a check does depend on, or a `texts` list read in order; whether a setting changed and is now missing from the lines, or a line has neither `from` nor `now`; anything the removal of `effective()` broke (`history.base` when the role is added, removed or kept; `reachable`). List all findings in one pass.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
