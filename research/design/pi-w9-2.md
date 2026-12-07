# Review: W9 record round 2 (`research/design/dex-w9-record.md`, `dex-w9-outputs.md`, `modes-impl.md` W9 note)

## What I checked

Read: `research/design/dex-w9-record.md` (all), `research/design/dex-w9-outputs.md` (all), the W9 note and the W3/W4/W6/W7/W8 notes in `research/design/modes-impl.md`, the W9 brief, round‑1 reports (`pi-w9-1.md`, `gemini-w9-1.md`), and the code each claim rests on: `src/check.mjs` (the 13 rows, `logFiles`/`logParts`, `descriptionDocs`, the paths/commands gates, `BASES`), `src/floors.mjs` (all six floors, `MEANT`), `src/decisions.mjs` (`rewrittenRows`, `statusForm`), `src/governance.mjs` and `bin/docaxioms.mjs:198-213` (report sections), `src/profile.mjs` (what `ignore` and `core.version` accept), `src/relaxations.mjs` (`differences`, `looserBudgets`), `src/onboarding.md` §2/§6/§7, `templates/docaxioms.json`, `docs/decisions.md` (AD‑7), `research/迭代方案.md` (AD‑7 外部实证). I compared every excerpt block against the message each row can emit.

Could not check: anything outside the repository (`/Users/rexxin/Development/Dex-w9`, `Dex-w9-origin.git`, `Dex-w9-probes` — the session is not trusted for that path), so I did not run `git`, `check`, or `onboard`, and I could not verify any raw‑output number, timing, commit index, or the two CHANGELOG line numbers (line 8, line 364), the 469 source files, the 19,515 files, or the 760a045 comparison. The excerpt is therefore the only evidence I can weigh for those, and I say below where it does not carry a claim. I also could not diff against `main` (no git), so "no code changed in W9" is taken from the brief.

## Findings

**1. P1 — the W3 decision‑row gate has four message codes that were never reported and are not named among the omissions, though the record says every message of the 13 rows was reported.**
`research/design/dex-w9-record.md:5` ("13 个检查行与它们的每一种消息"), `:50` ("没有报出的：W3 的'状态只往前走'"), `research/design/modes-impl.md:100` ("每一种消息…都报出了一次，只有'状态只往前走'没有造"); code: `src/check.mjs:879-888`, `:893-898`.

That row (`check.mjs:859`) emits seven codes, not two: `decision-file-linked` (`:880`), `decision-file-deleted` (`:884`), `decisions-unset` (`:887`), `decision-deleted` (`:894`, two texts, the `moved` variant at `:895`), `decision-status-moved` (`:901`, two texts), `decision-rewritten` (`:906`), `decision-unlanded` (`:910`). The excerpt shows only `decision-rewritten` (`dex-w9-outputs.md:291-292`) and `decision-unlanded` (`:333-334`). Four codes — deleting the D‑1 row, deleting `docs/decisions.md`, removing the `decisions` setting, and making the file a link — are producible by a one‑line change each on the same baseline, and none appears in any block (`dex-w9-outputs.md:288-338` is all the w3 blocks). So the record's single named exception is not the only one.

This matters because the record itself declares the acceptance unit to include every message; note that `modes-impl.md:99` only asks each check to report once, so the check‑row requirement is met and the finding is about the record's stronger claim, on which the owner is asked to close W9.

Fix: add the four cheap probes (delete the row; delete the decision file; drop/rename the `decisions` setting; replace the file with a symlink), or list them next to the status one and say why they were not made.

**2. P2 — the "no origin" row is presented as a `--require-base` case, but the excerpt shows that run did not pass the flag; the gate's own two messages are never shown.**
`research/design/dex-w9-record.md:43-45`; `dex-w9-outputs.md:583-611`; code: `src/check.mjs:1339-1364`, `src/floors.mjs:141-146`, `research/design/mode-agreed.md:56`.

Row 45 is chained with "同上" under the `--require-base` group. With the flag and no remote, `BASES` resolves `history.base` (`origin/main`), `p.baseline()` is degraded, and it pushes `base-degraded` — one FAIL row. The `w8-noorigin` block has no such row, so the flag was not passed; the block is a plain `check`. The gate's `codeToDocs is not valid` message (`check.mjs:1359-1361`) and the unnamed‑ref branch (`label` = `settings.join(", ")`, `:1353`) are also never shown. The claim the row does support (the history check and `codeToDocs` note instead of comparing with HEAD) is fine; the grouping is not.

Fix: move that row out of the `--require-base` group, and either run the flag without a remote or say the gate was not asked there; add one probe with an invalid `codeToDocs` if "the gate reported" is to include its second message.

