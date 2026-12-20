## Findings

**P1 — `core/GARDEN.md:31` — Gardening can finish with downstream pins still stale.**

Suppose the audit corrects a description in A. B pins A, and B’s prose remains true. Step 6 allows the agent to refresh the pins it already reviewed and finish with `check`. B’s changed anchor hash is only an aid, so `check` can exit 0 without B being reviewed or refreshed. This gives a second completion procedure that bypasses GUIDE’s review loop.

Evidence: `src/pins.mjs:319–324`, `src/check.mjs:892–899`, `bin/docaxioms.mjs:81–84`.

**Should say:** After correcting the descriptions, follow “After a change” in GUIDE through completion, then run `docaxioms check`.

**P2 — `research/迭代方案.md:259` — The older procedure remains narrower than AD-33.**

It still says to edit only passages named by the report. A required decision landing or a manually repaired pin can fall outside that set. The revised row at line 81 expressly permits both exceptions.

**Should say:** Refer to AD-33 for the review procedure, including its two exceptions. Retain the surrounding discussion of the target design separately.

**P2 — `research/design/graph-step6-record.md:24` — The causal conclusion exceeds the evidence.**

The four runs show that both new-text sessions proceeded layer by layer and both existing-text sessions used a combined refresh. They establish an observed difference in these runs. Two sessions per condition do not establish that the wording caused it.

**Should say:** “本次试验中，两次使用新文字的会话都按 `impact` 逐层处理；两次使用现有文字的会话都合并刷新了 pin。”

## Checked

- Read AGENTS.md, the locked axioms, README, both complete core documents, the plan, trial record and supplied diff.
- Compared the instructions with the four requested implementation files and `src/pin-graph.mjs`. The report headings, relocation, manual repairs, cycle handling, current-line selection, shared-line selection and paragraph/heading marker rules match the implementation.
- Checked the templates, README and onboarding guidance. The existing `--file` alternative in GUIDE requires reviewing every affected pin, so it remains compatible.
- AD-33 and the changed iteration-plan lines accurately summarize the principal procedure. They omit the explicit prohibitions on reformatting and keeping a review list, but introduce no contrary permission.
- No second-level title changed. The new core text introduces no prohibited project, external tool or language name.
- The record appropriately limits its claims about reading passages, general superiority and final correctness. The underlying trial diffs, chronological command traces and individual `impact` outputs were unavailable for independent verification. I did not run commands under review, build, test or write files.

**P0: 0 · P1: 1**