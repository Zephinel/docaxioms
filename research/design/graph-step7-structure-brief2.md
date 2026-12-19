# Discussion brief, second round: graph step 7, one structural plan from the root causes (docaxioms, branch graph-step7, f3609f5)

The owner asked the three of us (Claude, codex, Pi) for one complete plan that repairs the causes, structurally and systematically, instead of patch after patch; Claude then implements it, and review and repair repeat until no major problem is left. Read-only: do not edit, build, run tests or create temporary folders. Your final reply must be the whole answer, in Chinese, short.

Read: src/git.mjs and every caller of it, src/impact.mjs, src/start.mjs, `source` in src/manage.mjs, `mappingOutcome` in src/check.mjs; the revised prototype in structure.diff and reads.test.mjs at the root of this copy; the reviews of the finished commit: codex-final.md and pi-final.md at the root.

## Every finding so far, by cause
A. **git is run from anywhere with any arguments.** What a reading needs (writes nothing, sees every untracked file, is complete) was left to each caller to know. From this came: the index written by status, then by diff, the split index, the submodule, the file monitor; untracked files hidden from `impact`, and still hidden from `init` and `update` (`source`); and codex's P1-1, a submodule's changes hidden by `ignore = dirty` (seen by running: "Uncommitted changes: none"): what git answers depends on settings of the user and the repository.
B. **"Not known" can look like "nothing".** git's warning was dropped by the one function that runs it, so each caller had to remember to look; an invalid profile setting is removed before a reader sees it, and the refusal stood in the CLI and in `start`, not in `impact`. From this came: no changes reported for a folder git cannot open (repaired for `start` only: `check` still prints `ok` for "code changed, but the documents mapped to it did not" and `impact` says nothing, seen by running), and the invalid mapping shown as compared.
C. **One part's failure took the others.** `start` is made of parts that each fail alone, but the profile was read before all of them. From this came codex's P1-2: with docaxioms.json in a merge conflict there is no brief at all (seen by running: exit 1 and a JSON error).
D. **Tests followed the cases.** Each covered the one case found, so the next command or kind of repository was open again. codex's P2 belongs here: a test that only looks for writes passes when nothing was read.

Both of you accepted A to D in round 1 (codex AGREE with changes, Pi DISAGREE on points 1 to 4; codex-structure1.md and pi-structure1.md at the root). To B belongs also: a default used in place of an invalid setting.

## What was run of your round 1 points, and what was done
| Point | Seen by running | Now |
|---|---|---|
| Both: a list of command names lets `config a b`, `hash-object -w`, `symbolic-ref HEAD x` write | true | each command that can write is allowed only in its reading form; `gitScratch` runs init, read-tree, checkout-index and nothing else |
| Both: the project's file list drops `missed`; without a base no command names the folder | true for check, impact, garden, onboard, pin | `project()` carries `missed`; all six commands print it, with and without a base; `pin` no longer says "all pins" |
| Pi: no `codeToDocs`, or the pins/links column, still shows "none" | true | in `impact` every column built on the changed files is `compared: false` with the reason, and keeps what it did find |
| Pi: one English phrase is too little | partly: git runs under LC_ALL=C, so the words are fixed; but for a *tracked* folder it prints `src/x.js: Permission denied` and leaves the file out of the diff | both are recognised. Not all of stderr: warnings on line endings lose nothing |
| Both: an invalid optional setting falls back to a default in `start` | true for history.base and card.maxLines; not true for openUntil (its whole object goes, and the plan says why) | the part that reads the setting names it and uses no default; the other parts stand |
| codex: one baseline difference read twice | true | `p.changedSince(base)` is asked once and shared by check and impact; `touchedFiles` keeps its own meaning |
| codex: garden's public function drops invalid settings; HEAD that cannot be read looks like no commit | true | `gardenManifest` and `impact` refuse by one function, `refuseInvalid`; HEAD is read by `commitOf` |
| codex: `update` says no entry names `start` when one cannot be read | by reading | it says which could not be read |
| codex: positive assertions for every command | true | each has its exit code and a result only a real reading gives |

## Left out, with the reason
- A file system error taken for "not there" (check.mjs:124, floors.mjs:378, onboard.mjs:25): an unreadable folder is now named by every command, which is what a user needs to know; a link into it is already reported as broken, not as fine.
- The same question asked of git twice with the same answer (show-prefix, the shallow edge, the index list, the base tree): no wrong result comes of it, and joining them touches code this step does not.
- A candidate name with a line break in onboard: an odd name.

## Result
7 of the 11 property tests fail on f3609f5, the other 4 (reading changes nothing) hold there too; the related tests pass; the full check and about 57 deliberate breakages are running now. For a user: as in round 1, and the six commands name what could not be read. No gate is added; a gate that compares with the base by `git diff` now fails as "not run" when a tracked folder cannot be read, where it passed without having looked.

## Please answer
1. Is each of your round 1 points settled by what structure.diff does? Name those that are not, by file:line.
2. Is there a new P1 in the prototype: wrong in ordinary use, or a working command made to fail?
3. Do you accept what is left out? If not, give the ordinary case in which a user is misled.
4. End with one line: "AGREE" if it can be implemented as written or with the small changes you name, otherwise "DISAGREE: <the point>".
