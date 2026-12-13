# W20 fixes review — round 2

**Verdict:** both round-1 defects fixed. P1 gone. Remaining: 1 P2 (guide still over-promises by the base requirement), 4 P3, 0 P1.

## What I checked

- `git show HEAD` = brief only (7847c50). Real remediation is a3851d9; reviewed it in full, then swept `git diff main...w20-fixes -- src test` whole.
- Read: `src/onboard.mjs` 370–415 and 590–720 (`run`/`step`/`skip`/`reads`), `src/git.mjs` (whole), `src/baseline.mjs` 60–160, `src/garden.mjs` 95–175, `src/check.mjs` 1367–1375, `src/floors.mjs` 322–365, `bin/docaxioms.mjs` 60–70 and 174–240, `src/onboarding.md`, both new tests, `test/findings.test.mjs` 95–142, `test/upkeep.test.mjs` 12–17, `core/GARDEN.md` 9, `README.md:37`, `templates/`, `docs/decisions.md`, research records.
- Read-only git, git 2.54.0 (Apple Git-157), run in this repo:
  - `printf 'check.mjs\n' | git -C src hash-object --stdin-paths` → `fatal: could not open 'check.mjs'`; with `git -C src ls-files --stage check.mjs` blob `d9415049…` and prefix `src/`, `printf 'src/check.mjs\n' | git -C src hash-object --stdin-paths` → `d9415049…` (same blob). **Fix reproduces the index blob for a project-relative path.**
  - `git -C src ls-tree -r -z HEAD -- .` → `ask.mjs`, … (project-relative); `git -C node_modules/@inquirer/ansi ls-files -z --others --ignored --exclude-standard` → `LICENSE`, … (project-relative). So `prefix + ignored path` is the right input, and matching/reports stay project-relative.
  - `printf 'src/check.mjs\n\n' | git hash-object --stdin-paths` → one hash, exit 0: the trailing newline adds no empty path, so `hashes[at]` stays aligned with `ignored[at]`.
  - Check name vs `test/upkeep.test.mjs` `GARDEN` and `test/findings.test.mjs` key: byte-identical (verified by comparison); `COMMITS = 10`, `MAPPINGS = 3` (`src/garden.mjs:53-54`), finding text "10 or more commits" ⇒ "after 10 commits" is right; "from the first commit if there is none" matches `since: "the first commit"` (`src/garden.mjs:133-135`).

## Findings

### P2 — the guide still promises coverage for any file git tracked; the check only knows the base tree

`src/onboarding.md:12` vs `src/onboard.mjs:394-397`, `src/baseline.mjs:75-77`.

Rule now: "A file git tracked can stop being tracked when you move it where `.gitignore` matches it. Once the move is staged, `onboard` fails on each such file that keeps its name and text". "A file git tracked" is unqualified. Implementation builds `gone` only from `ls-tree … base`, where `base` is the merge base of `HEAD` with `history.base`.

Evidence: a path tracked only after the merge base (a document the agent commits on the onboarding branch, then reorganises) is in no base tree; once staged into an ignored place it is in no index either, so `gone` never holds it and nothing is compared. onboard passes. Reader was told the tool checked it. Same class round 1 rated P2; round 1's own proposed wording ("a regular file the base tracked") carried the qualifier that round 2 dropped.

Fix: "…`onboard` fails on each ignored, untracked file that keeps the name and text of one the base tracked at a path the index no longer has; check a copy you renamed or edited, and a file the base did not track, yourself."

### P3 — the W20 record's status line still says open

`research/design/dex-w20-record.md:3` `Status: open (W20 发现的两项待修；试跑本身已做完)`, while the addendum at `:51` says 第 1、2 项已修, and `:47` still ends 要修. A reader who reads only the status concludes both fixes are outstanding.

Fix: set the status to the resolved wording (or put the dated note under line 3).

### P3 — the root-project test's `lost()` hides a failed step as "nothing found"

