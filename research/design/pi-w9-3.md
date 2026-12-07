# Review: W9 round 3 — the stage-2 checks reported once on a Dex copy

## What I checked

Read in full: `research/design/dex-w9-record.md`, `research/design/dex-w9-outputs.md`, the W9 note and the W2–W8 notes in `research/design/modes-impl.md`, round 2 (`pi-w9-2.md`, `gemini-w9-2.md`), and the code each claim rests on: `src/check.mjs` (all 13 rows, `logParts`, `descriptionDocs`, `notOwnFile`, the current-document aid, `BASES`), `src/decisions.mjs` (`parseDecisionRows`, `rewrittenRows`, `statusForm`), `src/floors.mjs` (all six floors, `MEANT`), `src/governance.mjs` (`changedSettings`, `looserThanTemplate`, `touchedFiles`, `moved`, `paths`, `notes`), `src/baseline.mjs` (`findBase`, `readBaseline`), `src/relaxations.mjs` (`differences`, `notCompared`), `src/profile.mjs` (`isPath`, `SCHEMA`), `src/manage.mjs` (`coreRecord`), `templates/docaxioms.json`, `bin/docaxioms.mjs` (report printing), `src/onboarding.md`, `test/rewrite.test.mjs`, `test/require-base.test.mjs`, `test/invariant.test.mjs`, `test/wiring.test.mjs`. I compared every excerpt block against the message each row can emit, and every numeric claim I could recompute.

Could not check: anything outside the repository — `Development/Dex-w9`, `Dex-w9-origin.git`, `Dex-w9-probes`, the Dex commit ids, the timings, the CHANGELOG line numbers (8, 364), 19,515 files, 469 source files, 19,120 moved files, the 37 link failures, commit `760a045`, and "there is no code change in W9" (taken from the brief, no git). No probes run, per the brief.

## Findings

**1. P1 — the record's acceptance claim ("every message of the 13 rows") is still false: three message texts are neither in a block nor in the omissions paragraph.**
`research/design/dex-w9-record.md:5`, `:60`; `research/design/modes-impl.md:100` ("都报出了一次，除了两处"); `research/design/dex-w9-outputs.md:343`, `:491-508`, `dx-w9-outputs.md:291-300`.

(a) `src/check.mjs:1015` — the second `log-deleted` text, "this log of the base is a link now, or not a file git has under this name …". Only the "gone (deleted or moved)" text appears (`dex-w9-outputs.md:343`). It is producible by a one-line change on the same baseline — delete `docs/releases/0.1.1.md` and symlink it elsewhere — because `notOwnFile` (`src/check.mjs:261-266`) is true for a link on the way. Round 2 counted the two texts of `decision-deleted` as two messages, so this one counts too; it is held only at code level by `test/rewrite.test.mjs:350-351` (codes, not the text).

(b) `src/check.mjs:907` — the `decision-rewritten` text for a row from before `landedSection` ("only its link targets may change"). Not producible on the copy: the baseline profile is `init`'s, `templates/docaxioms.json` sets no `decisions.landedSection`, so `landedAt` is `-1` (`src/decisions.mjs:100-102`) and every base row is `landed`. It is held by `test/rewrite.test.mjs:89`, which by the brief's own rule means it must be named with its reason. It is not.

(c) `src/check.mjs:1073` — the `where` form `<file> (renamed by init to <new>)` of `current-doc-unread` / `current-doc-deleted`. Every block reads the plain path (`dex-w9-outputs.md:491-508`), although the baseline does set `init.replaced` (record `:13`; `src/manage.mjs:20-23`) and deleting `docs/README.project.md` produces the text.

Fix: add the three probes (symlink a release note; delete the renamed index; a base with `landedSection` — or say it needs one), or name all three in the `:60` paragraph; and list the 13 rows with, per row, which block shows which of its texts, so the unit is auditable at all.

**2. P2 — the governance report's `note` part is still only half shown, though "各段（含首次接入）" is claimed.**
`research/design/modes-impl.md:100`; `research/design/dex-w9-outputs.md:413-466`; `src/governance.mjs:10`, `:188`, `:190`, `:191`, `:206-214`.

