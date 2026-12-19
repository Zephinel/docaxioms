# Discussion brief: graph step 7, one structural plan from the root causes (docaxioms, branch graph-step7, f3609f5)

The owner asked the three of us (Claude, codex, Pi) for one complete plan that repairs the causes, structurally and systematically, instead of patch after patch; Claude then implements it, and review and repair repeat until no major problem is left. Read-only: do not edit, build, run tests or create temporary folders. Your final reply must be the whole answer, in Chinese, short.

Read: src/git.mjs and every caller of it, src/impact.mjs, src/start.mjs, `source` in src/manage.mjs, `mappingOutcome` in src/check.mjs; the prototype in structure.diff and reads.test.mjs at the root of this copy; the reviews of the finished commit: codex-final.md and pi-final.md at the root.

## Every finding so far, by cause
A. **git is run from anywhere with any arguments.** What a reading needs (writes nothing, sees every untracked file, is complete) was left to each caller to know. From this came: the index written by status, then by diff, the split index, the submodule, the file monitor; untracked files hidden from `impact`, and still hidden from `init` and `update` (`source`); and codex's P1-1, a submodule's changes hidden by `ignore = dirty` (seen by running: "Uncommitted changes: none"): what git answers depends on settings of the user and the repository.
B. **"Not known" can look like "nothing".** git's warning was dropped by the one function that runs it, so each caller had to remember to look; an invalid profile setting is removed before a reader sees it, and the refusal stood in the CLI and in `start`, not in `impact`. From this came: no changes reported for a folder git cannot open (repaired for `start` only: `check` still prints `ok` for "code changed, but the documents mapped to it did not" and `impact` says nothing, seen by running), and the invalid mapping shown as compared.
C. **One part's failure took the others.** `start` is made of parts that each fail alone, but the profile was read before all of them. From this came codex's P1-2: with docaxioms.json in a merge conflict there is no brief at all (seen by running: exit 1 and a JSON error).
D. **Tests followed the cases.** Each covered the one case found, so the next command or kind of repository was open again. codex's P2 belongs here: a test that only looks for writes passes when nothing was read.

## Plan (Claude), running as a prototype
1. src/git.mjs is the only door. One function starts git, with the settings that keep it from writing, as `-c` options (so no lowest git version, and a submodule gets them too). `git()` runs only commands on a list of those that read, and throws for any other; the scratch repository of the floors check uses `gitScratch`. It also adds to every `status` and `diff` what makes the answer whole whatever the settings: `--untracked-files=all`, `--ignore-submodules=none`.
2. `git()` reads whole or throws, as A6 asks of a command that fails. A caller that can pass on "part was not read" uses `gitPartly` and gets `missed`. There are four: uncommitted changes, changed files, the project's file list, the ignored files in onboard; each says it, or a check beside it does.
3. The questions about the work tree are answered there, once: `uncommitted` (start, impact, and now `source`) and `changedFiles` (check, impact), which says what it missed.
4. `impact` itself refuses an invalid profile; the CLI and `start` no longer do it for it. For `start` the profile is one more part that can fail: without it the changes, the branch and HEAD still stand, and every other part says why.
5. Tests by property, not by case: every reading command times every kind of repository, comparing every file of the project and of `.git/`; "only reads" and "never nothing" each at the door; and each asserts that something was read.

Result: the full check passed before codex's findings were added (1016 passed, 0 failed) and is running again; the tests it already had pass unchanged; of the 9 new tests 5 fail on f3609f5; output and exit code of check, impact, garden, onboard, pin and hooks equal those of main on two real projects.

## What changes for a user
Only where something was wrong: `init` and `update` refuse a checkout with hidden untracked files; `check` and `impact` add a note when a folder could not be read; `check` and `impact` see a submodule's changes also where `ignore` hides them; `start` exits 0 with a brief when docaxioms.json is missing or unreadable. No gate is added.

## Please answer
1. Are A, B, C and D the real causes, and is a finding of yours not covered by them? Say which and what cause it has.
2. For each of the 5 points: agree, or what must change, with an ordinary example. Is something in it more than the causes need? Name what to leave out.
3. Where else in src/ can "not known" still look like "nothing" in ordinary use, or is a question asked of git in two places? Only what you can point to by file:line. This is the one sweep for the class, so be complete.
4. End with one line: "AGREE" if it can be implemented as written or with the small changes you name, otherwise "DISAGREE: <the point>".
