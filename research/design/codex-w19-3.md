# W19 review — round 3

**Verdict: No P1 or worse. One P2 and one P3 remain.** The ten-line limit now matches the specification. The onboarding trigger, audit-session responsibility and native-path handling are resolved.

## Findings

### P2 — The replacement instruction has two possible lists

**`src/onboarding.md:129–145`**

> Under balanced or delegated, once hooks are installed or refused, give the acceptance sheet that "Accept a change" in `GUIDE.md` describes in place of this list.

Step 8 contains two four-bullet lists.

- Lines 131–134 describe the report to the owner.
- Lines 140–143 describe the hook procedure.

“This list” immediately follows the hook procedure. The intended referent is the earlier report.

There is also an ordering problem. Line 129 unconditionally instructs the agent to give the owner the four-bullet report. Line 136 begins with “Then”, directing the agent to configure automatic checks afterwards. An agent following the instructions sequentially can give the original report before reaching the sentence that replaces it.

Round 3 removes the implication that the four bullets constitute the six-line sheet. The remaining ambiguity can still produce two reports.

**Fix:** Scope the first list at its introduction, and remove the ambiguous reference at the end.

At line 129:

> Under direct, give the owner the following report. (A6)

At line 145:

> Under balanced or delegated, once hooks are installed or refused, give the acceptance sheet that "Accept a change" in `GUIDE.md` describes. (A0)

Keep the existing line 3 instruction at line 142.

### P3 — The reference test’s name still slightly overstates its file scope

**`test/docaxioms.test.mjs:726–730`**

The new test name says:

> each "line N of the acceptance sheet" in the package's files names a line the guide defines

The implementation reads `README.md` and files recursively under `bin`, `core`, `src` and `templates`. The package also contains `LICENSE`, explicitly listed in `package.json`, and the package manifest itself.

Neither currently contains a relevant reference. The implementation record at `research/design/modes-impl.md:204` correctly enumerates the scanned locations. The discrepancy is confined to the test name.

**Fix:** Match the name to the documented scope.

> each "line N of the acceptance sheet" in the README and under bin, core, src and templates names a line the guide defines

No additional assertions are necessary for that claim.

## Round 2 closure

| Round 2 finding | Round 3 assessment |
|---|---|
| Codex P1 / Pi P3 — ten-line exemption includes the heading | **Resolved.** |
| Both P2 — onboarding completion trigger | **Resolved.** |
| Pi P2 — four-bullet report confused with the sheet | **Partially resolved.** Remaining P2 above. |
| Pi P2 — read-only audit session responsible for the sheet | **Resolved.** |
| Pi P2 — Windows native paths converted back into URLs | **Resolved by inspection.** |
| Codex P2 / Pi P3 — reference test claims broader coverage than its predicate | **Resolved for reference syntax.** Minor file-scope wording remains. |
| Codex P3 / Pi P3 — comments satisfy presence assertions | **Accurately documented limitation.** |
| Pi P3 — implementation record incomplete | **Resolved for the current implementation and test boundaries.** |

### Ten-line limit

`core/GUIDE.md:91,97` now distinguishes the counting rule from the plain-language exception.

The copied heading counts towards ten lines. Only entries beneath it are exempt. With zero entries, ten other lines plus the heading would exceed the limit. The round 2 counterexample is therefore closed.

This agrees with `research/design/mode-agreed.md:61` and `research/design/modes-impl.md:202,204`.

### Onboarding trigger

`core/GUIDE.md:91` now places the occasion when the agent has done its part of the move.

That is consistent with `src/onboarding.md:7`, which reserves completion of the whole move for the resolution of outstanding confirmations and the owner's sample checks. The owner can receive the sheet and act on line 2 while the move still waits for them.

The independent occasion for questions requiring the owner also remains intact.

### Audit responsibility

`core/GARDEN.md:12,18,30–32` now gives the working session responsibility for reporting the discrepancy on line 6. The audit session can remain read-only and produce its drift report.

`core/GUIDE.md:98` remains the authoritative definition of line 6, including its maximum of three decisions and default answers. Repeating those limits in GARDEN is unnecessary.

### Reference test

`test/docaxioms.test.mjs:728–730` converts the README URL to a native path and reads enumerated files directly by their native paths. The previous reconstruction of a URL from an absolute native path is gone.

The case-insensitive expression, recursive enumeration, presence assertions and bounds assertion agree with the implementation record. The current recognized references point to lines 3, 5 and 6, all defined by the GUIDE.

The record explicitly acknowledges that alternative phrasings and the distinction between comments and user-facing references are outside the test's predicate. I would not reopen those coverage requests.

## Other checks

I found no new conflict with the two-stage delivery rules in `research/design/mode-agreed.md` §6 or `core/GUIDE.md:64–66,100`.

The changed core wording introduces no prohibited name under `test/check.test.mjs:892–897`.

I also checked the line 5 output against `bin/docaxioms.mjs:208–213` and `src/onboard.mjs:512–526`. The revised counting rule preserves the complete copied output, including the heading and its comparison qualification. The earlier correction distinguishing pending confirmations from changed checks remains intact.

I have not reopened the explicitly declined P3 proposals concerning a fresh invocation, the W15 trailer, duplicated line 6 limits or additional first-test assertions.

## Verification boundary

I read the locked axioms, README, both round 2 reports, the preceding review brief, the W19 specification and implementation record, the relevant GUIDE and GARDEN passages, onboarding steps 7–8, the CLI output and changed-check implementation, both acceptance-sheet tests, the core naming restriction and the package manifest.

I did not edit files, run Git, build, execute tests or create temporary folders. I relied on the supplied branch, working-tree description and round 3 change list. I could not independently establish commit identity, the exact last-commit diff, actual test results, Windows execution or rendered Markdown behaviour. The test and portability assessments are static deductions.

P1 or worse: 0