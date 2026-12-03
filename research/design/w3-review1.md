# Review brief: W3, the guard against rewriting decisions and logs (docaxioms, branch w3-decision-guard, round 1)

You are a read-only reviewer. Your tools cannot write: do not build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. If you wait on anything, say so in one line.

Repo: /Users/rexxin/Development/docaxioms, branch w3-decision-guard on top of main db88092. The diff of src and test is in /private/tmp/claude-501/-Users-rexxin-Development-docaxioms/3c897a8d-0581-4a92-b548-9162ad49212c/scratchpad/w3-diff.patch; read it instead of running git. Changed: src/decisions.mjs (`landed` on each row, `statusForm`, `statusMoves`, `rewrittenRows`), src/check.mjs (the status check uses `statusForm`; a new gate for decision rows; a new aid for logs; `logParts`, `startsAt`, `endsAt`), test/rewrite.test.mjs (new), two existing tests updated, docs/decisions.md (AD-21, AD-22), research/迭代方案.md (section 3 "已定备忘": the two decisions; progress), research/design/modes-impl.md (W3 paragraph: implementation note).

## Spec
research/design/modes-impl.md section 2, paragraph "W3", and research/迭代方案.md section 6 items "决策表防改写" and "日志防改写", with the two owner decisions of 2026-12-03 (AD-21 status moves, AD-22 where a log's records start; text in docs/decisions.md and in 迭代方案 section 3 "已定备忘", anchors status-moves and log-records). Where documents conflict, research/design/principle-agreed.md wins, then balanced-agreed.md, then mode-agreed.md. The baseline is read with `readBaseline` from src/baseline.mjs (W2, merged; its contract is in the W2 paragraph of modes-impl.md). The decision guard is a gate in every mode; the log guard is an aid. Without a baseline both only note it (W8 will gather `degraded`). Out of scope here: the By cell (W11), `--require-base` (W8), the governance report (W4).

## What to look for
Sweep everything in one pass and list all findings at every level, not only the first:
- the rules against the spec and the two decisions: pairing by id, which cells are compared for rows with and without a status column, link targets and white space, missing against empty cells, the landing, status moves (every pair of forms), deleted rows, an invalid base status;
- every input form: rows in a table and rows written outside one (headerless), several tables, `landedSection` unset or moved, a decisions file moved, renamed or deleted, an id prefix changed, duplicate ids, CRLF, a byte order mark, HTML and comments in cells, escaped pipes, link references and definitions, autolinks;
- the log: where records start (headings in quotes, lists, code, setext headings, dates in links or code in a heading), the two ways records are kept, line boundaries, an empty log, a log matched by a glob, a log that is new, deleted or renamed, several logs;
- errors that should be findings or notes and the reverse (A6); the first onboarding (no profile in the base tree) and an unusable base profile;
- the tests (do they hold what they claim; what is missing), the messages (do they tell a user what to do), and whether the note in modes-impl.md matches the code.

## Severity and output
P0 data loss or security; P1 wrong behaviour in ordinary use; P2 rare or minor; P3 wording. For each finding: severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
