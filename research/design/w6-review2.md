# Review brief: W6, wiring, N and the rows of the base (docaxioms, branch w6-wiring-n-old-rows, round 2)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w6-wiring-n-old-rows on top of main 8a64072, at e4402a2 (round-1 fixes) or later; the working tree is the commit and will not change while you read.

Read:
- The spec: research/design/principle-agreed.md section 2, items 3, 8 and 9 (and section 1 on what direct may change); research/design/balanced-agreed.md section 2 (the paragraphs on unchanged old rows and on attribution) and section 3 (N); research/design/mode-agreed.md section 8, the `recorded()` bullet.
- The W6 paragraph and its implementation bullets in research/design/modes-impl.md.
- In src/check.mjs: `SOURCE`, `extensionOf` and `actualPath` (near the top); the two new checks "code and descriptions are wired …" and "a difference from the template that is new since the base is recorded by a decision"; `descriptionDocs`; `project()` (how `all`, `code`, `currentDocs`, `unknown` and `baseline` are made).
- src/relaxations.mjs: `allowLines`, `heldAtBase`, `recorded`, `relaxations`, `differences`, `notCompared`.
- The round-1 records: research/design/pi-w6-1.md and research/design/gemini-w6-1.md; the new tests at the end of each part of test/wiring.test.mjs.
- src/decisions.mjs: `pairs` and `rewrittenRows`.
- src/onboard.mjs: `actual`, and how `onboard()` gathers `notes`.
- src/baseline.mjs: `readBaseline` (its states, `profile`, `has`, `read`, `decisionRows`).
- src/onboarding.md section 7; test/wiring.test.mjs.

## Round 1
Round 1 found one P1. Pi's report is research/design/pi-w6-1.md and Gemini's is research/design/gemini-w6-1.md. Commit e4402a2 fixed each cause once:
- The wiring aid now checks every setting it reads first (codeExtensions, ignore, history, core, codeToDocs, garden.exempt, init.replaced, entries, sections, decisions, research, card, log). If any is not valid, it gives only a note and checks neither half.
- `codeToDocs[].docs` names documents by path, as the code-changed aid and the garden read it. It is not a glob.
- `recorded()` collects the lines under an old row's landing that the row did not hold at the base. It notes them only after all rows are read, and only the ones no row records. The note says they are not ones the row held at the base. It is still collected before the moving or not-current skip.
- The N aid computes `recorded()` before its early returns, so check gives the same notes as onboard in a first onboarding and with an unusable base profile. It no longer repeats `baseline.decisionNotes`, which the W3 gate prints. `checked` is the number of differences from the template now. It writes an empty key as `""`.
- `heldAtBase` reads and parses each base file once.

Check these fixes as hard as the rest, and do a full sweep: a finding round 1 did not raise is still a finding.

## Decided (not findings)
- All three are reports in this stage, in every mode: both checks are aids, the rows-of-the-base rule only changes what `recorded()` attributes and adds a note. Nothing here changes an exit code of plain `check` or `onboard`. N becomes a gate outside direct in a later package (W13).
- The exclusion set of the wiring aid is the one principle-agreed §2 item 3 writes; `sections[].document` is excluded as a role file. A link-only index that is no entry is reported unless the project lists it in `garden.exempt`.
- "Candidate source code" is a fixed table of common programming-language extensions (`SOURCE`). A language missing from it is a known limit of an aid, not a finding; say so only if the approach itself is wrong.
- `codeToDocs[].docs` is a list of paths, not globs (core/GUIDE.md: "mapping code globs to current documents"; the code-changed aid checks each with `p.has`). A glob there wires nothing.
- Any well-formed pin wires a description, whatever file it points at (anchor pins do not exist yet).
- N is worked out only with a usable base profile; a first onboarding, no base, or an unusable base profile only note. T is the template the current profile gives, on both sides.
- A row of the base is a current row paired with a base row by id (the same pairing as the W3 gate), whatever else changed in it; rewriting it is the W3 gate's to fail. It records only the lines its base row's landing held in the base tree, read the same way (the section must mention the id; a base row that was not active held nothing). This holds in a first onboarding too, for rows the base tree already had.
- Do not propose inferring more than the spec asks (where a line came from, whether two rows are "the same decision", whether a change is looser): W4 and W5 showed each such inference brings the next counterexample. Report a false positive of an aid as a limit instead.

## What to look for
- A new difference from the template, unrecorded, that the N aid misses; or one it names though a new active row records it.
- A row of the base that still records a line new in this batch (any landing form: another file, an anchor, a reference link, a changed landing, a row written twice); or a line it held at the base that it no longer records.
- The old-row note missing, said twice, or said where the spec says it should not be; onboard's `pending` disagreeing with the N aid on the same tree.
- The wiring aid naming a file the exclusion set or `descriptionDocs` leaves out, or missing a description that has neither a pin nor a mapping.
- A6: an invalid setting, a base that cannot be read, or a git error taken as absent or as a pass.
- The move of `actual` to `actualPath` changing what onboard compares; the import cycle check.mjs ↔ relaxations.mjs failing for some entry module.
- Messages, the W6 note or the onboarding guide saying something untrue.

List all findings in one pass.

## Severity and output
- P0: data loss or security.
- P1: wrong behaviour in ordinary use.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
