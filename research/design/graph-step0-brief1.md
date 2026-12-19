# Design discussion: dependency graph step 0, the digest of an anchor pin (docaxioms, round 1)

You are a design partner, read-only. Do not edit files, build, run tests or create temporary folders; read the code and compute in your head. Your final reply must be the whole report, in Chinese.

Repo: /Users/rexxin/Development/docaxioms, branch graph-step0. The tree will not change while you read.

Read: research/design/graph-step0.md (the draft to discuss); research/design/graph-agreed.md and section 六 of research/迭代方案.md (the target design it serves); src/pins.mjs; src/markdown.mjs (`anchorsOf`, `sections`, `htmlComments`, `withoutPrefixes`); core/AXIOMS.lock.md; core/GUIDE.md "Code pins, review aids, and gardening"; AD-9, AD-11, AD-13, AD-17, AD-18 in docs/decisions.md.

## The scale
The goal: documents get updated at the right moment and do not go stale. Choose by effect, not by smallest change; but drop a rule that can only grow by patches. P1 = the rule is wrong in ordinary writing: an ordinary content change is missed, an ordinary upkeep change wakes the downstream, or the rule cannot carry steps 1 and 2 (truncation B -> C, relocate after a rename, impact). Hand-made odd input (strange HTML, odd names) is a known limit, not P1.

## Settled (not open)
Mismatch of an anchor digest is an aid; structure errors are a gate. Nodes are anchored passages. Code pins keep their form and meaning. Line endings read as LF (AD-17). No third way to declare a dependency.

## Answer each point: 同意, or 反对 + reason + exact replacement
1. Section 2-3: dropping every blank line and trailing whitespace, instead of only lines a removal emptied. Is there a better single rule?
2. The passage of a heading includes its subsections, its subheadings count as content. Does this carry truncation and node ownership (a pin belongs to the nearest heading), for instance when C pins a parent section and a pin in its subsection is stale?
3. Which `<a>` tags, comments and link targets count. Is the link target decision right, given that retire and moves rewrite links?
4. The version inside the pin, `@v1:hash`, against the profile; the syntax itself; unversioned anchor pins as an error.
5. Empty passages cannot be pinned. `#L10` stays a line range.
6. The GUIDE text: true, clear to a cold reader, and right to land with step 1 instead of step 0.
7. Anything missing that step 1 or 2 would force us to change in v1 later.

Check the draft's claims about today's code (the lone CR, `路径#锚点` malformed today) against the source. List everything in one pass, with severity P0-P3. End with one line: "结论：同意" or "结论：不同意，P1 有 N 条".
