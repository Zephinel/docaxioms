# Review brief: W5, invariant A and the core version, after the redesign (docaxioms, branch w5-invariant-a, round 4)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w5-invariant-a; the working tree is the commit and will not change while you read. Earlier findings are in research/design/{gemini,pi}-w5-{1,2,3}.md.

Read the W5 note in research/design/modes-impl.md; it describes the design as it is now. Then read:
- the two W5 checks and `baseDocuments`, `ignoredBy`, `semver` and `semverOrder` in src/check.mjs;
- `project()`'s `present`, `unknown`, `baseRef` and `baseline`;
- src/baseline.mjs;
- test/invariant.test.mjs.

## What changed since round 3, and why
Rounds 2 and 3 kept finding inputs that defeated two inferences I had added: a rename guessed from the text, and "the same file" guessed from dev and inode. The spec (mode-agreed §3) says "judge by path". The owner had both inferences removed.

Invariant A now works only by path:
- A document counts as still read when its path holds a regular file that the checks read. An agent link that a tool loads also counts.
- A document whose path still holds something the checks do not read is `current-doc-unread`.
- A document whose path holds nothing is retired only if this batch added a same-named Markdown file in history (`README.project.md` for a `README.md`). Otherwise it is `current-doc-deleted`, a rename included.

## Decided by the owner (not findings)
- Everything listed in research/design/w5-review1.md under "Decided by the owner".
- Judging by path only. A rename is reported, and the message says to retire the old path.
- The known limits in the W5 note:
  - one retired file covers every document of its name;
  - a rename that changes only letter case is reported;
  - a history record moved within this batch counts as added.
- Two pre-existing issues are out of scope; the W5 note puts them in a separate package and in W8:
  - `all` listing a folder that stands at a tracked file's path;
  - the history gate and `codeToDocs` choosing their own base commit in a shallow clone.

## What to look for
- A dropped document that is not reported, beyond the known limits.
- A finding where nothing was dropped and the path is unchanged.
- A6: a setting that is not valid, or a base that cannot be read, taken as absent or as a pass.
- SemVer.
- Notes or messages that say something untrue.
- Code left dead by the removal.

List all findings in one pass.

## Severity and output
- P0: data loss or security.
- P1: wrong behaviour in ordinary use.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
