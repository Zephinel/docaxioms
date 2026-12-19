# Review brief: graph step 7, the finished commit (docaxioms, branch graph-step7, f3609f5)

You are a read-only reviewer. Do not edit files, build, run tests or create temporary folders. Your final reply must be the whole report, in Chinese. Say what you checked and what you could not.

Review the whole change as it would be merged: src/start.mjs, src/git.mjs, src/impact.mjs, `openItems` and `projectFiles` in src/check.mjs, the end of `update` in src/manage.mjs, bin/docaxioms.mjs, src/index.mjs, core/GUIDE.md, templates/AGENTS.md, src/onboarding.md, README.md, docs/decisions.md (AD-32), test/start.test.mjs and the changed tests. With a shell: `git diff 2d4ffcc f3609f5 -- src bin core templates test docs README.md`; without one: final.diff in the root of this copy. Contract: research/design/graph-step7.md sections 2 to 7. History: research/design/graph-step7-record.md; is what it says true of the code?

Nobody but the author has reviewed the final form of `options`, `indexCopy` and `git` in src/git.mjs (the plan was agreed, graph-step7-index-brief.md), nor the last tests. Look hardest there, at every caller of `git(`, and at whether the parts still fit together after four rounds of fixes.

P1 = wrong in ordinary use: uncommitted changes missed or not first, "none" where nothing was compared, a paused item missed or invented, a working `check`, `impact`, `init`, `update`, `hooks`, `garden` or `onboard` made to fail or to say something else, contents of the work tree, index or git folder changed by a reading command; or a reader who follows the guide or a message loses work. Not P1: hand-made odd input, wording, what section 8 leaves out, and the limits section 7 states (file times, objects fetched by a partial clone, no writable temporary folder). The search for rarer things git may write is closed. A fix should narrow or delete.

List every finding once, with severity, file:line, an ordinary example, known or suspected, and a fix. End with one line: "P1 or worse: N".
