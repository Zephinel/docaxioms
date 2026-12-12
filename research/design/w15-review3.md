# Review brief: W15, what to ask first, gardening due, decisions in the log, line 5 (docaxioms, branch w15-ask-garden-log, round 3)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the files and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w15-ask-garden-log on top of main 54c7304; the working tree is the commit and will not change while you read. This round is narrow: review only round 2's change, commit 20c4608 (`git diff 4a8b297 HEAD -- src test research/design/modes-impl.md`), and whether it brings anything new. Rounds 1 and 2 swept the whole change; their reports are research/design/{codex,pi}-w15-{1,2}.md. Do not repeat a finding they made unless the fix for it is wrong.

## What round 2 changed, by cause
- Line 5 was worked out outside every error boundary: a base that could not be read aborted `onboard`. It is now computed in `advise()`, like the other read-only results: on an error, `changedChecks` is null and a note says it was not worked out.
- `decisionsLogged` reads logs from the project's files, which `ignore` selects; an invalid `ignore` now gives a note, as for `log` and `decisions`.
- `git blame` runs with `--no-textconv`, so its line numbers are the file's.
- The candidate pathspec no longer excludes the core folder: a file at the path the core folder now has is still judged by the per-file test.
- Wording of the gardening message; tests assert that counting ran (`checked`, no counting note), and new witnesses: several logs in both orders, a log HEAD does not have, a project inside a larger repository at exactly 10, a file at the core folder's path, a base that cannot be read, an invalid `ignore`, a text conversion.

## Decided (not findings)
- The design scale: every part is read only and never changes the exit code (aids, and onboard results outside `failing`). A rule reads what the spec names, as written: a `Garden:` line is a log line that starts with it (a list marker allowed); a decision is named in the log when its id appears there as `citing()` reads an id; "new" is the By rules' `newness()`; "code" is `p.code`'s test applied to paths in history. Do not propose inference the spec does not ask for (telling a real audit from a written line, whether a log mention is about this change, renamed rows, renamed logs). A wrong result inside a rule's own stated scope is a finding; a known limit stated in the note is not.
- No state file: the base and the log are the records. Without a base, whether the mode takes effect is not known, and only a note is given, every time (the spec's choice).
- The text printed for the questions is the entry template's paragraph, read from the package: one source, no copy.
- GUIDE does not yet say that the tool prints the questions once; that needs the owner's decision and is out of this package. GUIDE, templates, hooks (W18) and the six-line sheet itself (W19) are not findings.
- "Since the first commit" includes the first commit.

## What to look for
- Whether each round-2 fix holds, and whether it changes anything else (callers of `advise()`, the notes onboard returns, the order of the printed parts, the counts in test/findings.test.mjs).
- Whether each new test holds what its name says.
- The list below is round 1's, for reference only:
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
