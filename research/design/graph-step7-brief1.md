# Design discussion: graph step 7, reconcile at the start of a session (docaxioms, round 1)

You are a design partner, read only: do not edit, build, run tests or create temporary folders. Your final reply must be the whole answer, in Chinese.

Read research/design/graph-step7.md (the draft). Context: research/迭代方案.md (the table of section 二, row 7; sections 五 and 八; section 三 pending item 6), core/GUIDE.md ("Before work", "Which document owns what"), templates/AGENTS.md, templates/CURRENT.md, templates/docs/plan.md, src/impact.mjs, src/hooks.mjs, src/onboarding.md step 8, README.md.

The goal every choice is judged by: documents stay honest on a local machine because they are updated at the right moments. Choose what works best, not what is smallest; drop only directions that can grow by patches alone.

Facts measured on 2026-12-19: `impact` takes about 3.5 s on a copy of Dex (469 code files); nothing in the code reads `(delivered <date>)` today, it is a convention of the guide; README has 22 characters left of its 8000; cards and plans of real projects are written in any language, under headings of their own.

## Scale
P1 = in ordinary use the step misses what it is for (unexplained changes go unseen, or a warning that fires when nothing is wrong, so that it is ignored), or a reader who follows the text loses work or is led into a failure. Not P1: hand-made odd input, wording. A change should narrow or delete, unless it makes the step clearly work better; then say why.

## Give your own position on each, with the reason
1. The mark `(paused <date>)` at the end of a plan item. Is a forgotten or stale mark handled well enough? One old paused item turns "reconcile first" into "compare": does that hide too much?
2. A command of its own (`start`), instead of a part of `impact` or `check`. Is the name right?
3. Pointing to the stage card and the plan instead of printing the card. The card is capped (45 lines in the template), and a session hook could inject it.
4. Commits past the base that are not merged, stashes, other work trees: what belongs in the report?
5. Should it run `check` too, or say that it did not?
6. Section 4: is "go on where you can tell" safe when another session is at work in the same folder? What can be told from git, without state?
7. Will anyone run it? The entry's line, the guide, a hook set up by the project: what makes it happen in projects that moved to docaxioms earlier?
8. Anything missing, or that should go.

List findings with severity and a concrete change to the text. End with one line: "结论：同意" or "结论：不同意，P1 共 N 条".
