🥷 Review of w13-n-gate (docaxioms, W13 round 1): 0 P0/P1 findings, 2 P2 findings (status: implementation clean, minor test gaps; read-only review, no files edited).

Scope & What Was Checked

⚬ Read in full: research/design/w13-review1.md, research/design/modes-impl.md (W13 note and §0 criterion 4), research/design/balanced-agreed.md, research/design/principle-agreed.md, research/design/mode-agreed.md, src/check.mjs, src/floors.mjs, src/relaxations.mjs, src/baseline.mjs, src/onboard.mjs, bin/docaxioms.mjs, test/modes.test.mjs, test/by.test.mjs, test/wiring.test.mjs.
⚬ Verified clean:
  ⚬ src/check.mjs (N check): level is floorLevel ("gate" under balanced/delegated, "aid" under direct or invalid autonomy); comment states the guarantee scope of balanced-agreed.md §3 item 5; baseline.state === "none" now notes explicitly that which differences from the template are new was not worked out (--require-base fails via W8's BASES); first, unusable, and invalid-setting states (!notCompared(path), which includes autonomy, init.docs, decisions.file, core.dir) emit notes without failing; difference-unrecorded message accurately states owner-only for autonomy and balanced, and owner or delegated agent under delegated.
  ⚬ All level readers (bin/docaxioms.mjs exit code, --report, --strict-aids, --json; src/onboard.mjs failing; src/check.mjs levelOf / runCheck including error paths) handle floorLevel consistently.
  ⚬ test/by.test.mjs: pick(N, ["balanced", "delegated"].includes(profile.autonomy) ? "gate" : "aid") matches floorLevel across all tests (including invalid "delegatd").
⚬ Could not check: No git, build, or test commands were run per the review brief (working tree diff against main ccc5cea and runtime test execution were not run).

Findings

P2

1. P2 — test/modes.test.mjs:527 ("N recorded: by the owner in every mode; by the agent under the delegation only under delegated mode"): test name overstates coverage and test passes on pre-W13 code without saying so
  ⚬ What is wrong and evidence:
    1. The test name says "by the owner in every mode", but the loop only runs for (const mode of ["delegated", "balanced"]) and omits "direct".
    2. The test passes unchanged on pre-W13 code (when N was "aid") without a comment noting that: in the balanced + agent branch, it checks assert.deepEqual(agent.n.codes, ["difference-unrecorded"]) and agent.rules.codes, but never asserts failing(agent.results).includes(CHECKS.n) or agent.n.level === "gate". (Likewise, test/modes.test.mjs:556 passes on pre-W13 code as a guard against raising pending lines, with no inline comment noting that.)
  ⚬ Fix: Either include "direct" for the owner case or narrow the test title to "under balanced and delegated"; in the balanced + agent branch, assert assert.ok(failing(agent.results).includes(CHECKS.n)) so it fails on pre-W13 code.
2. P2 — test/modes.test.mjs:514-586 (W13 test group): uncovered input forms for N as a gate
  ⚬ What is wrong and evidence: The W13 tests do not cover:
    1. baseline.state === "unusable" under balanced/delegated (existing unusable-base test in test/modes.test.mjs checks budgets, coverage, core, code, version, not n).
    2. Invalid autonomy for n (existing invalid-autonomy test checks floors and mode/left, not that n is "aid" with codes: [] and notes autonomy is not valid).
    3. onboard's failing including N under balanced/delegated and excluding it under direct.
    4. Entering a mode (direct -> balanced) with a pre-existing base-pending difference (stays unraised) alongside a new unrecorded difference (fails N).
  ⚬ Fix: Extend the existing invalid-autonomy and unusable-base tests in test/modes.test.mjs to assert out.n, pass withOnboard: true in Test 1 to assert onboard.failing for N, and add a brief case for entering balanced from direct.

P1 or worse: 0