**3. P2 — the governance report's `note` part and its whole first‑onboarding form were never shown, though "each section" is claimed.**
`research/design/modes-impl.md:100`; `bin/docaxioms.mjs:202-212`; `src/governance.mjs:216-233`; blocks `dex-w9-outputs.md:340-365`.

The report prints not only the four `said` groups but `note …` lines (`bin:212`, source `governance.mjs:186-215`: no baseline, invalid setting, unusable base profile, decisions file or prefix changed, first onboarding) and, in a first onboarding, the `looser than the template` wording and `nothing looser than the template` (`bin:203`, `:210`). All three w4 blocks compare against a base profile and none carries a note, so neither variant is in the excerpt. An invalid‑setting probe already exists (`f6-docs_repairs_`, `dex-w9-outputs.md:175-190`) and would produce the note.

Fix: run `onboard` on that probe (or on a base before `init`), or narrow the sentence to the four data sections and say the notes part was not exercised.

**4. P2 — "Dex 这次没有失败" for the paths gate is not supported by the excerpt, which excludes exactly that row.**
`research/design/dex-w9-record.md:61`; `dex-w9-outputs.md:5`, `:83-93`; code: `src/check.mjs:688-720`.

Option 2's cost says the CHANGELOG "从此当描述文档受检，路径与命令两个 gate 会读它（Dex 这次没有失败）". The command gate's outcome can be read off the `changelog-out` block (no such FAIL); the paths gate's cannot, because `dex-w9-outputs.md:5` says paths is one of the four rows left out. The gate is real work on that file: with `pathPrefixes` = `["docs/"]` (`templates/docaxioms.json:5`) it scans `descriptionDocs(p)` (`check.mjs:700`) and fails on any `docs/…` inline path that no longer exists (`:717`), i.e. precisely what a changelog of past releases holds. Whether the count stayed at the base's 1 is the whole difference between "an aid" and "an aid plus a gate failure" for the owner's choice.

Fix: include that run's `paths named in current documents exist` line in the excerpt, or state the count in the record.

**5. P2 — the explanation of why the "status is gone" message was not produced is contradicted by the code: no input can produce it.**
`research/design/dex-w9-record.md:50` ("W3 这一行仍是 ok（它的'状态没了'说的是缺格）"); `src/decisions.mjs:239-240`; `src/check.mjs:899-903`.

`rewrittenRows` suppresses a status change whenever the new status text does not parse (`unread` at `decisions.mjs:239`), and the status/landing gate reports that case. So an emptied status cell never reaches the `change === "status"` branch and the falsy‑`statusText` message (`check.mjs:903`) is unreachable — every valid status form is non‑empty. The reason the row stays `ok` is that guard, not that the landing gate "报…先". The conclusion (this message was not made up) is right; the reason is wrong, and it hides that the branch is dead.

Fix: say the row defers a status it cannot read to the status/landing gate, so its own "status is gone" message cannot be produced by any change; the record may then say so instead of "说的是缺格".

**6. P3 — "three `changed` lines each with `from`" is wrong for the third line.**
`research/design/dex-w9-record.md:47`; `dex-w9-outputs.md:362`.

The block shows `changed: {"set":"budgets","from":…}`, `changed: {"set":"card.maxLines","from":45,"now":60}` and `changed: {"set":"ignore","now":["docs/architecture.md"]}` — the `ignore` line is new since the base, so it carries no `from`, which is how `changedSettings` writes an absent side (`governance.mjs:139-151`).

Fix: "两条带 `from`，第三条是基线之后新设的".

**7. P3 — point 4 says the messages of floors 2, 4, 6, 7 and 8 all end with the shared hint; two of them do not.**
`research/design/dex-w9-record.md:67`; `src/floors.mjs:331`, `:181`.

