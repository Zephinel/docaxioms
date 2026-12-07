Scope and verification limits

⚬ Checked (read-only): research/design/w9-review3.md, research/design/dex-w9-record.md, research/design/dex-w9-outputs.md, research/design/modes-impl.md (W9 note), src/check.mjs, src/decisions.mjs, src/floors.mjs, src/governance.mjs, src/baseline.mjs, src/profile.mjs, bin/docaxioms.mjs, and src/onboarding.md.
⚬ Verified against code and excerpts:
  ⚬ All finding codes across the 13 new check rows (W3–W8), the W6 old-row note, all four governance report sections (including first-onboarding template + sameBatch + note and invalid-setting note), and --require-base cases (w8-missing, w8-bad-codetodocs, w8-noorigin-require, w8-shallow, w8-deepened, w8-noorigin) are either shown in dex-w9-outputs.md or explicitly named with their reasons in dex-w9-record.md:57 (decision-status-moved, the unreachable empty/missing-status message, and the shallow-clone unsure merge-base branch held by test/require-base.test.mjs).
  ⚬ All six owner points in dex-w9-record.md match the implementation and probe excerpts, including point 6 (src/governance.mjs:191-203 and w4-first / w4-first-none in dex-w9-outputs.md), point 5 (src/profile.mjs ignore: "files" accepting glob syntax as path segments), and point 1's changelog-out counts.
⚬ Could not check:
  ⚬ Full raw outputs in /Users/rexxin/Development/Dex-w9-probes and /Users/rexxin/Development/Dex-w9 (outside the connected folder), as well as the 760a045 comparison run and init-only replay (150 → 152).
  ⚬ No git or shell commands were run.

Findings

No issues found against the stated review surface.

P1 or worse: 0