`test/onboard.test.mjs:1218` filters only `code === "untracked"`; `step()` turns a throwing step into `check-not-run` (`src/onboard.mjs:605-610`). So every negative assertion (`:1219`, `:1234`, `:1238`) also passes when hashing threw. The last one (`:1237-1238`, gone-name file with other text) is the only place where a candidate exists and content is compared, so a regression that keeps the batch hash broken passes there. The subfolder test already filters both codes (`:1271`).

Fix: filter both codes in `lost()`, as the subfolder test does.

### P3 — the design record still quotes the old garden check name

`research/design/modes-impl.md:165` "garden：新检查 “gardening is not due…”". Round 1 (Pi) asked for a superseded note; round 2 fixed only `dex-w20-record.md`. Records may keep original wording, but this one names the *registered* check by a name that no longer exists.

Fix: one clause, "（检查名 2026-12-13 改为写规则本身，见迭代方案）".

### P3 — the subfolder test covers the wrong-file variant only

`test/onboard.test.mjs:1243-1274` puts a same-named, other-text file at the repository top, so the old code hashed the wrong file and silently reported nothing. The other old failure — no file at that path at the top, `hash-object` fatal ⇒ whole step `check-not-run` — is not covered. Both are fixed by the same line, but only one is held.

Fix: a second fixture (or drop the top-level `docs/history/reviews/run.log` in a variant) asserting a finding, not `check-not-run`.

### Nit (P3)

- `src/onboard.mjs:406` strips `/\n$/`; the repo's idiom for this line is `/\r?\n$/` (`src/git.mjs:62`, `src/floors.mjs:330`). Harmless today; align for one way of doing it.
- `src/onboard.mjs:378` is 135 characters and breaks a clause mid-sentence ("…Without a base, nothing" / "is compared…"), where the two lines above it wrap at 114/119. Rewrap.

## Round 1 remediation

| Round 1 finding | Round 2 |
|---|---|
| P1 subfolder `hash-object` paths | **Fixed.** Prefix taken once, applied only to `hash-object` input; matching, message and `file` stay project-relative. Confirmed by blob equality above; the new fixture fails on the old code (the top-level twin has other text, so the old code reports nothing rather than erroring) |
| P2 guide over-promises | Timing and the name-and-text match added; renamed/edited copies now named as the reader's job. **Base qualifier still missing** — see P2 above |
| P3 function comment | Fixed: comment states base path gone from index + same name + same text on disk, where git ignores it |
| P3 `entry()` three `indexOf` | Fixed |
| P3 tests: subfolder, committed, other-text | Added; committed state and the other-text negative both present. "No base" not added (covered incidentally by non-git fixtures). Subfolder test has one of the two old failure shapes — P3 above |
| P3 garden name (Pi) | Fixed, matches `core/GARDEN.md:9` and the `COMMITS`/`MAPPINGS` thresholds; both test references in sync |
| P3 W20 record notes both fixed | Done for the body; status line stale — P3 above. `modes-impl.md` not touched — P3 above |
| P3 second remedy for a deliberate drop | Not taken. Accepted: message still ends at `git add -f`, so a `git rm --cached` + ignore batch is told to undo itself. Product decision recorded in the brief; not counted |

## Accepted, not counted

- `ok  gardening falls due after 10 commits …` reads as a statement of the rule, not of a good state, where other checks' names are the claim the tag affirms. Round 1 asked for exactly this wording; it fixes the original contradiction and `aid`/`note`/`FAIL` all read right.
- Out of scope, pre-existing on `main`: `src/onboarding.md:93` still says "Rename one written in other letters" / "keep one … then delete the other", while the tool's own message for `agent-file-ambiguous` says only "keep one" (`src/onboard.mjs:362`). `research/design/pi-lo4.md:72` records the overwrite hazard on a case-insensitive disk. Not introduced or touched by this branch; I did not re-verify it.

## Evidence limits

Read-only review. No test, build or `onboard` run, no fixture created — so `npm run check` passing, the two new tests' green status, and end-to-end CLI output are unverified (traced only). `/Users/rexxin/Development/Dex-w20-*` is outside the folders this session may read, so the 123/0/0 counts are unverified again. Attribute/eol filters applied by `hash-object` remain the brief's known limit; no file in this repo differs from its blob, so I could not test it.

P1 or worse: 0
