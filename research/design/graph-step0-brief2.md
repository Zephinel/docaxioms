# Design discussion: dependency graph step 0, round 2 (docaxioms)

You are a design partner, read-only. Do not edit files, build, run tests or create temporary folders. Your final reply must be the whole report, in Chinese, and short.

Repo: /Users/rexxin/Development/docaxioms, branch graph-step0. Read research/design/graph-step0.md (second draft), and both round-1 reports: research/design/codex-graph-step0-1.md and research/design/pi-graph-step0-1.md. Code where needed: src/markdown.mjs (`linkTargetRanges`, `withoutLinkTargets`, `anchorsOf`), src/pins.mjs.

## Scale
P1 = wrong in ordinary writing: an ordinary content change missed, an ordinary upkeep change waking the downstream, or a rule steps 1 and 2 cannot carry. Hand-made odd input is a known limit, not P1. Fixes should narrow or delete, not add features; details of step 1's implementation are not findings unless v1 would have to change.

## Where the two of you disagreed, and what the draft now does
1. Blank lines. Pi: drop all. codex: encode a sequence of blocks. Draft: code blocks untouched; elsewhere a line a removal emptied goes, and a run of blank lines counts as one. It keeps paragraph borders, and also keeps Pi's case (a pin alone between two soft-wrapped lines). No block encoding: that would tie v1 to the parser's tree.
2. Link targets. codex: count the resolved target, with an exception for moves. Pi: leave out. Draft: leave out, through the existing `withoutLinkTargets`, and have `impact` list "link re-pointed, text unchanged" in the column that already lists re-pointed pins. Reason: an exception for moves needs the moving command to rewrite other documents' pins, and a heading rename rewrites fragments with no such command. History gave no case either way (0 of 1083).
3. New pin without a hash. codex: `#cache`. Pi: `#cache@v1`. Draft: `#cache`, as code pins do; the command writes the version.
4. Refresh. Pi: keep the pin's version. Draft: a refresh is a new check, so it writes the newest version; relocate keeps it.

Accepted from both: state follows everything the digest covers; relocate needs the base; `#L10-30`; parse a normalised copy and write at original offsets; targets limited to current documents; a decision row with a real landing.

## Answer
For each of the 4 points: 同意, or 反对 + an ordinary example that fails + exact replacement. Then section 5 (four constraints for steps 1 and 2) and the GUIDE text in section 7. Then new P0/P1 only. Do not repeat round-1 findings unless the fix is wrong. End with one line: "结论：同意" or "结论：不同意，P1 有 N 条".
