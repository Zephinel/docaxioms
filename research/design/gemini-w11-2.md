Scope checked and limits

Checked by reading the working tree on w11-by-column (commit 4ca2456; no git, build, or test commands run):

⚬ Specs: research/design/w11-review2.md, research/design/modes-impl.md, research/design/mode-agreed.md, research/design/balanced-agreed.md, research/design/principle-agreed.md.
⚬ Source: src/authority.mjs, src/decisions.mjs, src/relaxations.mjs, src/check.mjs (recordedIn, W3 guard, W11 checks, N), and src/onboard.mjs.
⚬ Tests: test/by.test.mjs and test/rewrite.test.mjs.

Could not check: git diff main directly and runtime test execution.

Round 1 verification

All six round-1 P1 fixes and the P2/P3 fixes are in place and sound except for one edge case noted below (Finding 1):

⚬ src/authority.mjs:119-141: supersededBy() restricts extraction to superseded and partly statuses (ignoring withdrawn (...) reasons); kept subtracts prior partial superseders only when both sides are partly superseded; newly added landed rows with explicit By: owner are checked for decision-superseded-unowned.
⚬ src/relaxations.mjs:225-226: records() adds !modeLine(key) to the agent branch, so agent rows never record autonomy lines.
⚬ src/decisions.mjs:75-78,181: byTexts(cells, md) appends definitionsOf(md) and slices tree.children.slice(0, cells.length), resolving reference links and footnotes in By.
⚬ src/authority.mjs:73-75,90-95,140: leaving delegation (mode === "direct") gives accurate messages without asking for {"set":"autonomy","now":"direct"}.
⚬ src/authority.mjs:25,98, src/check.mjs:397-405,928, src/relaxations.mjs:228-235,263-265, test/rewrite.test.mjs:78, and test/by.test.mjs: all verified.

Findings

P2 — src/authority.mjs:61-70 — Invalid autonomy is bypassed by the early return when baseMode is direct or unknown

What is wrong: byRules() evaluates const mode = p.profile.autonomy ?? "direct" and runs the scope early return (if (!DELEGATING.has(mode) && !DELEGATING.has(baseMode))) on lines 64–66 before checking invalidSettings on lines 68–69. When docaxioms.json has an invalid autonomy value (e.g., "autonomy": "delegatd"), usableProfile() drops it so mode becomes "direct":

⚬ If baseMode === "direct", byRules() returns none([...notes]) with no note that autonomy is invalid.
⚬ If baseMode === undefined (no base or unusable base profile), line 65 emits the base's mode is not known ..., and the current one is direct, so the By rules of balanced and delegated mode did not run, misreporting an invalid autonomy as direct.
  (profile-invalid still fails the check, so this does not bypass a gate.)
  Fix: Check p.unknown(["autonomy"]).length before the scope early return on line 64 and return none([...notes, "autonomy is not valid, so the By rules were not checked"]) when it is non-empty.

P3 — src/check.mjs:1207 and src/relaxations.mjs:241 — Unrecorded-line guidance suggests an agent row even for autonomy lines

What is wrong: Both difference-unrecorded (src/check.mjs:1207) and the old-row note (src/relaxations.mjs:241) unconditionally say (By: owner; under delegated mode, a row of the agent under the delegation records it too). When the unrecorded line is {"set":"autonomy",…}, an agent row cannot record it (recorded() rejects mode lines from agent rows and byRules() fails with decision-mode-unowned).
Fix: Omit the ; under delegated mode, a row of the agent under the delegation records it too parenthetical when the unrecorded line is a mode line (one.set === "autonomy", or when every line in left is a mode line).

P1 or worse: 0
