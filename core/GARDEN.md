# Gardening protocol

A read-only audit procedure for checking current descriptions (K3) and the stage card against the software as it is now. Derived from [`AXIOMS.lock.md`](AXIOMS.lock.md): A0 (authority vs behaviour), A1 (scoped evidence), A2 (dependence), A3 (finite attention), A5 (immutable records), A6 (limits of mechanical gates), M1 and M2.

## When to run

- After a significant refactor or release.
- Periodically, on a schedule or before a major planning cycle.
- It is due after 10 commits that touch code since the log's latest `Garden:` line (since the first commit if there is none), or when one check reports findings for 3 or more `codeToDocs` mappings. Without a log, outside version control, or with no commits to count, only the second counts, and the first is noted as not counted.
- Before that, findings for one or two `codeToDocs` mappings, or opt-in evolutionary phrasing, from `docaxioms check --report` are a reason to consider an audit.

Under direct mode the owner runs it, or has the agent run it. Under balanced or delegated mode the agent runs steps 1 to 5 in a new session that only reads, and the report says that the agent ran it; the working session then does steps 6 and 7.

## Scope and boundaries

- **Audit only K3 descriptions and the stage card.** Leave `AXIOMS.lock.md`, active owner decisions (K2), dated logs (K1), and the history folder (K1) untouched unless reporting a contradiction to the owner (A0, A5).
- **Never guess behaviour from prose.** Verify every claim against source code, tests, or a dated run (A0, A1).
- **Never silently change intent.** When code and an owner decision disagree, report the discrepancy as a defect to resolve with the owner; do not rewrite the decision to match the code. Under balanced or delegated mode, the working session reports it on line 6 of the acceptance sheet that "Accept a change" in [`GUIDE.md`](GUIDE.md#accept-a-change) describes (A0).

## Steps

1. Run `docaxioms check --report` and `docaxioms garden` to list every K3 description, the stage card, sizes, code pins, and mapped source paths.
2. For each listed document, extract its concrete claims: behaviour, defaults, boundaries, paths, commands, and limits.
3. Compare each claim against the current code and recent test runs (A1).
4. Classify each finding into one of four buckets:
   - **False**: contradicts current code or test assertions (state the file, line, and observed behaviour).
   - **Stale**: names a removed/renamed concept, outdated default, or broken pin (A2).
   - **Unmarked history**: narrates past behaviour inside a K3 description without marking it as a record or moving it to decisions or history (M1, A3).
   - **Duplicated**: repeats a fact already owned by another document or generated artefact (A4, M3).
5. Produce a short, dated drift report grouped by document, citing exact source files and line ranges.
6. Only after findings are verified (and any intent conflicts are decided by the owner): update the K3 descriptions, run `docaxioms pin --relocate` for unchanged shifts or `docaxioms pin --write --pin <doc>:<line>` for each pin you reviewed, with the line where the pin comment is now, follow "After a change" in `GUIDE.md` until `docaxioms impact` lists nothing under "Review now", and finish with `docaxioms check`.
7. In the log's entry for the step, write one line: `Garden: <what was audited>; <number> findings; by <who>`, such as `Garden: descriptions and the stage card; 2 findings; by the agent, in a read-only session`. Write it only after an audit: running `docaxioms garden` alone is not one.