The `w4-*` blocks show the four data parts, the invalid-setting note (`w4-invalid`) and both first-onboarding forms. They do not show `there is no baseline …` (`governance.mjs:10,236`), `the decisions file or its id prefix changed …` (`:188`), `there is no decisions file now …` (`:190`), `the base profile sets no decisions file …` (`:191`), or the same-batch branch where only `gonePaths` changed (`:206-214`, `sets` emptied). The first and the decisions notes are cheap: the copy already holds the probes (`w3-file-linked`, `w3-unset`, `w3-id-moved`) and only `onboard` was not run on them; the no-baseline note needs only the `w8-noorigin` clone. Fix: run `onboard` on those three probes, or narrow the sentence to the parts actually exercised.

**3. P1 — the sixth point's cause and remedy are wrong for the case it cites; only the init-only measurement stands.**
`research/design/dex-w9-record.md:79`; `research/design/dex-w9-outputs.md:423-431`; `src/governance.mjs:202-214`, `:139-149`; `src/relaxations.mjs` (`differences` → `scope("log", …)`).

What holds: the template has no `core` (`templates/docaxioms.json`), `init` writes `core.dir` and `core.files` (`src/manage.mjs:75-81`), `moved` counts them even in a first onboarding (`governance.mjs:202-205`), so an init-only batch lists `docs/README.md` (`w4-first-none`). That part is stated rightly.

What is wrong: (i) "总会" is not the core settings' doing. In a first onboarding `sets` = `looserThanTemplate(...)` ∪ `moved`, and `differences()` emits a `log` line whenever `log` differs from the template (`scope("log", …)`; a set-valued line whose `now` is an array survives `same()` in `looserThanTemplate`). The record's own baseline has `log` = CHANGELOG plus `docs/releases/*.md` against the template's `docs/log.md` (record `:13`), so a real first onboarding on Dex lists the same files with or without the core settings. (ii) The offered remedy ("首次接入时不把 `init` 写的核心设置算作变了的设置") therefore does not touch the case the point cites: `paths` is `touchedFiles(p, base)` — every base file the batch changed, not the files under the changed settings (`governance.mjs:213` with `:139-149`), and any non-empty `sets` prints all of them; `w4-probe` shows the list is exactly the batch's changed base files, unrelated to which setting changed. Fix: say the list is every base file the batch changed; say the core settings only decide whether a batch that changed no setting prints a list at all; if the 19,120-file line is the problem, the remedy is to name only the base files under the changed settings, or to cap the list — not to drop the core settings.

**4. P3 — the excerpt header's exception for the pinned-core FAIL names runs that do not have one, and misses the one that does.**
`research/design/dex-w9-outputs.md:5` ("except in runs that changed `core.*` themselves (`w5-core-version*`, `f7-*`, `w7-floor7-*`), where it is that change").

`f7-pin` changed `core.*` and its single FAIL is still the commit pin (`dex-w9-outputs.md:267-275`); `w5-core-version-removed` falls under the wildcard but its FAIL is the commit pin too (`:468-476`); `w7-floor7-axioms` and `w7-floor7-source` show no such FAIL at all (`:614-628`), and `f7-dir`'s five include three `core.files … does not exist` lines. Fix: "only `w5-core-version` (the version pin) and the `core.files` lines of `f7-dir` are the probe's own change; the rest is the commit pin".

**5. P3 — one block's name promises a message its output does not contain.**
`research/design/dex-w9-outputs.md:604-612` (`w7-floor6-md-unread`).

Its `ignore` is `docs/repairs/**` and no `md-unread` row appears — the output is a duplicate of `f6-docs_repairs___` (`:195-203`). The message the record cites for that case is in `f6-mdunread` (`:243-253`, `ignore: notes.md`). Fix: drop the block or rename it, and say why the probe produced nothing.

**6. P3 — "150 → 152" and the old/new-code comparison rest on runs the excerpt does not carry.**
`research/design/dex-w9-record.md:13`, `:17`.

Only the 150 run is in the excerpt (`w9-c0`, `:57-64`); the 152 ends and the "只差一项" comparison with the pre-W1 code are asserted from the probes folder. The 152 is arithmetically consistent (149 descriptions + the `codeExtensions` line, plus the two release notes), but nothing in the excerpt shows that the replayed batch changed no other row on the init-only baseline. Fix: add the last init-only run, or say the figures come from the probes folder and are not excerpted.

