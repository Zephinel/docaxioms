# Review brief: W12, the floors as gates, floor 1, leaving a mode and the same-batch rule (docaxioms, branch w12-floors, round 2)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w12-floors on top of main e52ee2d; the working tree is the commit and will not change while you read. The change is `git diff main`: src/floors.mjs, src/authority.mjs, src/check.mjs, src/relaxations.mjs (`baseDelegations`), src/governance.mjs (`touchedFiles` exported), the new test/modes.test.mjs, three tests updated for renamed checks, and the W12 note.

Spec: the W12 paragraph in research/design/modes-impl.md and its "实现（2026-12-08）" note (its round-1 bullet lists what changed), which implement mode-agreed §3 (floors 1–8 and the same-batch rule; research/design/mode-agreed.md), balanced-agreed §2 (floor 1 and leaving a mode), §3 (the `init.docs` lock) and §4 (floor 5; research/design/balanced-agreed.md). Where they conflict the order is principle-agreed (research/design/principle-agreed.md), balanced-agreed, mode-agreed. Scope: the floors judge by the current mode (balanced or delegated); the switch rule judges by the base's mode (balanced or delegated) and a current mode that differs, including direct.

Read: src/floors.mjs (all), src/authority.mjs (`modeAuthorized`, `modeLeft`, `newness`, and `byRules` for what it already reports), src/check.mjs (`levelOf`, `runCheck`, the check list from the By rules to the end, `recordedIn`), src/relaxations.mjs (`recorded`, `heldAtBase`, `baseDelegations`, `differences`), src/governance.mjs (`touchedFiles`, `made`), src/baseline.mjs (`readBaseline`: states none, first, unusable, profile), bin/docaxioms.mjs and src/onboard.mjs (how a level is read), test/modes.test.mjs, test/floors.test.mjs.

## Decided (not findings)
- Levels: floors 2, 4, 5, 6 (protected documents), 7 (with the core-version check moved from check.mjs) and 8 are gates under balanced or delegated and aids under direct (principle-agreed §1, §3). A check's `level` may be a function of the project for this. Floor 3, floor 4's role settings and the same-batch rule run only under balanced or delegated; under direct, N and the governance report show them (principle-agreed §2 items 10, 11), so these rows say nothing there. "Markdown newly unread" is its own row, an aid in every mode (mode-agreed §3 item 6, last sentence).
- First onboarding: under direct, as W7 (what init wrote is no change). Under balanced or delegated, floors 2, 3 and 4 compare with the template as gates (mode-agreed §3 "首次接入对照模板"); floor 6 compares with the template in every mode and is only reported then; floor 8 and the same-batch rule only note; floor 7 has nothing to compare (the template has no core) except that the version is set. Floor 1 holds in every state.
- Without a base: floors 2, 3, 4, 6, 8 and the same-batch rule only note (degraded); floors 1, 5 and 7's version are judged; `--require-base` fails through W8's `history.base` item, which also covers the switch rule.
- Floor 3: a pattern written "^$" exempts nothing, as one not set; a pattern removed is not a new exemption. A narrower pattern is a rewrite and fails (mode-agreed §3 item 3 says so).
- The `init.docs` lock compares the folder the template is made for (`init.docs`, or the one inferred when not written), as W7 does: writing the inferred folder changes nothing and is not reported (W7 round 1).
- Floor 1 reports no delegation for the mode now, and a row whose By is written owner recording another mode; two delegations are W11's `decision-delegation-many`, not repeated.
- Leaving a mode accepts the delegation of the base marked `superseded` or `partly superseded` (either way `recorded()` no longer reads it as active). That the superseding row is new and the owner's is W11's By rules; not repeated.
- Same-batch: the relaxations are N's lines (W6's algorithm) that any agent row records (mode-agreed §5: one agent holder is enough), less `gonePaths`. What a line reaches is expanded over the base tree only for settings whose value names files the way their check matches them (`ignore`, `garden.exempt`, `budgets.exempt`, a budget's `files`, the card's caps); any other setting is taken to reach every file. That makes those relaxations owner-only in practice (recording one already edits the decisions file); a setting missing from the list only makes the rule stricter. The governance report's same-batch list (W4) is not changed.
- Out of scope: N as a gate (W13); GUIDE, the onboarding guide (src/onboarding.md step 7 still calls the floors review aids: it describes direct), templates and README (W17); hooks (W18). Do not report those as missing.
- The design scale: judge by the forms and comparisons the spec names. Do not propose inferring more (whether a change is looser, where a file went, what a pattern means beyond matching files). A false positive in an aid is a known limit, not a reason for an inference.

