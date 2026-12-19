# Discussion brief 4: the same cause, at its three boundaries (docaxioms, graph step 7)

You are a read-only design partner. Do not edit files, build, run tests or create temporary folders. Your final reply must be the whole answer, in Chinese. The real code is changed only when all three of us agree.

src/, bin/ and test/ here are the proposed form, working. round4.diff is what changed since the form you both disagreed with (codex-graph-step7-structure3.md, pi-graph-step7-structure3.md); graph-step7-structure-brief3.md holds the plan before it.

Both answers named one cause: a "no" that the evidence does not prove. All points were taken. The contract is now: **a negative is said only by what can prove it.**

| Point | Now |
|---|---|
| Pi: a link to what may not be looked at was "outside" or absent | `inside()` throws for it; only a path proved absent, or a link in a circle, goes on |
| both: only EACCES and EPERM were unknown | `notThere(error)` lists the errors that prove absence (none there, or no such name possible); every other one is unknown |
| codex: a document moved into an unread folder of history was "not added to history" | the finding keeps what is proved (not at its path) and says that whether it was retired is not known |
| both: empty lists of files were sure: log, budgets, sections, source code, `pin --write --all` | `p.asRead(text)` adds that not every file was read, and which; these are all the messages that conclude "none" from the list of files |
| codex: `pin --file`, `--pin` on an unread document said "no pin found" | status `unreadable`, with the path and the reason; exit 1 as before |
| both: an unseen pin target was `missing` in JSON; a target that can be looked at and not read stopped all pins | status `unreadable`, code `pin-unreadable`, around the whole judgement of one pin |
| codex: column 5 | `mappings` carries `compared` and `reason` like the others and is printed by them; with no mapping it is compared, and "none" |
| codex: only the first unread place was kept | all are kept |
| Pi: `write` took any argument | `scratchRepository(root, commit)` makes the index itself and gives only `checkout(paths)`, with names on standard input |

Kept, with the reason:
- A document that is there and cannot be read (mode 000) stops the pins of `impact` as a whole: without it there is no graph. The command fails and says why, `start` shows the other parts. Nothing is called none.
- `check`: one link into an unread folder ends the link check as ERR, as you both accepted.
- `garden` fails and names the path when the stage card's folder may not be looked at, instead of leaving the card out.
- The three limits of brief 3.

Answer: (1) does each row hold in the code; is there still a place where something unread becomes "none", "0", "no file", "gone" or "up to date"? Please look for all of them now, through every user of `p.all`, `p.code`, `p.currentDocs`, `p.agentFiles`, `has`, `isFile`, `present`, so that this is the last round on this cause. (2) Is any working command broken in ordinary use, where everything can be read? (3) Severity of each remaining point: P1 = wrong in ordinary use.
End with one line: AGREE, or DISAGREE and what must change. Minor points do not need a DISAGREE: list them, and they will be done.
