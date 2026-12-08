Scope checked and limits

Checked by reading the working tree on w11-by-column (no git, build, or test commands run):

⚬ Specs: research/design/w11-review1.md, research/design/modes-impl.md (W11 and note), research/design/mode-agreed.md (§2, §8), research/design/balanced-agreed.md (head, §1–§2), research/design/principle-agreed.md.
⚬ Source: src/authority.mjs, src/decisions.mjs, src/relaxations.mjs, src/check.mjs, src/onboard.mjs, src/baseline.mjs, src/governance.mjs, src/profile.mjs, src/index.mjs, bin/docaxioms.mjs, plus grep across src/ for all readers of recorded and decisionRows.
⚬ Tests: test/by.test.mjs, test/decisions.test.mjs, test/rewrite.test.mjs, test/findings.test.mjs.

Could not check: git diff main directly (reviewed full files as present in the working tree) and runtime test execution.

Findings

P1 — src/authority.mjs:108,115,129 — namedBy() runs on withdrawn (...) and other non-superseded statuses

What is wrong: byRules() scans now.statusText (and row.statusText in the no-base-rows branch) for \bby (<id>) without checking that the status is superseded or partly superseded. If a base row is newly withdrawn with a reason like withdrawn (2026-12-07, by owner: made moot by D-2) (where D-2 is an existing base row or an agent row), namedBy() matches by D-2 and falsely emits decision-superseded-by-old or decision-superseded-unowned. The same false decision-superseded-unowned fires in the else branch (src/authority.mjs:129) on any explicit-owner withdrawn (...) row whose reason mentions by <id> for a non-explicit-owner row. This violates balanced-agreed.md §2, which applies the superseding <id> rules only to superseded by <id> and partly superseded (… by <id>).
Fix: Extract superseding ids only when statusForm(text, prefix) has kind === "superseded" or kind === "partly" (for now.statusText, old.status, and row.statusText in the else branch).

P1 — src/authority.mjs:115 — partly superseded (… by D-x) to superseded by D-x bypasses superseding checks

What is wrong: src/authority.mjs:115 filters out any id that already appeared in namedBy(old.status, was.id):
namedBy(now.statusText, id).filter((one) => !namedBy(old.status, was.id).includes(one)).
If a base row (e.g., an owner row) had status partly superseded (the default by D-2) where D-2 is an old base row (and possibly an agent row), and this batch changes its status to superseded by D-2, D-2 is filtered out. Neither decision-superseded-by-old nor decision-superseded-unowned fires, violating balanced-agreed.md §2 (a base row newly marked superseded by <id> must name a new row in this change, and explicit By: owner when superseding an owner row).
Fix: Only subtract namedBy(old.status, was.id) when to?.kind === "partly" and from?.kind === "partly". When to?.kind === "superseded", check its <id> unconditionally.

P1 — src/authority.mjs:109-133 — Newly added By: owner rows superseded in the same batch are unchecked when before.length > 0

What is wrong: When before.length > 0, byRules() only iterates for (const old of before) and skips the else branch. If a batch supersedes an old owner row D-3 with a new By: owner row D-4 whose status is already superseded by D-5, and D-5 is a new By: agent (D-1) row under a valid delegation, D-3 passes (superseded by new explicit-owner D-4), D-4 is not in before so its status is never checked, and D-5 passes as a new agent row. An explicit By: owner row is thereby superseded by an agent row with no finding, violating mode-agreed.md §2 ("把 owner 行标 superseded，只认显式 By: owner 的行").
Fix: When before.length > 0, also check every unpaired (!paired.has(row)) landed row with explicit(row) whose status is superseded or partly superseded so that every referenced <id> present in rows has named.some(explicit).

P1 — src/relaxations.mjs:225-226 — recorded() lets an agent row record autonomy mode lines

