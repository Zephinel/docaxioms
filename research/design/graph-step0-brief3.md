# Design discussion: dependency graph step 0, round 3, narrow (docaxioms)

You are a design partner, read-only: do not edit, build, run tests or create temporary folders. Your final reply must be the whole report, in Chinese, and short.

Repo: /Users/rexxin/Development/docaxioms, branch graph-step0. Read research/design/graph-step0.md (third draft) and round 2: research/design/codex-graph-step0-2.md, research/design/pi-graph-step0-2.md. Review only what changed since the second draft (commit fdf3384):

1. Section 2, item 2: an autolink keeps its text, so its address counts; its line in section 9 is gone, and section 6 has a sample. Pi agreed in round 2 to the earlier limit: is the new rule fine for you too?
2. Section 5, item 4: relocate also needs the digest to be unique in the base, at the old anchor, counted by place.
3. Section 5, items 1 and 2: pins inside a named block count too; members of a cycle still wait for what is outside it.
4. Section 7, the GUIDE text.

P1 = wrong in ordinary writing, or a rule steps 1 and 2 cannot carry. Hand-made odd input is a known limit. Report P0/P1 in these changes, and any sentence of the GUIDE text that is not true. End with one line: "结论：同意" or "结论：不同意，P1 有 N 条".
