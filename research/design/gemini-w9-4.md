Scope and verification limits

⚬ Checked (read-only): research/design/w9-review4.md, research/design/dex-w9-record.md, research/design/dex-w9-outputs.md, research/design/modes-impl.md (W9 note), and src/governance.mjs (including line 195), alongside the code already verified in rounds 1–3 (src/check.mjs, src/decisions.mjs, src/floors.mjs, src/baseline.mjs, src/profile.mjs, bin/docaxioms.mjs, src/onboarding.md).
⚬ Verified:
  ⚬ All 13 newly added W2–W8 check rows are shown reported once in dex-w9-record.md and backed by dex-w9-outputs.md, and both dex-w9-record.md and modes-impl.md now match W9's acceptance unit without over-claiming exhaustive message coverage.
  ⚬ Point 6 accurately reflects src/governance.mjs:195 (moved treating core.dir and core.files as settings in a first onboarding), modes-impl.md W4's decision not to narrow sameBatch by setting, and the w4-first / w4-first-none excerpts.
  ⚬ dex-w9-outputs.md header accurately accounts for the non-commit-pin core files are the pinned version failures (w5-core-version and f7-dir), notes what is not excerpted (init-only replay 150 → 152 and the pre-W1 comparison), and drops the duplicate w7-floor6-md-unread block.
⚬ Could not check:
  ⚬ Full raw outputs in /Users/rexxin/Development/Dex-w9-probes and /Users/rexxin/Development/Dex-w9 (outside the connected folder), including the two non-excerpted runs (init-only replay 150 → 152 and 760a045 vs current comparison).
  ⚬ No git or shell commands were run.

Findings

No issues found against the stated review surface.

P1 or worse: 0