What is wrong: In recorded(), the agent branch of records:
|| (row.byForm?.kind === "agent" && mode === "delegated" && delegations.includes(row.byForm.ref))
omits && !modeLine(key). Under delegated mode, if an active agent (D-1) row under valid delegation D-1 places {"set":"autonomy","now":"delegated"} (or another autonomy line) in its landing section, recorded() adds that agent row to lines for that key. That contradicts mode-agreed.md §2 (and recorded()'s own JSDoc at src/relaxations.mjs:180), causes onboard's recordedLines to report the autonomy line with agent: true and list the agent row in decisions, and causes N to treat another autonomy line under that agent row as recorded.
Fix: Add && !modeLine(key) to the agent branch of records.

P1 — src/decisions.mjs:75-78,181 — byTexts() omits definitionsOf(md), breaking reference links and footnotes in the By cell

What is wrong: Unlike bareCells(cells, md) (src/decisions.mjs:67-68) and asTable(lines, md) (src/decisions.mjs:99), byTexts(cells) parses cells.map((cell) => `x ${cell}`).join("\n\n") without appending definitionsOf(md). As a result, a By cell written as a reference link ([agent (D-1)][p], [owner][p]) or with a footnote (owner[^1]) is left as literal text instead of resolving to agent (D-1) or owner. That produces false decision-by-invalid, decision-by-missing, and decision-by-changed (when switching between inline agent (D-1) and reference [agent (D-1)][p]), and prevents recorded() from attributing lines to the row. **Fix:** Pass md to byTexts(cells, md), include ...definitionsOf(md) in the parseMarkdown input, and read tree.children.slice(0, cells.length).

P1 — src/authority.mjs:72,83 — decision-agent-undelegated gives impossible instructions when leaving delegation (mode === "direct")

What is wrong: On src/authority.mjs:72, delegation is always formatted as an active row whose By is owner and whose landing records {"set":"autonomy","now":"${mode}"}. When leaving delegation (baseMode is balanced/delegated and current mode is direct), adding or changing an agent row fails decision-agent-undelegated at src/authority.mjs:83 with a message telling the reader that D-x is not an active owner row recording {"set":"autonomy","now":"direct"}. That cannot fix the failure: recorded() (src/relaxations.mjs:223) excludes mode === "direct" from delegations, and differences() never emits a direct mode line.
Fix: Special-case mode === "direct" in the decision-agent-undelegated message (and tighten decision-withdrawn-undelegated at src/authority.mjs:125) to state that direct mode has no agent delegation, so the owner decides (write owner in By, or supersede with an owner row).

P2 — src/authority.mjs:61-66 — Invalid autonomy treated as direct, and baseline.degraded / baseline.notes dropped

What is wrong:

1. byRules() reads p.profile.autonomy ?? "direct" without checking p.unknown(["autonomy"]). If docaxioms.json has an invalid autonomy (dropped by usableProfile), byRules() silently treats mode as "direct" instead of unknown (A6); when baseMode is delegated/balanced, it runs the rules under mode = "direct".
2. notes collects baseline.degraded on line 64, but line 66 returns none([...]) without notes (dropping baseline.degraded when mode === "direct" and baseline.state is "none" or "unusable"). baseline.notes (e.g., fallback to an earlier usable profile commit) is never included in notes.
   Fix: Check p.unknown(["autonomy"]) and report it as unknown in a note; include ...baseline.notes in notes and preserve notes on early return.

P2 — src/authority.mjs:90 — No-base-profile unwritten note checks row.by === "" instead of row.byText === ""

What is wrong: A row whose 6th cell holds only an HTML comment (<!-- note -->) or a no-break space ( ) has row.by !== "", row.byText === "", and row.byForm = { kind: "owner", explicit: false }. It is read as an unwritten owner By everywhere else, but rows.filter((row) => row.by === "") omits it from the note listing rows without a By.
Fix: Filter by row.byText === "" (or row.byForm?.kind === "owner" && !row.byForm.explicit).

P2 — src/authority.mjs:25 — decision-by-unheaded gives wrong fix for tables with fewer than 5 columns

What is wrong: row.columns < 6 ? "the header has no By column: add By as its sixth cell, after Landing" : ... fires for any header narrower than 6 columns. On a 3-column pre-landedSection table (Id | Asked | Decided) where a row has 4 cells, there is no Landing column and the 4th cell is not a By column.
Fix: Use the "add By as its sixth cell, after Landing" message only when row.columns === 5 (and row.width === 6, or at least row.columns === 5); otherwise report that the cells past the header are not part of the table.

P2 — src/relaxations.mjs:250 — relaxations() maps makers by row.name, misattributing duplicate active IDs

What is wrong: const makers = new Map(found.rows.map(({ row }) => [row.name, row])) overwrites earlier active rows that share the same name. If two active rows share an id (one owner, one agent) and only the first recorded a line, recordedLines attributes it to the second row and computes the wrong by and agent flag. (Duplicate IDs already fail decision-duplicate, so this only affects onboard output on an already-failing table.)
Fix: Store the recording row objects in found.lines (or map each id to the specific rows that recorded key) instead of looking up a single row by row.name.

P2 — test/by.test.mjs — Untested input forms and branches

What is wrong: Several W11 branches and input forms have no test:

⚬ Reference links and footnotes in By ([agent (D-1)][p], owner[^1])
⚬ Non-default decisions.id prefix such as # (agent (#1), superseded by #4)
⚬ Changed base rows (change === "cells" / change === "by") triggering decision-by-missing and decision-agent-undelegated
⚬ Base profile with an empty/unparseable base decisions file (baseText literal-id fallback at src/authority.mjs:78-79)
⚬ Base delegation row whose landing is edited to hold a different mode (verifying heldAtBase rejects it)
⚬ baseline.state === "unusable" and baseline.state === "none" (in both direct and balanced/delegated)
⚬ Entering balanced/delegated from direct, and leaving balanced to direct
⚬ Agent row under a superseded delegation in balanced mode (must not trigger decision-agent-relaxes)
⚬ balanced mode without a base profile (decision-agent-relaxes still fires)
⚬ Active row with empty By recording a mode line when a base profile exists (decision-mode-unowned)
⚬ A line recorded by both an owner row and an agent row (recordedLines agent: true with both decisions)
⚬ A 7-cell row under a 6-cell header (decision-by-unheaded second message branch)
⚬ Regression cases for the P1s above (withdrawn (... by D-2), partly superseded (x by D-2) -> superseded by D-2, new owner row superseded by new agent row, agent row recording a mode line, leaving delegation with a new agent row).
  Fix: Add focused cases in test/by.test.mjs covering each branch above.

P3 — src/check.mjs:918 — decision-by-changed message can print identical from/to text for reformatted invalid By

What is wrong: rewrittenRows() compares invalid By cells via byKey(row.byForm, row.bare[5] ?? ""), while named() in src/check.mjs:918 prints "${one.byText}". Changing an invalid By from foo to **foo** triggers decision-by-changed with the message its By went from "foo" to "foo".
Fix: Use one.bare[5] ?? "" (or one.by) in named() when !one.byForm, or compare invalid By cells by byText in byKey.

P3 — test/rewrite.test.mjs:78 — Stale test name says "(By comes with W11)"

What is wrong: The test case name "a sixth cell (By comes with W11)" is left over from W3; W11 now guards the By cell, and the case passes only because adding owner to an empty By keeps the same byKey.
Fix: Rename the test case to reflect that adding owner to an empty sixth cell is not a change.

P1 or worse: 6
