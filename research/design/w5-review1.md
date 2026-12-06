# Review brief: W5, invariant A and the core version (docaxioms, branch w5-invariant-a, round 1)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w5-invariant-a on top of main 123c680; the working tree is the commit and will not change while you read.

Read:
- The spec: research/design/mode-agreed.md section 3, the "不变量 A" bullet and item 7 of the floors (only the version part is this package), and section 7 item 2.
- The W5 paragraph and its implementation bullets in research/design/modes-impl.md.
- In src/check.mjs: `baseDocuments`, `semver` and `semverOrder` (near the top), the two checks "a current document of the base is still read, or retired into history" and "the core version of the base is kept and does not go down", and `project()` (how `currentDocs`, `all`, `inHistory` and `ignoredPath` are made).
- src/baseline.mjs (`readBaseline`, its states and `files()`).
- test/invariant.test.mjs.

## Decided by the owner (not findings)
- Both checks are aids in this package; invariant A becomes a gate only after `retire` lands.
- "Retired into history" means: this batch added to the history folder, at any depth, a Markdown file with the same name that the checks read. A same-named history file the base already had does not count.
- In a first onboarding, or when the base profile is not usable, the current profile says which base files were current documents; a file `init.replaced` renamed counts under its new name.
- Without a history role, invariant A only notes. Without a baseline, both only note (W8 gathers that later).

## What to look for
- A current document of the base that is dropped (deleted, ignored, untracked and git-ignored, moved under the core's folder, made a link, or out of reach in some other way) and is not reported.
- A finding where nothing was dropped: a file kept, renamed by init, or properly retired. Also a file that was no current document at the base and is still reported.
- `baseDocuments` disagreeing with how `currentDocs` classifies the same tree.
- SemVer precedence or parsing that is wrong, and a removed or lowered version that is missed.
- A6: a setting that is not valid, or a base that cannot be read, being taken as absent or as a pass.
- Notes, messages or the W5 note saying something untrue.

List all findings in one pass.

## Severity and output
- P0: data loss or security.
- P1: wrong behaviour in ordinary use.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
