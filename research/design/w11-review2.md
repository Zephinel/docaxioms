# Review brief: W11, the By column and the agent's authority (docaxioms, branch w11-by-column, round 2)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w11-by-column on top of main 10c6a60; the working tree is the commit and will not change while you read. The change is `git diff main` (new src/authority.mjs and test/by.test.mjs; src/decisions.mjs, src/relaxations.mjs, src/check.mjs, src/onboard.mjs; three updated tests; the W11 note). Round 1 is research/design/pi-w11-1.md and research/design/gemini-w11-1.md; the round-1 fix is commit 4ca2456.

Spec: the W11 paragraph in research/design/modes-impl.md and its "实现（2026-12-07）" note, which implement mode-agreed §2 (research/design/mode-agreed.md) and balanced-agreed §2 (research/design/balanced-agreed.md). Where they conflict the order is principle-agreed, balanced-agreed, mode-agreed. Where balanced-agreed's head says how to read "delegated" in mode-agreed: By and decision-table rules apply where the base's or the current mode is balanced or delegated; the other rules by the current mode.

Read: src/authority.mjs (all), src/decisions.mjs (`byTexts`, `byForm`, `byKey`, `parseDecisionRows`, `rewrittenRows`), src/relaxations.mjs (`recorded`, `relaxations`), src/check.mjs (the three new checks, the W3 guard's `by` message, `movingFiles`, N), src/onboard.mjs (`recordedLines`), src/baseline.mjs (`readBaseline`: states none, first, unusable, profile), test/by.test.mjs, and every other reader of `recorded()` and of decision rows.

## Decided (not findings)
- Levels: the By cell's form is an aid in every mode (principle-agreed §1: a direct project upgrading gets only reports). The read-time gate (an agent row names an existing row of the owner, not itself) is a gate in every mode, as mode-agreed §2 says. The By rules are a gate, run only where the base's mode or the current one is balanced or delegated.
- "agent 名下的放宽 D-x 此刻有效" is met by attribution: an allowed line under an agent row whose D-x is not now the delegation for the current mode is not recorded (it stays pending; W13 makes N fail outside direct). It is not a separate failure.
- Attribution in `recorded()` is the same in every mode, so that after leaving delegation (later batches are direct on both sides) the agent's allowed lines stay pending (mode-agreed §2 "撤回委托"). In a direct project with no agent rows nothing changes, except that a row whose By is of no form records nothing.
- A mode line recorded by an active row whose By is not written owner fails under the By rules in both branches (with and without a base profile); "多于一条有效的委托行" counts active rows written owner that record any mode line.
- Out of scope: the switch rule (base mode balanced or delegated and the current one different: a new owner row and the delegation superseded) is W12; floor 1 is W12; N as a gate is W13; the aid "an agent row is in the log" is W15 (principle-agreed §2 item 7 widens it to every new decision); GUIDE, templates, README and the decisions table header are W14 and W17. Do not report those as missing.
- By is a statement, not a proof (A6); impersonation is not in scope.
- The design scale: the rules read what the rows and the base say, by the forms the spec names. Do not propose inferring more than the spec asks (for example guessing a renamed row, or judging the meaning of a status's words beyond `by owner` in a withdrawal).

## Round 1 and what was done
Verify these, then look for new P0/P1 and anything else; do not report again what round 1 found unless the fix is wrong or incomplete.
- Superseding (Gemini P1 ×3, Pi P1): one rule over every landed row in `byRules` (src/authority.mjs). Ids come only from `superseded by <id>` and the `by <id>` parts of `partly superseded (…)` (`supersededBy`), never from a withdrawal's reason. A row of the base names what it newly names when its status cell changed; the parts it gave already are subtracted only while both sides are `partly superseded`, so partly → superseded names its rows again. A new row names all it says. The superseder of a row of the base must be new; the superseder of an owner row (a base row whose By is not the agent's; a new row whose By is written owner) must be written owner, so a new owner row superseded in the same change by an agent row fails. With no base rows every row is new (the known limit: an empty-By stock row may be superseded by an agent row).
- An agent row never records a mode line in `recorded()` (both).
- `byTexts` parses with `definitionsOf(md)` as `bareCells` does (both).
- A batch leaving delegation (current direct): the messages say the owner decides and the agent has no delegation; `decision-by-missing` offers only owner then (both).
- `byRules` says `baseline.degraded`, `notes` and `decisionNotes`, also on its early return; reads settings as N does (an invalid setting that `recorded()` reads, `autonomy` included, leaves it unchecked with a note) (Gemini P2, Pi P2/P3).
- The no-base-profile note lists rows by `byText === ""` (both). `decision-by-unheaded` offers "add By" only under a five-column header, and its wording has its verb (both). `decision-by-changed` prints an invalid By as written (Gemini P3). `recordedLines` is built from the rows that record each line (`holders`), so two rows sharing an id do not mix (Gemini P2). N's and the old-row note's messages say a recording row is the owner's (or, under delegated, the agent's under the delegation) (Pi P3). `recorded()` runs once per check (`recordedIn` in src/check.mjs) (Pi P3). The stale test name in test/rewrite.test.mjs is fixed (both).
- Tests added in test/by.test.mjs for each of the above and for the round-1 coverage gaps (reference link and footnote, `#` prefix, unusable base and no base, a seven-cell row, an invalid By recording nothing, a changed agent row, a line held by an owner row and an agent row, a base delegation whose landing now holds another mode). Each fix's test fails on the round-1 code.
- Left as is: a sixth cell of no form under a five-column header is reported by both `decision-by-invalid` and `decision-by-unheaded` (two facts, both aids).

## What to look for
- A By value read wrongly (formatting, comments, case, an id prefix such as `#`, a headerless row, a row wider than its header, a missing sixth cell against an empty one).
- A rule of mode-agreed §2 or balanced-agreed §2 not met, or met in the wrong scope (direct on both sides; entering; leaving; balanced and delegated swapped; first onboarding; unusable base profile; no base), or a branch (with or without a base profile, with or without base rows) taken wrongly.
- Attribution wrong: a line recorded that should not be, or not recorded that should be (an unchanged base row; a row only changing status or landing; a delegation row of the base whose landing now holds another mode; a row of the agent under a superseded delegation; balanced).
- The guard (W3) now passing or failing a By change wrongly, also for a row from before `landedSection`.
- A reader of `recorded()` or of the rows whose result changed wrongly (N, onboard's pending, recorded and notes, the governance report).
- A message that tells the reader to do something wrong.
- A test that would pass on the old code or does not hold what its name says; an input form with no test.

List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, or a reader giving a wrong result.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
