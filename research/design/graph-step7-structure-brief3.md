# Discussion brief 3: why "unread" became "none" again (docaxioms, graph step 7)

You are a read-only design partner. Do not edit files, build, run tests or create temporary folders. Your final reply must be the whole answer, in Chinese. The owner asked for a plan from the root cause that all three of us agree to; the real code is changed only then.

src/, bin/ and test/ here are the proposed form, working; round3.diff at the root is what it changes since the code you last reviewed (codex-graph-step7-final2.md and, if there, pi-graph-step7-final2.md hold those reviews).

## What was found, and run

| Claim | Run |
|---|---|
| only a new file inside a submodule, with status.showUntrackedFiles=no of the user or of the submodule: start says none | true for both |
| no base and an unread folder: "matches no file" | true in check, impact and start |
| the only stale pin is in an unread folder: "Settle first: 0", "Review now: 0", columns 1, 3, 4 "none" | true (the first line of impact did say that not everything was read) |
| update says no entry names start when one may not be looked at | true |
| Pi: with status.renames=false a rename is shown as deleted and added | true |
| Pi: what may not be looked at is called "does not exist", "is gone", "no current decisions file" | true, in check, pin, impact, onboard |

## Cause

The rule "unknown is not none" was there, but each reader had to remember to add it: `p.missed` and `changedSince().missed` were two answers, and each column chose whether to look. The same for settings: options given to the first git command do not reach the one git starts in a submodule.

## The change

1. `project()` owns one answer. `missed` covers the folders git could not open and the listed files that may not be looked at (a folder with r and no x); `changedSince(base).missed` always includes it, with or without a base.
2. Every column of `impact`, pins too, is printed by one function that takes the reason, and "none" is printed only without one. `start` does the same: no zero for pins when something was not read. In JSON `pins` stays a list; `header.missed` holds for every column.
3. What git must not be led by is a setting (`SETTINGS`), which submodules inherit; only `ignore` of a single submodule still needs an option.
4. Git writes only in a repository that `scratchRepository` made itself and holds; there is no writing function that takes a folder.
5. `has`, `isFile`, `isFolder` and `present` never answer "no" for a path that may not be looked at (`unseen(error)`: EACCES, EPERM): they throw, and name the path. So no message of any check can call it absent, and a new one cannot either. A check that is stopped by it ends as ERR and the others run (A6); where one path would take other results with it (one pin, one mapped document, one document of the base, the decisions column, the list of files) it is caught there and named.
6. Tests cross the conditions: base or none × folder that cannot be listed or only not looked into × in the index or not × start, impact, check, pin.

## Left, with the reason

- In `check`, one link into an unread folder ends the link check as ERR, so its other findings wait until the folder can be read. The run fails with or without this change; before, it said that the file does not exist.
- A submodule inside a submodule, hidden by `ignore` in the middle one's own .gitmodules.
- Files the user marked assume-unchanged or skip-worktree: git is told not to look.

## Answer

1. Is the cause right, and does each of 1 to 6 remove it rather than cover a case? Name any place that can still say "none", "0", "no file" or "up to date" where something was not read.
2. Does anything here break a working command in ordinary use?
3. Is something in "Left" wrong in ordinary use?
End with one line: AGREE, or DISAGREE and what must change.
