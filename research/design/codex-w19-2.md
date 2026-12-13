# W19 review — round 2

**Verdict: changes required.** One P1, two P2s and one P3. Round 2 resolves the first round’s incorrect line 5 reporting. The remaining P1 concerns the precise ten-line limit.

## Findings

### P1 — The ten-line exemption now includes the line 5 heading

**`core/GUIDE.md:91,97`**

> Apart from what line 5 copies, it takes at most ten lines

Line 5 now explicitly copies the first line of the CLI output as well as its entries. Consequently, the exemption covers both.

`research/design/mode-agreed.md:61` and `research/design/modes-impl.md:202,204` exclude only line 5’s **entries** from the ten-line limit. `bin/docaxioms.mjs:209–213` distinguishes the heading from those entries.

For example, an agent could write ten lines of other material and copy the heading reporting `none`. That produces eleven lines with zero exempt entries. It complies with the GUIDE’s wording and exceeds the agreed limit.

This is a discrepancy in the written specification itself. Whether a tool enforces the limit is irrelevant to this finding.

**Fix:** Separate the counting rule from the plain-language exception.

> It takes at most ten lines, not counting the entries under line 5. Apart from what line 5 copies, use plain words, without terms the owner does not know.

Keep line 5’s instruction to include the first line.

### P2 — Hook completion and onboarding completion remain distinct triggers

**`src/onboarding.md:7,129–145`; `core/GUIDE.md:91`**

The GUIDE now correctly names completion of the move as the onboarding trigger. Step 8 says:

> Under balanced or delegated, once hooks are installed or refused, give this report as the acceptance sheet ...

But onboarding’s opening paragraph defines completion as resolving every step 7 line and having the owner check samples. Hook installation or refusal establishes neither condition.

An agent can therefore reach line 145 with hooks installed, no outstanding confirmation questions and the owner’s sample review still pending. Step 8 directs it to issue the sheet, although the GUIDE’s onboarding-completion trigger has not occurred.

The move to the end of step 8 resolves the original ordering problem with hook evidence. The remaining ambiguity concerns when to issue the completed onboarding sheet.

**Fix:** Tie the instruction to both conditions, preserving the independent trigger for questions requiring the owner.

> Under balanced or delegated, give the acceptance sheet described in “Accept a change” in `GUIDE.md` when the move is complete, after hooks are installed or refused. If a question needs the owner sooner, give the sheet for that question and say what still waits.

### P2 — The reference test still misses numbered references in the GUIDE itself

**`test/docaxioms.test.mjs:726–732`; `core/GUIDE.md:91,97,100`**

The recursive scan and case-insensitive match address two first-round weaknesses. The remaining predicate recognizes only:

```js
/line (\d+) of the acceptance sheet/gi
```

The GUIDE itself now contains several shorter references, including:

- `what line 5 copies` at line 91.
- `prints for line 5` at line 97.
- `prints for line 5` at line 100.

Changing the direct-mode instruction at line 100 to `prints for line 7` would leave both tests passing by inspection. It would direct the agent to output that does not exist.

The first test checks the presence of `docaxioms onboard` in the fifth item, so it would also miss a change from `prints for line 5` to `prints for line 7` within that item.

The test name and the implementation record at `research/design/modes-impl.md:204` claim broader coverage than the predicate provides.

**Fix:** Retain the recursive scan for the canonical phrase and add focused assertions for the GUIDE’s shorter references, particularly the fifth item and the direct-mode instruction. Alternatively, narrow the claimed coverage and explicitly test the two output destinations.

### P3 — Source comments can satisfy the reference-presence assertion

**`test/docaxioms.test.mjs:730–731`; `bin/docaxioms.mjs:208,248`**

The test requires at least one reference each to lines 3 and 5. Both requirements can be satisfied by comments in `bin/docaxioms.mjs` alone.

Removing the user-facing line 3 reference from onboarding would therefore leave the presence assertion satisfied. The same applies to removing the line 5 wording from the printed CLI headings while retaining the comments.

The bounds check still works for recognized references. The presence assertion gives weaker protection than its selected numbers suggest.

**Fix:** Check for line 3 specifically in `src/onboarding.md` and line 5 in the CLI’s printed output strings. Keep the package-wide bounds scan separately.

## Specification coverage

