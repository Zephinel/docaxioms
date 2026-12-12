# Review brief: W17, the core, the templates and the onboarding guide for the three modes (docaxioms, branch w17-core-wording, round 5, narrow)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w17-core-wording on top of main b443beb; the working tree is the commit and will not change while you read. The change is `git diff main`: core/GUIDE.md, core/GARDEN.md, templates/AGENTS.md, templates/docs/decisions.md, templates/docs/README.md, docs/decisions.md (lead sentence, By column in the header, AD-16's status), src/onboarding.md, research/迭代方案.md (the `#confirmed` paragraph), package.json and package-lock.json (version), test/docaxioms.test.mjs (four tests).

This package is text only: what the core and the templates say about the three modes, written as one owner decision. The owner approves the final wording after the reviews; the decision row (AD-24) is added then, so its absence is not a finding.

Spec: the W17 paragraph of research/design/modes-impl.md, and what it points to: research/design/mode-agreed.md §0–§2, §4 (garden), §6; research/design/balanced-agreed.md §1, §2, §3, §5 (the onboarding-guide item); research/design/principle-agreed.md §2 items 1, 2, 4, 5, 6, 7, 12 and §3. Item 10 of "待决定" in research/迭代方案.md section 三. What the tool does now (W10–W16) is in src/ (check.mjs, authority.mjs, floors.mjs, relaxations.mjs, profile.mjs); the GUIDE must not say something the rules contradict.

## Decided (not findings)
- Owner, 2026-12-12: a delivered item ends its plan item with `(delivered <date>)` and keeps its research, and the stage card's "Not verified" says what the owner is to try; on acceptance the item is deleted, the research retired, the card line cleared, and the log says the owner accepted it. The `Garden:` line is `Garden: <what was audited>; <number> findings; by <who>` in that day's log entry.
- AD-18: new core text goes into the existing second-level sections; no new second-level title. The core names no tool, platform, decision number, or the word "git" (test "the core holds none of the listed names" in test/check.test.mjs); so the GUIDE says "version control".
- Out of this package: the six-line acceptance sheet (W19), hooks (W18), printing the must-ask list once and the garden/log aids in the tool (W15). The GUIDE states the rules as norms; it need not say which of them a tool checks yet. README is at its size budget (7999 of 8000 characters) and gets no mode text here.
- This repository's docaxioms.json does not change (it stays direct).
- AD-16's status names AD-20, a row the base has, as the W17 paragraph says; this repository is direct, so the supersede rule does not apply.
- The review records research/design/*-w17-*.md are part of the branch.

## This round: round 4's change only
Records: research/design/{codex,pi}-w17-{1,2,3,4}.md. Round 4: codex 1 P1 (the base's definition), Pi 0 P1; all of both reports fixed in `git diff 43a2675 5f43132`:
- The base is the latest common ancestor of the current work and what `history.base` names.
- A change that leaves a mode writes `owner` in the rows it adds; a base row whose status or landing alone changes keeps its By, `agent (<id>)` too (GUIDE and template).
- The overturn cell: a moved passage changes the link target; a wholly superseded row whose passage is gone may write `-`; a partly superseded row keeps a landing that names its id.
- GARDEN: due when one check reports findings for 3 or more `codeToDocs` mappings.
- Wording: N's sentence split; the floor grouping sentence; the same-change rule as a condition, `gonePaths` excepted, and "separate changes" means the base holds the first before the second begins; onboarding's first-onboarding sentence and its CI sentence.

Review only this change and what it touches. A finding in text that rounds 1–4 already reviewed and this round did not change is not in scope unless this change made it wrong.

## Design scale (set for this round from the owner's standing review rules; not findings)
- The guide states each rule so that a reader who follows it does not break the check and is not told something false about what holds. It does not restate every edge of each check's predicate: each check's message names exactly what it compared. A sentence that is stricter than the check (forbids something the check lets through) is not a P1; only one that would let a reader do what the check fails, or claim a guarantee that does not hold, is. Do not ask for more predicate detail in the guide than that.
- Prior rounds' accepted points stay accepted; do not reopen them.

## What to look for
- Each item of the W17 paragraph: is it written, in the place the spec names, and does it say what the agreed designs say? Anything said that the designs or the code contradict (the floors list against src/floors.mjs and the check names in src/check.mjs; who confirms what under each mode; when N fails; the allow line for a mode).
- A sentence a cold-start agent would misread: a rule that reads as applying in direct when it is only for balanced/delegated, or the reverse; "owner" used for the agent; a term used before it is defined.
- The five wording places and both table headers; the template entry's conditional; the onboarding guide: the first `docaxioms-allow` block is still the first and one line, the mode paragraph matches balanced-agreed §5, step 7 says correctly what fails under which mode.
- The AD-16 status and the `#confirmed` edit against the W17 paragraph (only the tightening clause changes, plus two sentences).
- The four tests: does each hold what its name says, and would it fail on main?
- Plain English and length: a sentence that could be shorter without losing a rule.

Check the round-4 findings are fixed without new problems, under the design scale. List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, or a wrong statement of a rule.
- P2: unclear or incomplete in a way a reader could act wrongly on.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
