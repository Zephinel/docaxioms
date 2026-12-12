# W16 `onboard` suggestions — Round 5 review

**Verdict: Two P2 findings. No P0 or P1 findings.**

## Findings

### P2 — A valid remote branch containing a Unicode line separator is silently ignored

`src/onboard.mjs:436`

Removing only the trailing LF correctly preserves ordinary trailing Unicode whitespace. However, the subsequent regular expression uses `.+` without the `s` flag. JavaScript’s dot excludes U+2028 and U+2029, both of which can occur in Git reference names.

For example, given `origin/trunk\u2028` as the recorded default branch and `origin/main` as the current base, the regular expression fails to match. `branch` becomes `undefined`, and no suggestion is returned.

This leaves a rare exception to the W16 rule at `research/design/modes-impl.md:167`.

**Fix:** Use the `s` flag on the reference-matching expression, or extract the branch using a literal prefix check and slicing. Add a regression case covering a trailing Unicode line separator and the original trailing non-breaking-space case.

### P2 — The missing-`core.dir` test cannot detect two suggestion steps running incorrectly

`test/suggestions.test.mjs:348–355`

The expanded assertion checks that all four suggestion codes are absent. The fixture creates only `src/a.mjs` before initialization.

It provides neither a nested `AGENTS.md` nor a replacement pair with a document linking to its original path. Consequently, `suggest-entries` and `link-to-replaced` would remain empty even if those steps incorrectly ran after producing their missing-`core.dir` notes.

The production guard at `src/onboard.mjs:587` correctly returns before running either step. This is a test coverage defect.

**Fix:** Add eligible entry and replacement-link candidates. Establish that both suggestions appear with a valid `core.dir`, then remove it and assert their absence alongside the four notes.

## Other changes checked

| Change | Static assessment |
|---|---|
| Exported `isPath` | Uses the same predicate as the profile’s `entries` validator. |
| Entry suggestions | Valid paths are offered together. Unrepresentable paths receive separate rename guidance without modifying their spelling. |
| Mixed entry fixture | Exact message assertions distinguish valid candidates, incorrect casing and a leading-space path. |
| Case-insensitive filesystem fixture | Checks actual filesystem and index preconditions before running the assertions. |
| Budget exemptions | The reordered and repeated exemption case has a positive control for a genuinely removed exemption. |
| W16 note | Documents the garden exemption result shape and the previously identified inference limits. |
| Exception containment | Both changed suggestion functions execute inside `advise()`’s exception boundary. I found no new exception escaping `onboard()` or advisory result entering `failing`. |

## Evidence and limits

I read the supplied working-tree implementations, relevant tests, W16 design note, both round 4 reports, locked axioms, README and supporting code needed to trace the changed behavior.

I did not edit files, run Git, build, execute tests or create temporary folders. I accepted the supplied branch and revision identity without independently verifying the diff. Git reference behavior, filesystem behavior and test outcomes remain unverified at runtime.

P1 or worse: 0