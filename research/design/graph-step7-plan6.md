# Step 7: plan for the second repair (draft 3, agreed)

Found by the review of the finished form and confirmed by running: one P1 and several P2. They have four causes. The contract stays: a negative is said only by what can prove it.

## 1. What git printed is judged by a list of known bad texts (P1)

`unreadPlaces` in src/git.mjs knows "could not open directory" and "Permission denied". A refusal by macOS privacy control ("Operation not permitted") or a disk error passes as a whole read, so `start` can say "Uncommitted changes: none".

Turn the default round, in that one function: a line on standard error that is not known to be harmless makes the read incomplete. This holds for every read command that succeeds and looks at files of the working tree: status, diff, ls-files, blame, hash-object, check-ignore. For the commands that read only objects, references or configuration, a comment beside the list of read commands says why they are not in it.

- Harmless, matched as a whole line, in one short list, each with its reason: line endings to be changed, both ways, in the older wording (with its second line "The file will have its original line endings in your working directory") and the newer one ("in the working copy of '…'"); rename detection skipped, exhaustive or inexact, with its line on renameLimit; "could not freshen shared index". Nothing on a refused ignore file, attributes file or index is harmless.
- `GIT_TRACE*` variables that print to standard error are taken out of the environment where git is started, with the other variables there; "trace:" is not in the list.
- A gap is of one of two kinds. **Placed**: the line names a folder or a file, kept under exactly that path. A file that was refused is a gap for that file, not for its folder; a `.gitignore` that was refused is a gap for its folder, as it decides what is in it. **Not placed**: any other line; it has no path and may concern any file. An ignore file that holds for the whole project (`.git/info/exclude`, the one `core.excludesFile` names, or a `.gitignore` above the project's folder) is of this kind, though the line names it. Git names some paths from the repository's root and some from the folder it runs in: they are turned into paths of the project in this one function, and a path outside the project is not placed. A line is never used as a path.

## 2. Membership of the file list is worked out by callers from "not in the list"

Confirmed: a conflicted document is in the list three times, so its pin counts three times (also on main); an anchor pin to an existing document in a folder that cannot be listed says "not a current document" (also on main); `pin --file` on a document that .gitignore leaves out says "unreadable" because of an unrelated folder; a folder that `ignore` in docaxioms.json leaves out still counts as not read.

In `project()`:
- the list has each path once;
- for the list, a place that the present profile's `ignore` leaves out is no gap. The check that protects the files of the base goes by its own rule: a gap that it meets in such a place still counts there, and is said;
- one function answers for one path, in this order: known to be left out (by `ignore`, history, the core, its name, a link, or git's ignore rules) is "not a current document"; in the list is "current"; itself not to be looked at, at or below a placed gap, or any gap that is not placed, is "not known" with the reason; else "not a current document". `inspectAnchor` and `pin --file/--pin` both use it, and `unsearched` goes. A "not known" found here is among the gaps the command names.

## 3. A conclusion is qualified before all gaps are known

Confirmed: the budget note says "match no document" without the limit, because the walk over ignored folders, which finds the gap, runs in a later check. The gaps are collected before the first check runs: the walk is made when `check` starts, through the cache that is there (`hiddenIn`), with its early return when there is no base, and the check that needs it uses that result. The walk made early keeps what it gave or the error it met: an error is reported by the check that needs the walk, as now, and stops neither the others nor the run. No other look that can add a gap may first happen inside a check (`logFiles` has one); if one does, it moves forward too. No text is changed after it is made.

## 4. `update` treats an entry that it may not read as one that does not name the command

Confirmed with an entry that is a link out of the project. An entry is absent, read, or there but not read (a link out of the project, a broken link, a folder, a refusal), told apart with `lstat` on the path itself and `inside()`; the last joins the entries already named as not read. Nothing outside the project is read. When any entry names the command, nothing is printed, as now.

## Small

`impact --json` gives `mappings.reason` also when only the base is missing. `baseOnly` stays and the two texts go by it, so that `impact` and `start` print what they print now, also with several mappings whose bases differ.

## Not in this repair

GUIDE does not say that a paused or delivered mark must end a paragraph or heading, not a table cell. That is wording of GUIDE: the owner decides.

## Tests

One test per cause, written first and seen to fail, at the boundary: real refusals where the system allows it, else a git that prints the text. Also: a line that cannot be placed, a refused file whose neighbour is still judged surely, a place left out by the present `ignore` that the base protects, an ignore file for the whole project that is refused, a project in a folder below the repository's root, and a walk that fails at its start while the other checks still report. Harmless warnings (a file with CRLF under core.autocrlf) must not make a read incomplete. `npm run check` passes; where everything can be read, the output of every old command stays as on main, except that a conflicted document counts once.

## Agreement

Draft 1: codex and Pi agreed on the four causes and each asked for changes; draft 2 took them all in. On draft 2 codex asked for two more, taken in as it asked: an ignore file for the whole project is a gap for all of it, and an error of the early walk stays with its check.
