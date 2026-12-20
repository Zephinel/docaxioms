# Step 7, plan 7 (agreed: Pi AGREE on draft 2; codex's one change to it, in D, is written in as it asked): what the review of the repaired form found

The code is the working tree here (final.diff, repair.diff). Findings, each confirmed by running on temporary repositories; the form on main was run beside it.

| # | from | finding | confirmed | level |
|---|---|---|---|---|
| 1 | codex, P1 | git's clean filter (Git LFS) writes objects below `.git/lfs` while docaxioms reads | yes, with a filter that writes as LFS does; `impact` on main does the same, and so does a plain `git status` of the user | limit, not P1: see below |
| 2 | codex, P2 | `pin --file vendor/lib/README.md` (in a submodule) is "unreadable" as soon as any folder is unread: `git check-ignore` refuses a path in a submodule | yes; main says "no pin found" | P2 |
| 3 | codex, P2 | `impact` says `uncommitted changes: unknown` without the reason when only `git status` met the unread folder | yes | P2 |
| 4 | codex, P2 | a mapped document that is new, in a folder that may be entered but not listed, is reported as "code it describes changed", so as not changed | yes; main the same | P2 |
| 5 | Pi, P2 | `documentStatus` looks at the file before the ignore rules: an ignored document in a folder that may not be entered is "unreadable" | yes | P2 |
| 6 | Pi, P2 | `update` counts an entry below a folder that links out of the project as absent, and tells the reader to add a line there | yes | P2 |

## Causes and repairs

**A. `documentStatus` has no single order of proof (2, 5).** Whether a path is out is asked of sources that each fail for the paths another one knows: git refuses a path below a submodule and one below a link; lstat refuses below a folder that may not be entered. Repair: one function `leftOut(file)` in `project()`, the first certain answer wins:
1. its name, the history, the core, the profile's `ignore`: out;
2. at or below a submodule of the index: out. The set is every mode 160000 path of the one `ls-files --stage` already read, whether or not its folder is there (git refuses by the index; a deleted submodule folder is today's "no pin found" and stays so); `submodules` is filtered from that set as now;
3. each prefix of the path from the top: a link: out. A prefix that may not be looked at, or is absent, ends the walk without a verdict;
4. git's ignore rules, also when the list has no gap: exit 0: out, and what git could not read on the way is not collected. When git refuses to answer there is no verdict, and no error yet.
`documentStatus`: in `currentDocs`: current; `leftOut`: not-current; else whether a file is there, and the gaps over this path: unreadable, or not-current. A refusal becomes a gap only here, so never for a path that is out.
An anchor pin shares it: `inspectPin` looks at the target before `documentStatus` is asked, so a target in an ignored folder that may not be entered is "unreadable". When the look is refused and the target is `leftOut`, the record is the one an ignored, readable target gets today. An absent target stays `missing`, one out of the project `outside-root`; line pins do not change.

**B. A path's "not changed" is said without asking whether a gap covers the path (4).** `documentStatus` has that question inline. Repair: one function, `gapOver(places, path)`: the reasons of the unplaced gaps and of those at the path or above it, or null. `documentStatus` and `mappingOutcome` both use it, the second with the `places` of the mapping's own comparison, not those collected over all bases. In `mappingOutcome` a document that is there, not in the changed list and covered by a gap gives no finding and does not count in `reported`; the note names the document and the reason. The other findings stand, also of the same mapping.

**C. `impact` drops what `uncommitted()` knows (3).** Repair: `header.dirtyReason`, the reason of `uncommitted()` when `checked` is false, else null; the first line of the text says it behind `unknown` or `yes`. It is not put into `header.missed`: the status query alone met it, the columns were compared whole.

**D. A message sends the reader to write at a place out of the project (6).** `update` (src/manage.mjs) and the moves of `onboard` (`transitions`, src/onboard.mjs: a history folder that links out of the project gives `gone`, "restore it from git, then retire it there"). Repair: both ask `inside` first; out is "could not be read" in `update`. In `onboard` the state `here` stays `here` while the original is still there, so that its import during the move stays allowed (`moving`); whether the archive lies inside the project is a question of its own. When it does not, no message sends the reader to move or restore anything there: it says that the archive leads outside the project and that the place (history.dir, or the link) is to be corrected first. Without the original, the state is `unread`, not `gone`. Test also the original still there and imported by `CLAUDE.md`.
Not taken: the other readers of `has` and `isFile` (mapped documents, `decisions.file`, `card.file`, `core.dir`). "A path that leads outside is never there" is the contract written at `has`, held by tests and the same on main; they do not send the reader out of the project. Changing it is a decision of its own, not a repair of step 7.

**E. Filters (1): no code.** To know whether a file changed, git must run the filters the project configured, as `git status` does; a storage of its own for LFS would be a special case for one tool, and filters switched off would report every such file as changed. What a filter writes is its own affair (LFS: its object cache). docaxioms itself changes nothing of the project, the index or the refs. Say it, not limited to LFS or to caches, at `SETTINGS` in src/git.mjs and in research/design/graph-step7.md where it promises that `.git/` stays the same. README stays.

Tests: each of A to D first, seen to fail; and the five from the deliberate breakages (index copy left behind, `source` not stopping, ENAMETOOLONG, refused `.git/info/exclude` at the repository root, `inScope` in `changedSince`).

Nothing else changes: exit codes, blocking and other texts stay.
