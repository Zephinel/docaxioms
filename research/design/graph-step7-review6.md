# Review brief: graph step 7, finished form (docaxioms, branch graph-step7)

You are a read-only reviewer who did not write this. Do not edit, build, run tests or create temporary folders. Your final reply must be the whole report, in Chinese.

final.diff at the root is everything that differs from main (2d4ffcc); src/, bin/, test/, core/, templates/ here are the final form. Contract of the command: research/design/graph-step7.md, sections 2 to 7. Plan of the repair: research/design/graph-step7-plan.md.

Look for:
1. A working command that now fails or says something else in ordinary use, where everything can be read. Go through every caller of what changed.
2. Whether `start` does what sections 2 to 4 say, with the uncommitted changes first.
3. Whether each rule of the plan stands at its boundary, or is still patched place by place.
4. What a reader would do wrong by following README, GUIDE, the template or a message.

P1 = wrong in ordinary use: changes missed or not first; "none" where something was not read or compared; a working command made to fail; something written by a reading command; a reader who follows the text loses work. P2 = rare or minor. Not findings: what section 7 and the plan state as limits; hand-made odd input; wording taste.

List every finding once: severity, file:line, an ordinary example, known or suspected, a fix at the cause. End with one line: "P1 or worse: N".

Review of the previous form: codex-graph-step7-impl5.md and pi-graph-step7-impl5.md at the root. Its confirmed findings were repaired by the plan research/design/graph-step7-plan6.md; repair.diff at the root is that repair alone. Check that each is met at its cause, then look for new P1 in the repair and in the whole. Do not report again what is listed there unless its repair is wrong. Known and left to the owner: GUIDE does not say where a paused or delivered mark must stand.
