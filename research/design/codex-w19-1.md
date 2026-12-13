# W19 review — round 1

**Verdict: changes required.** One P1 and four P2 findings. The main defect is that the onboarding instructions can produce an incomplete acceptance sheet even when the CLI computes the correct result.

## Findings

### P1 — Step 8 identifies pending confirmations as the complete line 5

**`src/onboarding.md:136`**, also `research/design/modes-impl.md:204`

> the lines of step 7 that wait are its line 5.

The pending lines are only part of line 5.

- With a usable base profile, `src/onboard.mjs:518–523` also includes new differences from the template, including differences already recorded by a decision.
- Without one, `src/onboard.mjs:525–526` also includes effective agent-recorded lines.
- `bin/docaxioms.mjs:198–213` prints the pending confirmations and line 5 separately.

There are concrete examples in `test/upkeep.test.mjs:219–224` and `:232–241`. In the former, the recorded value of 80 belongs on line 5 despite being absent from pending. In the latter, the agent-recorded setting belongs on line 5 alongside pending.

An agent following step 8 can omit precisely the changes the owner is meant to see. With no pending confirmations, it could report “none” despite an agent-recorded change.

**Fix:** Point step 8 directly to the complete CLI output and correct the implementation record accordingly.

> Under balanced or delegated, give this report as the acceptance sheet described in “Accept a change” in `GUIDE.md`. For line 5, use the full “checks loosened or changed” output of `docaxioms onboard`, including any lines already recorded.

### P2 — Line 5 leaves unknown results and missing-base disclosure ambiguous

**`core/GUIDE.md:97`**

> Which checks were loosened or changed: the lines `docaxioms onboard` prints for line 5, or "none".

The CLI distinguishes three outcomes that matter to the owner:

- A successful comparison with no entries.
- A result obtained without comparing a base profile.
- An unknown result because the calculation could not run.

`bin/docaxioms.mjs:209–213` prints those distinctions in the heading. Copying only the individual entries loses the missing-base qualification. When the result is unknown, there are no individual entries to copy.

This is reachable even when the pending calculation succeeded, as illustrated by `test/upkeep.test.mjs:498–508`.

The GUIDE can be read correctly by treating the heading as part of the output, so I would keep this at P2. The ambiguity is consequential enough to remove.

**Fix:** State explicitly that the outcome and qualification travel with the entries.

> Which checks were loosened or changed: copy the entries `docaxioms onboard` gives for line 5. Say when no base profile was compared. Keep “unknown” if it could not tell; write “none” only when it reports none.

### P2 — The onboarding trigger is broader than the agreed completion trigger

**`core/GUIDE.md:91`**, `src/onboarding.md:136`

The agreed trigger in `research/design/mode-agreed.md:61` is completion of onboarding (`接入完成`). The GUIDE instead says:

> when a move to docaxioms is reported

`src/onboarding.md:7` explicitly distinguishes mechanical success from completion. The move can still be waiting for confirmations or the owner's sample review. Step 8 itself asks for outstanding lines and samples to check.

A cold-start agent can therefore treat any onboarding status report as an occasion for a fresh sheet, even when no separate must-ask question has arisen. The text also leaves unclear whether the report represents completed onboarding.

**Fix:** Tie the ordinary onboarding trigger to completion and retain the independent must-ask trigger. Explicitly distinguish any earlier report requesting owner action from a declaration that the move is complete.

### P2 — The reporting order can leave hook refusal out of an already-issued sheet

**`src/onboarding.md:136–144`**

Step 8 tells the agent to give the acceptance sheet, then says:

> Then make the check run by itself

The hook installation instructions follow. Only after attempting installation can the agent know whether hooks were refused and obtain the reasons that line 144 requires on line 3.

Following the written sequence literally produces an initial sheet before the required evidence exists. There is no instruction to complete or update both the conversation copy and the day's log entry afterward.

The destination itself is correct. `core/GUIDE.md:95` and `bin/docaxioms.mjs:247–251` agree on what belongs there.

**Fix:** Move the instruction to give the completed sheet after the hook instructions, or explicitly require the hook result to be obtained before finalizing the sheet. Preserve the existing direct-mode consent and logging rules.

### P2 — The numbered-reference test misses a reference introduced by W19 itself