**7. P3 — the note's "日志与连线是真实提交自然报出的" overstates the wiring row.**
`research/design/modes-impl.md:100`.

The wiring aid is a current-state aid: it reports at the init commit (150, `w9-c0`) and at the baseline (140, `w9-b1`), and `natural-steps` prints no wiring row for any of the 11 replayed commits — so it was never "reported by a real commit" in the sense the sentence means; it needed no probe. Fix: "日志是真实提交自然报出的；连线与 W8 改了基线 `codeToDocs` 的那一项也一样，只是它们在任何提交上都报".

**8. P3 — a bare cross-reference.**
`research/design/dex-w9-record.md:17` cites "第 0 节第 6 条末句" without naming the document; it resolves to `research/design/modes-impl.md` §0 item 6, whose last sentence is indeed "只多出 aid 与 note". Fix: name the file.

## Checked and sound (no finding)

- The round-2 P1 is closed: all six decision-gate cases are now in blocks — `decision-deleted` both texts (`:359-369`, `:325-335`), `decision-file-deleted` (`:299-311`), `decisions-unset` (`:401-411`), `decision-file-linked` (`:313-323`), `decision-unlanded` (`:389-399`), `decision-rewritten` (`:291-297`, whose tail "that supersedes this one" is present once the line is read past 300 characters), and `w3-row-moved` shows the moved row as ok (`:371-377`).
- The "status is gone" text (`src/check.mjs:903`) is genuinely unreachable — `rewrittenRows` suppresses a status change when the new status does not parse (`src/decisions.mjs:239-240`), so the truthy `status` branch is the only one entered — and the record now says so, with the emptied cell going to the landing gate (`w3-status-gone`, `:379-387`). The retreat case is rightly named: from `active`, `statusMoves` allows every other form.
- The shallow "past an edge" text is held by `test/require-base.test.mjs:148-171` (`where they meet may be past an edge`) as the record says; the copy's runs show "not found" (`w8-shallow`) and then a found base (`w8-deepened`).
- The remaining W3/W5/W6/W7/W8 rows each have a block for every code: log (`:337-357`), current document (`:488-508`), core version both texts (`:468-486`), N and its old-row note (`:510-529`), floor 2 (`:531-541`), floor 4 all five (`:98-142`, `:543-553`), floor 5 both (`:555-580`, `:660-693`), floor 6 all four (`:164-253`, `:582-602`), floor 7 all four (`:255-275`, `:592-628`), floor 8 both (`:277-289`, `:630-636`), `--require-base` FAIL/note/invalid `codeToDocs`/no origin with and without the flag (`:638-757`).
- Counts recompute: 150 = 149 descriptions + the `codeExtensions` line; 149 − 140 = 9 = CHANGELOG + architecture page + the 7 release notes; the wiring counts move by exactly the descriptions added or removed (150 → 140 → 139/141/143/134); 8 log aids in 11 commits, from the 4th on.
- `logParts` cuts where the record says (`src/check.mjs:420-432`); the `[Unreleased]`-in-the-head mechanism is stated as the code works. Point 3 is right that only `log-unlisted` goes per file while reachable, entries, path prefixes and floor 6 use `sample()`. Point 4 now names both exceptions (`md-unread` `floors.mjs:331`, `axioms-changed` `:181`) and each remaining hint really does carry `MEANT`. Point 5 is right that `ignore` accepts `**` and `*` as a path (`src/profile.mjs:16-17`, `files` → `isPath`) while `ignoredBy` matches nothing (`src/check.mjs:62-66`), with no message about it (`f6-docs_repairs___`, `f6-docs_repairs_.md`).
- Point 1's measured costs are in the excerpt (`changelog-out`, `:84-96`): floor-4 aid, N aid, wiring 141, paths 1 (the base's own count), no command FAIL; D-1's text now matches `w4-core-rows`; the `ignore` line without `from` is now said (`:55`); the note's failing-row sentence now carries the one exception.
- Point 6's citation is right about the code: the comment at `src/governance.mjs:194-197` does say the core's folder counts also in a first onboarding, and `moved` compares against `template.core` (absent) — only the causal claim and the remedy in finding 3 fail.

P1 or worse: 2