## Round 1 (records: research/design/pi-w12-1.md, research/design/gemini-w12-1.md)
Fixed, one change per cause:
- A first onboarding no longer compares `init.docs` with the template it names (Gemini P1 1); where the template stands for the base's profile and cannot be told (`init.docs` not valid, or, when it is not written, `decisions.file` or `core.dir` not valid), `against()` compares nothing and notes why (Gemini P1 3).
- Floor 7: under balanced or delegated a core's version must be SemVer; `""` and other non-versions are `core-version-missing`, unless the base's version already reports it removed or lowered (Gemini P1 2).
- A floor's message as a gate gives the owner's way out (`OUT`); as an aid it keeps "show it to the owner with the reason" (`meant(p, level)`); floor 6 uses its own level (Gemini P2 4).
- Same-batch reach: an `ignore` entry reaches only what it names (not the `.git` and `node_modules` that `ignoredBy` adds); budget lines reach files through `measures` (a name in other letters) (Pi P2 1, Gemini P2 6). Note: `measures` folds the letters of an agent file's name only; it does not map AGENTS.md and CLAUDE.md onto each other.
- `modeLeft`: notes when the settings `recorded()` reads are not valid; passes on the base's decision notes; `baseDelegations` reads a base row's landing only where it was a current document of the base and not a file init renamed; `pairs()` maps both ways (Gemini P2 7).
- Floor 6's notes are said with the protected row; the unread row says them only when nothing was compared (Pi P2 2, Gemini P3 8).
- Messages reworded: `not-in-git`, `mode-unauthorized` (and it says to set `decisions` first when there is no decisions file), `same-batch-relaxed` (Pi P3 3–5).
- Tests: first onboarding from the template (floors 2–4 pass, floor 4 weakened fails), init.docs with an uninferable template, init.docs not valid, non-SemVer versions, gate and aid messages, ignore and node_modules, a budget and an agent file in other letters, leaving with decisions not valid, partly superseded, a base landing in history, a role setting removed, an invalid autonomy, an unusable base profile, floor 6's counts and notes (Pi P3 6–9, Gemini P2 5).
Not changed: the same-batch rule for a deleted base file and the other input forms Gemini P2 5 lists are covered by `touchedFiles` (deleted files are in its diff) and by the expansion table; tests were added for the forms whose code changed.

Verify these fixes, then look for new P0/P1 across the whole change. Do not report again what round 1 found unless the fix is wrong.

## What to look for
- A floor at the wrong level in some state: direct, balanced, delegated; first onboarding; unusable base profile; no base; not in git; an invalid `autonomy` (read as direct, and the profile check fails).
- A floor of mode-agreed §3 or balanced-agreed §2–4 not met, or met in the wrong scope, including what W7 already compares and W12 now gates.
- Floor 1, the switch rule or the same-batch rule passing or failing wrongly: rows of the base and new rows, a delegation recorded only at the base, superseded chains, a decisions file renamed or missing, `moving` landings, balanced against delegated, and leaving to direct.
- A reader of a level (CLI exit code, `--report`, `--strict-aids`, `onboard`'s `failing`, `--json`) now wrong, or a level left a function where a string is expected.
- The split of floor 6 losing or doubling a finding, a note or a count.
- A message that tells the reader to do something wrong.
- A test that would pass on the old code or does not hold what its name says; an input form with no test.

List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, or a reader giving a wrong result.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