| Requirement | Assessment |
|---|---|
| Sheet only under balanced and delegated | Matches `GUIDE.md:91,100`. |
| Four occasions, and only those occasions | All four appear. Onboarding timing remains ambiguous as described above. |
| Six numbered lines | Matches `GUIDE.md:93–98`. |
| Plain language outside copied output | Matches. |
| At most ten lines excluding line 5 entries | P1 above. |
| Conversation and same-day log | Matches. |
| Line 1 — delivered items | Matches. |
| Line 2 — where the owner should try the result | Matches. |
| Line 3 — unverified work and uninstalled hooks | Matches. Step 8 includes the refusal and reasons. |
| Line 4 — noticeable agent decisions, maximum three | Matches. |
| Line 5 — complete changed-check output | Matches both comparison branches, including the heading. |
| Line 6 — owner decisions, maximum three, default answers, `none` | Matches. |
| Audit disagreement | `GARDEN.md:18` correctly sends it to line 6. |
| Direct-mode alternative | Matches. Technical logging and the complete line 5 output remain required. |
| Delivery preserves the plan item and research | Matches `GUIDE.md:64`. |
| Acceptance or withdrawal clears outstanding state and records the outcome | Matches `GUIDE.md:65`. |
| Silence or another request does not constitute acceptance | Matches. |
| Two or three outstanding items prompt one question at the end | Matches `GUIDE.md:65,100`. |
| Three responses when the owner says the result is wrong | Matches `GUIDE.md:66`. |
| Direct one-step acceptance and ordinary upkeep exemption | Matches `GUIDE.md:46,64–65`. |
| Existing second-level headings and core naming restrictions | No violation identified in the reviewed additions. |

I would leave the ask-once sentence at `GUIDE.md:100` as written. Its reference to ending the sheet is sufficiently scoped by the preceding definition and the immediately following direct-mode exclusion. The table independently carries the general ask-once rule.

## Round 1 closure

| Previous issue | Round 2 assessment |
|---|---|
| Pending confirmations incorrectly equated with line 5 | Resolved. |
| `unknown` potentially reported as `none` | Resolved. |
| Missing-base qualification potentially omitted | Resolved. |
| Direct reporting limited to pending confirmations | Resolved. |
| Hook refusal learned after issuing the sheet | Resolved. |
| Onboarding completion trigger | Partially resolved. |
| Audit discrepancy lacks a destination | Resolved. |
| Missing exclusivity of the four occasions | Resolved. |
| Line 3 wording | Resolved. |
| Case-sensitive and incomplete directory scan | Resolved. |
| Reference scan covers every numbered reference | Partially resolved. |
| First test accepts a negated mode phrase | Resolved. |

The important line 5 correction holds against the actual implementation. `src/onboard.mjs:516–526` includes pending entries and new differences with a usable base, or pending entries and effective agent-recorded lines without one. The CLI preserves the comparison qualification and distinguishes an unknown result from an empty result. The new GUIDE wording carries those distinctions into both reporting modes.

## Test assessment

| Test | What it establishes | Would fail on main? |
|---|---|---|
| `test/docaxioms.test.mjs:716–724` | An introductory paragraph with the specified opening mode clause, immediately followed by an ordered list starting at 1 with six items, and selected content at positions 3, 5 and 6. | **Yes, by inspection.** The shared helper fails at line 710 because main lacks the defining paragraph. |
| `test/docaxioms.test.mjs:726–733` | Recognized canonical references include 3 and 5 and fall within the defined list’s bounds. The coverage limitations are described above. | **Yes, by inspection.** It fails at the same shared helper. The reference-bounds predicate itself is not what distinguishes main. |

Neither test establishes compliance of an agent-produced sheet with the reporting rules. That is consistent with the stated W19 scope.

## Verification boundary

I read the locked axioms, README, both round 1 reports, the relevant agreed designs and implementation record, the GUIDE delivery and acceptance sections, GARDEN, onboarding steps 7–8, the CLI output branches, `changedChecks`, both new tests, the core naming restriction test, and existing line 5 regression examples in `test/upkeep.test.mjs`.

I did not edit files, run Git, build, execute tests or create temporary folders. I relied on the supplied branch, baseline and working-tree description. I could not independently establish commit identity, the exact diff, test execution results or rendered Markdown behaviour. The test outcomes and regression examples above are static deductions.

P1 or worse: 1