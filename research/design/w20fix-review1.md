# Review brief: the two W20 fixes (docaxioms, branch w20-fixes, round 1)

You are a read-only reviewer. Do not edit files, run git commands that write, build, run tests or create folders. Read files and run read-only git commands. Say what you checked and what you could not. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w20-fixes on top of main (`git diff main...w20-fixes`). Two commits:

1. The garden check's name read "gardening is not due: fewer than 10 commits …" even when it reported gardening due, so its line contradicted the detail below it (src/check.mjs). It is now a question, "whether gardening is due: 10 or more commits … or one check reported findings for 3 or more codeToDocs mappings", which reads right after ok, note and aid. Tests updated (test/upkeep.test.mjs, test/findings.test.mjs).
2. W20 found that moving a folder into history by file moves and `git add -A` drops what .gitignore matches: 123 logs the base tracked stopped being tracked, unseen. The owner chose that `onboard` reports it. New `untrackedFailures` in src/onboard.mjs: paths the base tree has (regular files) that the index no longer has; ignored, untracked files on disk with the same name and the same blob as one of them each fail onboard (code "untracked"), naming both paths. The onboarding guide's "Do not lose text" rule says so (src/onboarding.md); research/迭代方案.md records both as done. Test: test/onboard.test.mjs, the last test. On the W20 copy (/Users/rexxin/Development/Dex-w20-balanced) it reports exactly 123; on Dex-w20-direct and Dex-w20-delegated, 0.

## Scale (what counts as P1)
- P1: wrong in ordinary use: a false failure a normal onboarding would hit (a project moving or deleting files the usual way, with or without git mv, in the root or a project in a subfolder of its repository), a real loss of the kind above not reported, a crash or exception in ordinary repositories, or a doc that leads a reader into a failure.
- Not P1 (known limits): names with line breaks or crafted characters, hand-made files inside .git, symlinks standing in for logs, crafted .gitignore or attributes (filters, eol conversion making hashes differ), a copy of a deleted base file that some build happens to write, repositories with no base (the checks already say nothing was compared). Performance only if it is far off for a repository of tens of thousands of files.
- Design premise: a fix is proportionate and precise; this one names a file only when text the base tracked sits on disk untracked under the same name.

## What to look for
Sweep everything in one pass: the parse of `ls-files --stage` and `ls-tree` lines, paths relative to a project in a subfolder of the repo, staged versus committed state (onboard runs before and after commit), what `run(...)` does when the step throws, the CLI output, and every other place that names the garden check or describes what onboard fails on (README, core/, src/onboarding.md, tests). List all findings at all levels: severity (P1 as above; P2 a real but rare or a misleading doc; P3 wording), file:line, what is wrong with evidence, a fix. End with one line: "P1 or worse: N".
