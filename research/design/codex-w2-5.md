**P1 — A shallow edge can be mistaken for the commit that changed the profile.** [src/baseline.mjs:124](/Users/rexxin/Development/docaxioms/src/baseline.mjs:124)

Let both tips point to a merge `M` with a broken profile. On one parent line, `A` sets the limit to 40 and `E` changes only the README. On the other, `G` sets the limit to 20. Give the commits increasing dates `A < G < E < M`, and let `E` be the only shallow edge. In full history, the path-limited walk skips `E` and selects `G`. In the shallow walk, Git treats `E` as a root, so its existing `docaxioms.json` appears to be an addition. W2 selects `E`, accepts it because an edge is its own ancestor, and returns 40 with `degraded: null`. W7 would miss a relaxation from 20 to 30. This requires no clock skew.

For a recovered profile, verify that the candidate belongs in the full path history. When the candidate is itself a shallow edge and its parent comparison cannot be established, return `unusable` with `degraded`. The base’s own usable profile can still be accepted directly. Add a shallow/full fixture that checks both `profileCommit` and the limit.

**P1 — A visible parent of HEAD can be rejected as an uncertain merge base.** [src/baseline.mjs:96](/Users/rexxin/Development/docaxioms/src/baseline.mjs:96)

Consider a CI checkout of a PR merge commit `M` whose parents are `B` (`origin/main`) and `T` (the topic tip). At depth two, `T` can be a shallow edge. The visible `M → B` parent link proves that `B` is the merge base regardless of what lies behind `T`. Yet `T` is not an ancestor of `B`, so W2 returns `state: "none"` even when `B` has a usable profile. W8 would fail `--require-base` on an ordinary merge checkout.

Accept a merge base equal to either resolved tip. Pin the two tip IDs once for the merge-base calculation and its proof. For profile recovery, consider only edges reachable from the accepted base. Add this two-parent fixture with a usable profile at `B` and assert `base === B` and `degraded === null`.

**P1 — Recovery rejects a provably latest profile on a sibling branch.** [src/baseline.mjs:124](/Users/rexxin/Development/docaxioms/src/baseline.mjs:124)

Let both tips point to a broken merge `M`. One parent `G` visibly changes the profile to a usable limit of 20 relative to its available parent. The other parent `E` is the only shallow edge, has a broken profile, and has a strictly earlier commit date than `G`. The walk finds `G`. Under W2’s stated increasing-date assumption, everything hidden behind `E` is older than `G`. The code still discards `G` because `E` is on a sibling branch and returns `unusable` with `degraded`. W8 would reject the repair despite the available evidence.

Once a candidate is established as a genuine profile-changing commit, apply the stated ordering rule to incomparable edges. A strictly older edge cannot conceal a later candidate under that assumption. Keep ties conservative and test this case alongside the existing fixture where an edge can conceal a newer version.

**P3 — The degradation message says the search could not run after it ran.** [src/baseline.mjs:128](/Users/rexxin/Development/docaxioms/src/baseline.mjs:128)

In the existing depth-two fixture, W2 searches the visible history, finds a usable profile, then discards it. The message says earlier versions “could not be searched.” Say instead that the available history cannot establish the latest usable version. That wording also covers a search that found no candidate.

I traced both supplied patches against the W2 spec, the earlier findings, the tests, and both `resolveBase` callers. By inspection, the round-4 hidden-merge-base fixture degrades, the linear `R–E–G–B` fixture accepts `G`, the absent stale ID is filtered before the ancestry query, and a missing decisions file now produces a note for the base’s own profile. With both tips at the sole depth-one commit, a usable profile there is accepted directly. I ran no Git commands, builds, or tests and created no temporary folders. Runtime behavior with grafts or replace refs remains unverified.

P1 or worse: 3