**`test/docaxioms.test.mjs:726–731`**

The test claims to cover every numbered reference in the package. Its regular expression recognizes only:

```js
/line (\d+) of the acceptance sheet/g
```

The new wording in `src/onboarding.md:136` uses **“its line 5”**. Changing that to “its line 7” would leave both tests passing by inspection.

There are two additional coverage weaknesses:

- The scan accepts source comments as evidence. The comment at `bin/docaxioms.mjs:248` can satisfy the line 3 presence assertion even if the user-facing onboarding reference disappears.
- The file list omits other shipped templates under `templates/`, although `package.json` includes that directory.

The test does enforce bounds for the exact phrase it recognizes. Its name and the implementation record claim wider coverage.

**Fix:** Use one canonical numbered-reference form at the user-facing locations, assert the expected references in those locations individually, and scan all shipped textual locations covered by the test's claim. Alternatively, narrow its name and record to the actual predicate and add focused assertions for the onboarding and CLI references.

## Specification coverage

| Requirement | Result |
|---|---|
| Balanced and delegated only | Matches. GUIDE:91,100 explicitly separates direct. |
| Onboarding completion, delivery, must-ask questions, audit contradictions | All four appear. The onboarding timing needs clarification. |
| Six numbered lines | Matches. GUIDE:93–98. |
| Plain language, at most ten lines excluding line 5 entries | Matches. GUIDE:91. |
| Lines 4 and 6 limited to three | Matches. GUIDE:96,98. |
| Default answer for each line 6 decision | Matches. |
| “None” for empty lines 5 and 6 | Present. Unknown results need clarification. |
| Conversation and same-day log | Matches. GUIDE:91. |
| Hook refusal and reasons on line 3 | Correct destination. Step 8 has an ordering problem. |
| Changed checks on line 5 | GUIDE points to the right CLI output. Step 8 incorrectly narrows it. |
| Delivery preserves plan item and research | Matches. GUIDE:64. |
| Acceptance or withdrawal clears outstanding state and records the outcome | Matches. GUIDE:65. |
| Silence or another request does not constitute acceptance | Matches. GUIDE:65. |
| Two or three outstanding items prompt one question at the sheet's end | Matches. GUIDE:65,100. |
| Three responses to an incorrect delivery | Matches. GUIDE:66 covers implementation defects, missed intent and overturned requirements. |
| Direct one-step acceptance and ordinary upkeep exemption | Matches. GUIDE:46,64–65. |
| Direct retains technical logging and confirmation reporting | Matches the stated direct-mode distinction. GUIDE:100 leaves the existing tool output intact. |
| Audit contradiction links to the sheet | Matches. GARDEN:12,18,30–32 retain the read-only audit and working-session distinction. |
| Existing second-level headings preserved | The new definition is inside the existing “Accept a change” section. |

I found no additional contradiction between the new sheet and W17's delivery-state rules. I would leave the owner-approved delivery row and `(delivered <date>)` form alone.

## Test assessment

| Test | What it actually holds | Would fail on main? |
|---|---|---|
| `test/docaxioms.test.mjs:716–724` | A matching introductory paragraph, immediately followed by an ordered list starting at 1 with six items, the mode phrase, and the selected keywords at positions 3, 5 and 6. It does not enforce the whole reporting contract. | **Yes, by inspection**, assuming the supplied main description. The shared helper fails at line 710 because main lacks the defining paragraph. |
| `test/docaxioms.test.mjs:726–731` | The recognized literal references include 3 and 5 and fall within the list length. Coverage is incomplete as described above. | **Yes, by inspection**, for the same missing-paragraph assertion. The bounds assertion itself is not what distinguishes main. |

Neither test establishes that an agent will produce a compliant sheet at runtime. That is consistent with the explicit scope of W19 and is not a separate finding.

## Verification boundary

I read the locked axioms, README, relevant design and implementation records, the GUIDE and GARDEN passages, onboarding instructions, CLI output, `changedChecks` implementation, both new tests, and the existing line 5 test examples.

I did not edit repository files, run Git, build, execute tests, or create temporary folders. I relied on the supplied branch, baseline and working-tree description. The baseline failures and regression examples above are static deductions, not executed results.

P1 or worse: 1