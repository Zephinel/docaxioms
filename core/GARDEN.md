# Gardening protocol

A read-only audit procedure for checking current descriptions (K3) and the stage card against the software as it is now. Derived from [`AXIOMS.lock.md`](AXIOMS.lock.md): A0 (authority vs behaviour), A1 (scoped evidence), A2 (dependence), A3 (finite attention), A5 (immutable records), A6 (limits of mechanical gates), M1 and M2.

## When to run

- After a significant refactor or release.
- Periodically, on a schedule or before a major planning cycle.
- The audit of a document is due after 10 commits that touch code since the log's latest `Garden:` line that names it, or since the first commit if no line does. An audit is also due when one check reports findings for 3 or more `codeToDocs` mappings whose code changed. Without a log, outside version control, or with no commits to count, only the mappings count, and a note says that the commits were not counted.
- Before it is due, consider an audit when `docaxioms check --report` has findings for one or two `codeToDocs` mappings, or for opt-in evolutionary phrasing.

An audit takes a few documents at a time, so that it gets done. `docaxioms garden` names the next ones, at most three (A3).

Under direct mode the owner runs it, or asks the agent to run it. When a task of the agent changed a document whose audit is due, the agent says so in one line when it finishes, and the owner decides. Under balanced or delegated mode the agent runs steps 1 to 5 in a new session that only reads, and the report says that the agent ran it. After that, the working session does steps 6 and 7.

## Scope and boundaries

- **Audit only K3 descriptions and the stage card.** Leave `AXIOMS.lock.md`, active owner decisions (K2), dated logs (K1) and the history folder (K1) as they are. If you find a contradiction with one of them, report it to the owner (A0, A5).
- **Never guess behaviour from prose.** Verify every claim against source code, tests, or a dated run (A0, A1).
- **Never silently change intent.** When code and an owner decision disagree, report the discrepancy as a defect to resolve with the owner. Do not rewrite the decision to match the code. Under balanced or delegated mode, the working session reports it on line 6 of the acceptance sheet that "Accept a change" in [`GUIDE.md`](GUIDE.md#accept-a-change) describes (A0).

## Steps

1. Run `docaxioms check --report` and `docaxioms garden` to list every K3 description, the stage card, sizes, code pins, and mapped source paths. Take the documents that `docaxioms garden` names next, or others from its list, and audit each of them whole.
2. For each document that you took, extract its concrete claims: behaviour, defaults, boundaries, paths, commands, and limits.
3. Compare each claim against the current code and recent test runs (A1). Look for a case that would make the claim false. When you rely on a test, name the assertion that would fail then. If neither a test nor a run nor the code shows the claim, list it as not verified, apart from the findings. If the cause of a difference is unclear, trace it in the version history: a commit shows what changed, not that the owner agreed (A0, A6).
4. Classify each finding into one of four buckets:
   - **False**: contradicts current code or test assertions (state the file, line, and observed behaviour).
   - **Stale**: names a removed or renamed concept, an outdated default, or a broken pin (A2).
   - **Unmarked history**: narrates past behaviour inside a K3 description without marking it as a record or moving it to decisions or history (M1, A3).
   - **Duplicated**: repeats a fact already owned by another document or generated artefact (A4, M3).
5. Produce a short, dated drift report, grouped by document, that cites exact source files and line ranges.
6. Do this step only after the findings are verified and the owner has decided any conflict of intent:
   - Update the K3 descriptions.
   - If an audited description depends on code and nothing ties it to that code, tie it: pin the lines that a passage depends on, or map the document in `codeToDocs` if all of it describes those files. If it depends on no code, do not tie it to pass a check (A2, A7).
   - Run `docaxioms pin --relocate` for pins whose lines only shifted, or `docaxioms pin --write --pin <doc>:<line>` for each pin that you reviewed, with the line where the pin comment is now.
   - Follow "After a change" in `GUIDE.md` until `docaxioms impact` lists nothing under "Review now".
   - Finish with `docaxioms check`.
7. In the log's entry for the step, write one line: `Garden: [<paths>]; <number> findings; by <who>`, such as `Garden: ["docs/import.md", "CURRENT.md"]; 2 findings; by the agent, in a read-only session`. The paths are a JSON list, from the project's root, of the documents that were audited whole. The line counts for these documents only. An older line that names no paths stays as it is, and counts for none (A5, A6). Write the line only after an audit. Running `docaxioms garden` alone is not one.
