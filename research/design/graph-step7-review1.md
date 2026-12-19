# Review brief: graph step 7, `docaxioms start` (docaxioms, branch graph-step7, round 1)

You are a read-only reviewer. Do not edit files, build, run tests or create temporary folders; read the code and compute in your head. Your final reply must be the whole report, in Chinese. Say what you checked and what you could not.

The change is in the working tree, not committed: `git diff HEAD` and the untracked files under src/ and test/. Contract: research/design/graph-step7.md, sections 2 to 7 (section 8 was decided by the owner, AD-32, and is not open).
Read: src/start.mjs, `uncommitted` in src/git.mjs, src/impact.mjs, `openItems` and `projectFiles` in src/check.mjs, the end of `update` in src/manage.mjs, bin/docaxioms.mjs, the changed parts of core/GUIDE.md, templates/AGENTS.md, src/onboarding.md and README.md (other sentences were shortened to stay within 8000 characters: was a fact lost?), test/start.test.mjs, the changes in test/impact.test.mjs and test/docaxioms.test.mjs.

## Scale
P1 = wrong in ordinary use (uncommitted changes missed or not first, "none" where nothing was compared, a paused or delivered item missed or invented, a file changed by a read-only command, `check` or `impact` behaving differently than before apart from what the design says), or a reader who follows the guide or a message loses work or is led into a failure. Not P1: hand-made odd input (strange Markdown, odd names, crafted `.git`), wording, what section 8 says is not done. A fix should narrow or delete, not add a feature.

## Already verified by running
- An acceptance script written from the design before the code was read: 62 assertions hold.
- On a temporary copy of a real project: work stopped half way was the first item, with and without a paused item; after a commit it was gone and the paused item stayed. `update` printed the line, changed no entry, and was silent once the line was there.
- A stopped rebase, a nested repository, a dangling link, a broken profile and an invalid setting give sane output.

Still running while you read: the full check, and 24 deliberate breakages of the code to see whether the tests notice; gaps in the tests that shows are closed by the reviewing session.

## Already seen (do not report again)
- A mark in inline code counts; `(Paused …)` or a date not written YYYY-MM-DD does not: as the design says.
- The report names GUIDE.md without its folder.

List all findings in one pass, each with severity, file:line, an ordinary example, and a fix. End with one line: "P1 or worse: N".
