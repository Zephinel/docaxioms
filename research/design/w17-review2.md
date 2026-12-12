# Review brief: W17, the core, the templates and the onboarding guide for the three modes (docaxioms, branch w17-core-wording, round 2)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w17-core-wording on top of main b443beb; the working tree is the commit and will not change while you read. The change is `git diff main`: core/GUIDE.md, core/GARDEN.md, templates/AGENTS.md, templates/docs/decisions.md, templates/docs/README.md, docs/decisions.md (lead sentence, By column in the header, AD-16's status), src/onboarding.md, research/迭代方案.md (the `#confirmed` paragraph), package.json and package-lock.json (version), test/docaxioms.test.mjs (four tests).

This package is text only: what the core and the templates say about the three modes, written as one owner decision. The owner approves the final wording after the reviews; the decision row (AD-24) is added then, so its absence is not a finding.

Spec: the W17 paragraph of research/design/modes-impl.md, and what it points to: research/design/mode-agreed.md §0–§2, §4 (garden), §6; research/design/balanced-agreed.md §1, §2, §3, §5 (the onboarding-guide item); research/design/principle-agreed.md §2 items 1, 2, 4, 5, 6, 7, 12 and §3. Item 10 of "待决定" in research/迭代方案.md section 三. What the tool does now (W10–W16) is in src/ (check.mjs, authority.mjs, floors.mjs, relaxations.mjs, profile.mjs); the GUIDE must not say something the rules contradict.

## Decided (not findings)
- Owner, 2026-12-12: a delivered item ends its plan item with `(delivered <date>)` and keeps its research, and the stage card's "Not verified" says what the owner is to try; on acceptance the item is deleted, the research retired, the card line cleared, and the log says the owner accepted it. The `Garden:` line is `Garden: <what was audited>; <number> findings; by <who>` in that day's log entry.
- AD-18: new core text goes into the existing second-level sections; no new second-level title. The core names no tool, platform, decision number, or the word "git" (test "the core holds none of the listed names" in test/check.test.mjs); so the GUIDE says "version control".
- Out of this package: the six-line acceptance sheet (W19), hooks (W18), printing the must-ask list once and the garden/log aids in the tool (W15). The GUIDE states the rules as norms; it need not say which of them a tool checks yet. README is at its size budget (7999 of 8000 characters) and gets no mode text here.
- This repository's docaxioms.json does not change (it stays direct).

## Round 1 and what changed
Round-1 records: research/design/codex-w17-1.md (8 P1) and research/design/pi-w17-1.md (4 P1). The findings were grouped by cause and each cause fixed once (`git diff 43820ab b5d9e70` shows only this round's change):
- Who confirms a looser setting, stated once by mode in the GUIDE's "Which document owns what" (direct and balanced: the owner; delegated: also the agent within its delegation, never past a floor), and the onboarding guide's step 7 follows it; the template entry no longer says "record only what the owner decided".
- The By rules' scope (base or current mode balanced or delegated, also in the change that leaves one) is a paragraph of its own; superseding (`<id>` new in the change, an owner row only by an owner row) and withdrawing (`withdrawn (<when>, by owner: <why>)`; an agent row only while its delegation is in force) are in their rows; under balanced an agent row's landing holds no allow block.
- Entering or moving between balanced and delegated takes the line for the new mode; leaving for direct takes no line; the value counts at once; looser settings the agent confirmed go back to pending, reported and not failed.
- The floors are a numbered list of eight, as src/floors.mjs holds them, with the first onboarding (template; floor 6 reported) and direct (aids and the governance report) stated; `check --require-base` is named for continuous integration.
- Onboarding: what fails under which mode, the delegated agent's own confirmations, the size-cap example as a floor outside direct, the mode paragraph split into three cases, the first-onboarding sentence by mode.
- Delivery: what was not run goes on the card; an accepted or dropped item logs which; direct self-verification and upkeep needing no delivery.
- Garden: the due rule, its fallback without a log or commits, and reasons to consider it are separated; the read-only session does steps 1–5, the working session 6–7. The GUIDE bullet now points to GARDEN.md for these.
- "Owner" for a document is now "the document that owns it"; tests: both mode lines written, both tables parsed by width and header, the entry's instruction asserted.

## Decided after round 1 (not findings)
- AD-16's status names AD-20, a row the base has, as the W17 paragraph says. This repository is direct, so the supersede rule does not apply; it stays.
- The review records research/design/*-w17-*.md are part of the branch.

## What to look for
- Each item of the W17 paragraph: is it written, in the place the spec names, and does it say what the agreed designs say? Anything said that the designs or the code contradict (the floors list against src/floors.mjs and the check names in src/check.mjs; who confirms what under each mode; when N fails; the allow line for a mode).
- A sentence a cold-start agent would misread: a rule that reads as applying in direct when it is only for balanced/delegated, or the reverse; "owner" used for the agent; a term used before it is defined.
- The five wording places and both table headers; the template entry's conditional; the onboarding guide: the first `docaxioms-allow` block is still the first and one line, the mode paragraph matches balanced-agreed §5, step 7 says correctly what fails under which mode.
- The AD-16 status and the `#confirmed` edit against the W17 paragraph (only the tightening clause changes, plus two sentences).
- The four tests: does each hold what its name says, and would it fail on main?
- Plain English and length: a sentence that could be shorter without losing a rule.

Check the round-1 findings are fixed without new problems, then sweep the whole change again. List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, or a wrong statement of a rule.
- P2: unclear or incomplete in a way a reader could act wrongly on.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
