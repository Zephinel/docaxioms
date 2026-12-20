# Plan and implementation brief: "not read" is never "none" (docaxioms, graph step 7)

Contract: **a negative ("none", 0, "no file", "gone", "ok", "up to date") is said only by what can prove it.** Three boundaries carry it; no check carries it alone.

The working tree holds a half-done draft of this plan (git diff against HEAD, test/reads.test.mjs new). It is material, not a given: keep what fits, replace what does not. Where the draft adds a try/catch per place, prefer the boundary.

## 1. Paths (src/check.mjs)

- `notThere(error)` lists the errors that prove absence: ENOENT, ENOTDIR, ENAMETOOLONG, ERR_INVALID_ARG_VALUE (a NUL in a name). A link in a circle (ELOOP) counts as broken, as before. Any other error throws, naming the path.
- `has`, `isFile`, `isFolder`, `present`, `inside`, `realPath`, `actualPath`, `exists`, and onboard's `there` follow it; none has a catch of its own that answers "no". `exists` also serves the project folder and docaxioms.json in bin and manage (init, update).
- An unreadable item is kept to itself where others would go with it: one pin (status and code `unreadable`), one mapped document, one document of the base, the decisions column, the list of files.

## 2. The file list and searches

- `project()` gives one `missed`: every place not read, each once; `changedSince(base).missed` includes it.
- `p.asRead(text)` qualifies a negative that rests on the file list, **also when the list is not empty**: "no log names it", "the logs hold no Garden: line" and the count since a Garden: line, no file matches log/budget/section/mapping, no source code, `pin --all`.
- These findings stay, qualified; they are not suppressed. Reason: one folder that the user can never read (a database's data folder) would otherwise silence the aids for good.
- `pin --file/--pin`, for an entry that matched no pin: the document was searched, or is known to be out of scope (not there, not a current document), keeps `no-match` and its words; only one whose place in the list is not known, because it may not be looked at or because the list is not complete, is `unreadable` with the reason. Where everything can be read nothing changes.

## 3. Results

- `mappingOutcome` returns its own `reason` (why not compared in full); `impact` column 5 and `start` read it and work out nothing again.
- The runner of `check` puts `missed` on each result when something was not read (the key is absent otherwise). The text says it once at the top, and prints `part` where it would print `ok`. Exit codes do not change (AD-7). The separate note in src/floors.mjs goes.
- `onboard`: one note, "not everything was read, so no step covers it: …", which covers the suggestions too. `garden`: the line it prints now, before the counts.

## 4. Git (agreed before, unchanged)

One door, reading forms only, settings that submodules inherit, `scratchRepository(root, commit)` with only `checkout(paths)`.

## Kept as it is

- A document that is there and cannot be read (mode 000) fails `impact` and `pin` with its name and the reason; `start` shows the other parts.
- One link into an unread folder ends the link check as ERR. `garden` fails when the card may not be looked at.
- Limits: a submodule in a submodule hidden by the middle one's own .gitmodules; assume-unchanged and skip-worktree.

## Done when

- Where everything can be read, the output of every command is the same as at commit 2d4ffcc, but for `start` and the JSON keys `missed`.
- test/reads.test.mjs covers, by property: every command × every kind of repository changes no file; base or none × folder not listable or not enterable × in the index or not; two logs of which one is unread; an import, a link and a pin into an unread folder; `--file`/`--pin` on a folder that can be entered and not listed; a mapping whose document alone cannot be resolved; the labels and JSON of `check`.
- `npm run check` passes. Comments say what holds now, in plain words, not what was changed. No dead helper is left. README within its budget.
