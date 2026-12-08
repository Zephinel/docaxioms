# Review brief: W13, N as a gate under balanced or delegated mode (docaxioms, branch w13-n-gate, round 1)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w13-n-gate on top of main ccc5cea; the working tree is the commit and will not change while you read. The change is `git diff main`: src/check.mjs (the N check: its level and a note), test/modes.test.mjs (a W13 group at the end, and `n` in its check list), test/by.test.mjs (N's expected level follows the mode), and the W13 note.

Spec: the W13 paragraph in research/design/modes-impl.md and its "实现（2026-12-08）" note, which implement balanced-agreed §3 items 1, 2, 3 and 5 (research/design/balanced-agreed.md); item 4 (the `init.docs` lock) is W12's, the acceptance sheet's line 5 is W15's. Criterion 4 of modes-impl §0 is this package's acceptance input. Where documents conflict the order is principle-agreed (research/design/principle-agreed.md), balanced-agreed, mode-agreed (research/design/mode-agreed.md).

Read: src/check.mjs (the N check, `recordedIn`, `levelOf`, `runCheck`), src/floors.mjs (`floorLevel`, `delegating`), src/relaxations.mjs (`recorded`, `heldAtBase`, `differences`, `canonical`, `relaxations`), src/baseline.mjs (`readBaseline` states none, first, unusable, profile; `findBase`), src/onboard.mjs and bin/docaxioms.mjs (how a level is read: exit code, `--report`, `--strict-aids`, `failing`, `--require-base`), test/modes.test.mjs, test/by.test.mjs, test/wiring.test.mjs (W6's N tests).

## Decided (not findings)
- N's algorithm is W6's and is not changed: `differences(T, now)` less `differences(T, base profile)`, one template object, by canonical form, less the lines `recorded()` holds.
- Who may record a line is W11's `recorded()`: under balanced no agent row records anything; under delegated an agent row records only under the current valid delegation and never a mode line; a row of the base records only the lines its landing held at the base. W13 only changes N's level; it does not repeat these rules.
- After a line is recorded, the floors and the same-batch rule still apply; they are other rows (W12).
- Level: `floorLevel`, a gate when the current `autonomy` is balanced or delegated, an aid otherwise; an invalid `autonomy` is read as direct (W10).
- Not raised: what the base's profile already differed in (pending at the base), including a line of the agent that went back to pending when its delegation ended; a first onboarding; a base with no usable profile; a setting N reads that is not valid (only a note, as W6 and W11's By rules). Without a base, a note says N was not worked out, and `--require-base` fails through W8's `history.base` item.
- The guarantee's scope (item 5) is written in the check's comment; GUIDE, the onboarding guide (src/onboarding.md step 7 still calls N a review aid: it describes direct), templates and README are W17. Do not report those as missing.
- The design scale: judge by the forms and comparisons the spec names. Do not propose inferring more (whether a change is looser, what a pattern covers). A false positive in an aid is a known limit.

## What to look for
- N at the wrong level, or passing or failing wrongly, in some state: direct, balanced, delegated; first onboarding; unusable base profile; no base; not in git; an invalid `autonomy` or other setting; leaving a mode (base delegated, now direct or balanced); entering one (base direct, now balanced).
- An item of balanced-agreed §3 (1, 2, 3, 5) not met, or met in the wrong scope; in particular pending lines raised to a failure, or a new line passing unrecorded.
- A reader of a level (CLI exit code, `--report`, `--strict-aids`, `onboard`'s `failing`, `--json`) now wrong.
- A message or note that tells the reader to do something wrong under a gate.
- A test that would pass on the old code without saying so, or does not hold what its name says; an input form with no test.

List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, or a reader giving a wrong result.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
