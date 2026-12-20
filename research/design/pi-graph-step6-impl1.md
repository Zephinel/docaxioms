Checked: `AGENTS.md`; whole `core/GUIDE.md` and `core/GARDEN.md`; `research/design/graph-step6.md`, `graph-step6-record.md`; the diff; `src/impact.mjs`, `src/pins.mjs`, `src/start.mjs`, `src/pin-graph.mjs`, `bin/docaxioms.mjs`, `src/markdown.mjs`; `docs/decisions.md`; `research/迭代方案.md`; `templates/*`; `README.md`; `src/onboarding.md`.

**Findings**

1. **P2 — `research/design/graph-step6-record.md:13`**
   The setup at line 7 says the task was “自动重试从最多 3 次改为 5 次”; the result criterion says “内容和代码相符（5 次、50 秒）”. “50 秒” is never introduced anywhere in the record or plan, and looks like a second behavior change that the setup omits. Either delete “、50 秒”, or state the timeout change alongside the retry change at line 7 and in the criteria.

2. **P2 — `research/design/graph-step6-record.md:19`**
   “四次都另外加了一行决策 D-2 和一条日志，这是归属表要求的。” The record shows no prior decision or other fact that makes a decision row required; GUIDE’s ownership table requires only updating the description for “How something behaves”, and requires a log entry only for “A step is finished”. As shown, this claims more than the record establishes. Name the earlier decision D-2 supersedes (if there was one), or say the sessions added it rather than that the table required it.

3. **P3 — `research/迭代方案.md:81`**
   Row 6 says “只改报告点名且已失实的段落”, but GUIDE restricts edits to “passages under ‘Review now’”, and the report also names passages under “Waiting upstream” and “Pins or links changed without a change in prose”. Change to “只改‘Review now’点名且已失实的段落” (and “修复 pin” to the Settle first fixes) to match the text.

4. **P3 — `research/迭代方案.md:139`**
   “除修复 pin 和归属表要求的改动外” is broader than GUIDE’s “fixes under ‘Settle first’”; it could be read as allowing any pin repair outside “Review now”. Change to “除 Settle first 的修复和归属表要求的改动外”. Also “核对代码行范围” omits the agreed “and correct the range if not”; if this line is meant to record the rule, say “核对并纠正代码行范围”.

**No P0/P1 found in the new texts**

- Section names and options match: `impact` prints `1. Settle first`, `By hand`, `3. Review now`; `--relocate` updates moved pins (including renamed-anchor moves); `--write --pin <doc>:<line>` matches `pin.line`, refreshes every changed/unpinned pin on that line, and accepts multiple pins on one line; `start` visits paragraphs and headings only, so a mark in a table cell is missed and marks at paragraph/heading ends are found. “The mark must end a paragraph or a heading” is stricter than the code (trailing `.!?。！？` is also accepted), which cannot mislead a reader.
- `core/` changes add no project, tool, or language name beyond allowed docaxioms commands, and second-level titles are unchanged.
- No other contradiction found in `core/`, `templates/`, `README.md`, or `src/onboarding.md`: README and GUIDE’s earlier pin bullets still allow `--file <doc>` after reviewing every pin it refreshes, which is compatible with the new rule. GARDEN step 6 now matches the `--pin`/current-line instruction.
- AD-33 states the rule as summarized in GUIDE without adding a scope beyond it; its omission of “Do not reformat” and “keep no list” is consistent with the decision-row summary convention.

**Could not check:** did not run any command, test, build, or `docaxioms impact/start/pin/check`; did not inspect the trial copies, raw session logs, diffs, or outputs, or verify the model/session facts or whether each of the four runs started from an identical copy state; did not render Markdown or verify anchors outside the diff.

P0: 0; P1: 0
