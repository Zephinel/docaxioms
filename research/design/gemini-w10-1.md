Read-only static review of W10 (autonomy key) — no P0 or P1 issues found; two minor P2 test-tightening items below.

Checked: research/design/w10-review1.md, the W10 paragraph in research/design/modes-impl.md, mode-agreed §8 profile, balanced-agreed §1 item 1, principle-agreed; src/profile.mjs, src/relaxations.mjs, src/governance.mjs, src/check.mjs, src/onboard.mjs, src/floors.mjs, src/baseline.mjs, templates/docaxioms.json, bin/docaxioms.mjs, src/index.mjs; the three new tests; a grep of every reader of SCHEMA, invalidSettings, notCompared, differences and autonomy.

Could not check: git, the test suite and the CLI were not run.

1. P2 — test/governance.test.mjs:86,88: the assertions strip `path` from the lines, though `made()` already strips it before returning, so a leak of `path` would be masked. Fix: assert on `.lines` directly.
2. P2 — test/onboard.test.mjs:393-395: the invalid-autonomy case checks the message but not that `pending` and `recorded` are null; were autonomy added to `notCompared()`, onboard would report `pending: []` and the test would still pass. Fix: assert `[out.pending, out.recorded]` is `[null, null]`.

P1 or worse: 0