`md-unread` ends "if it holds documentation, stop leaving it out" and `axioms-changed` ends "check that a new decision row records the owner's words for this change" — neither carries `MEANT` (`floors.mjs:18`). The rest of the point (which examples fit, and that floor 2, floor 6 and floor 7's `core.source`/same‑version pin do not) is right, and it now covers the three floor‑7 messages round 1 asked for.

Fix: "底线 4、8 与底线 2、6、7 的大部分消息"; name `md-unread` and `axioms-changed` as the exceptions.

**8. P3 — "决策行 D-1 记下后两项" contradicts D-1's own text in the excerpt.**
`research/design/dex-w9-record.md:13`; `dex-w9-outputs.md:346`.

The setup list is "旧索引、架构页、设计页与 CHANGELOG；决策行 D-1 记下后两项". The base row reads "The changelog and release notes are records; the architecture page follows `src/`" — the changelog and the architecture page, not the design page and the changelog. Nothing turns on it, but it is the only description of what the baseline decision records, and points 1 and the floor‑4 evidence refer back to that classification.

Fix: "决策行 D-1 记下变更清单与版本说明算记录、架构页跟 `src/`，落点是索引的 Settings 节".

**9. P3 — the note says the old and new code's failing rows are the same; the record says they differ by one.**
`research/design/modes-impl.md:100` ("在这份存量项目上新旧代码失败的行相同") vs `research/design/dex-w9-record.md:17` ("只差一项", the pinned‑commit row, "与新检查无关").

The record is the accurate one. The note's sentence is the one a reader will quote when asking whether the new checks add failures, so it should carry the exception.

Fix: "只差与所测检查无关的一项：旧代码运行时的检出提交与副本 pin 不同".

**10. P3 — the excerpt's two blanket statements about what it contains are false, and one of them is why finding 4 cannot be settled from it.**
`research/design/dex-w9-outputs.md:5`; blocks `dex-w9-outputs.md:7-55`, `:378-387`, `:252-263`.

It says every `core files are the pinned version` FAIL in a run is the commit pin; but `w5-core-version`'s FAIL is the probe's own version pin (`pins docaxioms version 0.0.9 …, but the docaxioms running is version 0.1.0-alpha.0`) and `f7-dir`'s five include three "`core.files` … does not exist". It also says the four base‑failed rows (links, paths, reachable, wiring) are left out, while `natural-steps` prints the `reachable` row throughout (136, 137) because its count moved. That inconsistency is what leaves the absence of a `paths` row in `changelog-out` ambiguous.

Fix: say a `core files are the pinned version` FAIL is the commit pin *unless the probe changed `core.*` or the version*, and say the four rows are shown when their count differs from the base's run (or drop them consistently).

## Checked and sound (no finding)

- The 13 rows are the right 13 (`check.mjs:859, 1001, 1029, 1085, 1108, 1148, 1179, 1186, 1193, 1200, 1207, 1214`, `BASES:1339`); the `codeToDocs` row is pre‑existing, as the record now says; every row has a block in the excerpt.
- The round‑1 gaps are closed by the excerpt: `log-deleted` (`:296-306`), earlier‑dated‑record edit (`:308-316`, the same message text as the head case — correct), `current-doc-deleted`/`-unread` (`:402-408`, `:388-400`), `core-version-removed`/`-lowered` (`:368-386`), `budgets`, `reachable`/`entries`/`path-prefixes`/`init-docs`/`log-unlisted` (`:95-139`, `:443-453`), `base-from-head`/`base-unresolved` (`:455-480`, `:548-581`), all four floor‑6 and all four floor‑7 codes (`:161-272`, `:482-528`), both floor‑8 codes, the old‑row note (`:420-429`), the require‑base FAIL/note/shallow/deepened cases (`:538-581`, `:613-642`).
- The counts that round 1 could not close do close: 150 = 149 descriptions + the `codeExtensions`‑empty line (`check.mjs:1123`, `:1143`); 149 − 140 = 9 = CHANGELOG + architecture page + the 7 release notes that floor 4 reports one by one (`floors.mjs:126`); the wiring counts in every probe move by exactly the descriptions added or removed (150 → 140 → 139/141/143/134).
- `logParts` does split at the first heading whose text holds `YYYY-MM-DD`, keeping the earlier text as the head compared with `===` and allowing records only to grow at either end (`check.mjs:415-432`) — point 1's mechanism is stated rightly, and the `[Unreleased]`/line‑8/line‑364 part is exactly what I could not read.
- `pathPrefixes` reported as `now:null` for the "换成 src/" probe is *not* a contradiction: `differences()` only emits a removed prefix (`relaxations.mjs:118`), and an added prefix is "stricter" by design.
- Point 3 is right that only `log-unlisted` goes per file while reachable, entries, path prefixes and floor 6 use `sample()` (`floors.mjs:124`, `:325-331`); point 5 is right that `ignore` accepts a glob as a path (`profile.mjs:15-18`) and then matches nothing (`check.mjs:60-65`), with no message — including the `docs/repairs/**` and `docs/chrome-web-store/*.md` blocks.
- Option 2's measured costs are in the excerpt (`changelog-out`, `dex-w9-outputs.md:83-93`): floor‑4 aid, N aid, wiring 141. Floor 4 is a gate for balanced and delegated after W12 (`modes-impl.md:109`, `mode-agreed.md:44`), the command gate does read descriptions (`check.mjs:741`), and `onboarding.md:95` really does say a change list goes into `log`, so the recommendation to keep reporting and add one sentence to §2 (`onboarding.md:37`) is sound. Its AD‑7 citation is also consistent with the plan's own use ("AD‑7 外部实证", `research/迭代方案.md:91`).

P1 or worse: 1
