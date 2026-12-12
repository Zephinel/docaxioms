# Review brief: W15, what to ask first, gardening due, decisions in the log, line 5 (docaxioms, branch w15-ask-garden-log, round 2)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w15-ask-garden-log on top of main 54c7304; the working tree is the commit and will not change while you read. The whole change is `git diff main`; round 1's fixes are commit 0d00797 (`git diff ee7f79d 0d00797`). Round 1's reports are research/design/codex-w15-1.md and pi-w15-1.md.

## What round 1 changed, by cause
- The latest `Garden:` line was found by two definitions (git `-G` and a JavaScript set of texts): a deleted line moved the start, an uncommitted line with an earlier line's text did not count, and the two patterns differed. Now there is one test of the line, in JavaScript; `git blame` of each log in the work tree gives the commit that wrote each such line still there (zeros, or a log not in HEAD: not committed, an audit just made, count 0). What is counted is what HEAD reaches and none of those commits does.
- Counting parsed `git log --name-only` output: names from the repository root (not the project's folder), renames shown by one side, a framing that a file name could break, a shallow edge read as a root, merges pruning a side commit. Now `git rev-list --no-merges --full-history` lists candidates by pathspec (extensions, core folder excluded), and each is read with `git diff-tree --root --no-renames --relative -z` and the `p.code` test, stopping at 10; a commit on the shallow edge is not counted, with a note.
- `mappedChanges` keeps a failure, so both readers get one error; the garden check counts a branch in `checked` only when it compared something, notes mappings compared with nothing, and notes invalid settings by name instead of reading them as absent.
- `decisionsLogged` reads the base with the By rules' settings (`baseDecisions()`).
- `onboard`'s early return gives `askFirst` and `changedChecks` as null; the CLI no longer crashes there.
- The questions' links use the project's folders (`inFolders()`, now shared with `init`); a setting the step reads that is not valid gives a note.
- Wording: the first-commit message, the line-5 heading, onboard's doc comment.

The files: src/authority.mjs (`modeTakesEffect`, `decisionsLogged`), src/garden.mjs (`codeCommits`, `gardenDue`), src/check.mjs (`mappedChanges` taken out of the codeToDocs aid; two new checks), src/onboard.mjs (`askFirstText`, `changedChecks`, the `askFirst` and `changedChecks` results), bin/docaxioms.mjs (two printed parts), test/upkeep.test.mjs (new), test/findings.test.mjs, and the W15 note.

Spec: the W15 paragraph of research/design/modes-impl.md and its "实现（2026-12-12）" note, which states every rule implemented; the sources it names: mode-agreed §1 (the questions printed once), §4 (garden), §5 (line 5); principle-agreed §2 items 4, 6, 7 and §3; balanced-agreed §1. The approved wording in core/GARDEN.md ("When to run", step 7) and core/GUIDE.md ("Which document owns what": a finished step's log entry names each decision made in it) is what the tool must match.

## Decided (not findings)
- The design scale: every part is read only and never changes the exit code (aids, and onboard results outside `failing`). A rule reads what the spec names, as written: a `Garden:` line is a log line that starts with it (a list marker allowed); a decision is named in the log when its id appears there as `citing()` reads an id; "new" is the By rules' `newness()`; "code" is `p.code`'s test applied to paths in history. Do not propose inference the spec does not ask for (telling a real audit from a written line, whether a log mention is about this change, renamed rows, renamed logs). A wrong result inside a rule's own stated scope is a finding; a known limit stated in the note is not.
- No state file: the base and the log are the records. Without a base, whether the mode takes effect is not known, and only a note is given, every time (the spec's choice).
- The text printed for the questions is the entry template's paragraph, read from the package: one source, no copy.
- GUIDE does not yet say that the tool prints the questions once; that needs the owner's decision and is out of this package. GUIDE, templates, hooks (W18) and the six-line sheet itself (W19) are not findings.
- "Since the first commit" includes the first commit.

## What to look for
- First, whether round 1's fixes hold and bring nothing new: blame's output parsing (`--line-porcelain`, line numbers against the work tree's text, CRLF, a log with no trailing newline, a log renamed in history, a log that is a link), the range with several excluded commits, pathspecs relative to a project inside a larger repository, `--git-path shallow`, `inFolders()` in `init`.
- Then sweep the whole change again, as in round 1:
- The questions printed once: each case the W15 paragraph lists for its tests (row added in this change; row at the base and the value set now; same value at the base but no valid row there; first onboarding; base profile without `autonomy`; no base, twice; in effect already). Base states: none, degraded, first, unusable, profile. Invalid `autonomy` or other settings `recorded()` reads. Whether `baseDelegations()` reads the base's row as the spec means "a valid authorization row at the base".
- Gardening due: finding the latest `Garden:` line (git's `-E -G` against the JavaScript pattern; a line added in the work tree only; a log that is a glob; several logs; a log not yet committed; a log renamed); counting (merges, the range `since..HEAD`, the pathspec built from `codeExtensions`, files in the core or ignored, deletions, renames, file names with odd characters under `-z`, a shallow clone); the codeToDocs branch (`reported` counts mappings, not findings; what happens when `mappedChanges` throws); notes when it cannot count.
- Decisions in the log: new rows against the base (state profile and unusable), rows whose status or landing alone changed, a base with no decisions file, logs that are globs, invalid settings.
- Line 5: with a base profile, pending ∪ (differences now not in the base's), one template object, deduplicated by `canonical()`; without one, pending ∪ the agent's recorded lines; a degraded base; `allowances` null.
- `mappedChanges` memoized per project: the codeToDocs aid's results unchanged.
- The printed output: order, wording, nothing that reads as a line to copy into a docaxioms-allow block other than the line-5 lines, which are of that form on purpose.
- A test that does not hold what its name says, or a rule in the W15 note with no test.

List all findings in one pass, at all levels; do not stop at the first.

## Severity and output
- P0: data loss or security.
- P1: the spec not met, or a wrong result a reader could follow into a failure.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, what is wrong and the evidence, and a fix. End with one line: "P1 or worse: N".
