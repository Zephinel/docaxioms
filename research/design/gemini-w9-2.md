Scope and verification limits

⚬ Checked (read-only): research/design/w9-review2.md, research/design/dex-w9-record.md, research/design/dex-w9-outputs.md, research/design/modes-impl.md (W9 note), src/check.mjs, src/floors.mjs, src/governance.mjs, src/baseline.mjs, src/decisions.mjs, src/profile.mjs, src/onboard.mjs, src/onboarding.md, and bin/docaxioms.mjs.
⚬ Could not check:
  ⚬ Raw full outputs in /Users/rexxin/Development/Dex-w9-probes and the copy in /Users/rexxin/Development/Dex-w9 (outside the connected folder). Specifically, dex-w9-outputs.md elides detail lines for wiring (so the code-extensions-empty / "469 个源码文件" line in w9-c0 is not in the excerpt), the init-only replay (150 → 152), the 760a045 comparison run, and the base's 3 pre-existing failing rows (135 / 37 / 1).
  ⚬ No git or shell commands were run.

Findings

P1 — research/design/dex-w9-record.md:5,50 and research/design/modes-impl.md:100: Claims every message of the 13 rows was reported except "状态只往前走", omitting unreported W3 decision-row messages

⚬ What is wrong and evidence: dex-w9-record.md:5 defines the acceptance unit as "W2–W8 新加的 13 个检查行与它们的每一种消息", dex-w9-record.md:50 lists only "W3 的‘状态只往前走’" under "没有报出的", and modes-impl.md:100 states "W2–W8 新加的 13 行的每一种消息、W4 治理报告的各段、W6 的旧行 note 与 --require-base 都报出了一次，只有‘状态只往前走’没有造". In src/check.mjs, the W3 decision-row gate (a decision row of the base keeps what was asked and decided, and its status only moves forward) has seven finding codes:
  ⚬ Reported: decision-rewritten (w3-decision), decision-unlanded (w3-unlanded).
  ⚬ Named as unreported: decision-status-moved.
  ⚬ Not reported and not named: decision-deleted (deleting a base decision row — a primary W3 requirement in modes-impl.md, "基线有、当前没有的行失败"), decision-file-deleted (deleting the base decisions file), decisions-unset (removing decisions from docaxioms.json), and decision-file-linked (decisions file replaced by a symlink / not repo's own file).
⚬ Fix: Either run probes for decision-deleted (and the remaining W3 decision-file messages) and add them to dex-w9-record.md and dex-w9-outputs.md, or narrow the claim in dex-w9-record.md:5,50 and modes-impl.md:100 to list these unreported W3 messages explicitly.

P2 — research/design/dex-w9-record.md:44: w8-shallow did not exercise W2's shallow-clone proof rule (unsure)

⚬ What is wrong and evidence: Line 44 labels the shallow-clone row 同上，浅克隆（W2 的证明规则） and states 证明不了合并基. In src/baseline.mjs, findBase() distinguishes two cases:
  1. lost: git merge-base exits 1 (no shared history) -> base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history)...
  2. unsure (W2's shallow-clone edge-proof rule): git merge-base finds a common ancestor that is neither tip, and a shallow edge is not an ancestor of that merge base -> this clone does not have all of the history of HEAD and "origin/main", so where they meet may be past an edge and there is no baseline...
     In research/design/dex-w9-outputs.md:613-641 (## w8-shallow), every note and the --require-base FAIL print the lost message ("was not found, or it shares no history with HEAD"), because a depth 1 clone of w9-natural (11 commits ahead) and depth 1 of origin/main share no commits at all.
⚬ Fix: Update dex-w9-record.md:44 to describe w8-shallow accurately as a shallow clone with no shared history (merge-base finds no common ancestor), or add a probe that fetches enough history to hit an older common ancestor above a shallow edge if you want to exercise W2's unsure proof rule.

P2 — research/design/dex-w9-record.md:50: Misstates when W3's "status is gone" message fires

⚬ What is wrong and evidence: Line 50 says 把状态格清空时，旧有的落点检查先报状态无效（gate），W3 这一行仍是 ok（它的“状态没了”说的是缺格）. Based on src/decisions.mjs (rewrittenRows), const unread = !statusForm(now.statusText ?? "", idAfter) is evaluated before statusMoves(...). When the 4th cell is missing (缺格), now.statusText is undefined, so statusForm("", idAfter) returns undefined, unread is true, and rewrittenRows does not emit change: "status" for a missing status cell either (the existing landing check reports it has no status cell instead, and the falsy branch in src/check.mjs is unreachable).
⚬ Fix: Remove or correct the parenthetical （它的“状态没了”说的是缺格） to state that any empty or missing status cell is treated as invalid by statusForm and left to the landing check.

Notes on the five points for the owner

All five points in dex-w9-record.md are now accurately stated against the code and dex-w9-outputs.md (including changelog-out, f4-*, f6-* glob behavior in src/profile.mjs, and MEANT usage in src/floors.mjs). The revised recommendation for point 1 (keep reporting as an aid, do not change code or guide in W9, and let the owner decide whether to add a one-sentence note in src/onboarding.md §2 log) is sound and stays within the spec.

P1 or worse: 1
