# Review brief: W20, the record of the three Dex trials (docaxioms, branch w20-trials, round 1)

You are a read-only reviewer. Do not edit files, run git commands that write, build, run tests or create temporary folders. You may read files and run read-only git commands (log, show, diff, ls-files, ls-tree, rev-list) in the three trial copies. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w20-trials on top of main. The change: research/design/dex-w20-record.md (new), the W20 paragraph of research/design/modes-impl.md, and two edits in research/迭代方案.md (item 3 of 接入链收尾 marked done; a new item under 其他小项).

The record reports three onboarding trials. The trial copies are /Users/rexxin/Development/Dex-w20-direct, Dex-w20-balanced and Dex-w20-delegated; each has a local bare origin, and its comparison base is the commit "chore: docaxioms init --mode <mode> (W20 trial)" (406ce18a, ed29f699, 7e5095c8). The questions and answers passed between the agent and the owner are not in the copies; take the record's account of them as given, but check everything the copies can show.

## Scale (what counts as P1)
- P1: a number, fact or claim in the record (or the plan edits) that the copies or the docaxioms code contradict, or a finding about docaxioms that is wrong (for example the garden message, or the lost .log files).
- Not P1: wording, what else could have been measured, opinions on the trial's method.

## What to look for
- The table: commits per group, decision rows and their By, what was loosened (each copy's docaxioms.json and decisions), checks at delivery (do not run them; read what the logs and commits say).
- The 123 .log files: tracked at the base vs at HEAD in Dex-w20-balanced, and the same count in the other two.
- The garden finding: the check's name and its message in docaxioms (src/), and whether the record states it right.
- direct's CHANGELOG edit, balanced's README/CHANGELOG gap, delegated's acceptance sheet in docs/log.md.

List all findings in one pass. For each: severity (P1 as above; P2 a claim a reader could act wrongly on; P3 wording), file:line, what is wrong and the evidence, a fix. End with one line: "P1 or worse: N".
