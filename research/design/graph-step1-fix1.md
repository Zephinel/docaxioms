# Graph step 1, fixes after round 1 (docaxioms)

You implement in the current folder, a throwaway clone; another session reviews and commits. No network, no commits, no git settings. The spec, research/design/graph-step0.md, was narrowed (see `git show HEAD -- research/design/graph-step0.md`): follow it as it now stands, and do not edit it. Make only these changes; narrow or delete, add no feature.

1. `src/pin-cycles.mjs`: by 5.1, a pin in the direct prose of a block's section does not count for that block when its own target is in that same direct prose. A pin inside the block still counts, so two blocks of one section that pin each other are a cycle, and a sibling pin that leads out still counts. Tests: a paragraph that pins an `<a id>` block of its own section is no cycle; two such blocks that pin each other from inside are one.
2. `test/anchor-pins.test.mjs`: a fixed digest for a fence that holds two blank lines in a row, different from the one with a single blank line. It must fail when `passages.mjs` treats code lines as other lines.
3. `src/pins.mjs`, `renamed`: that the name is new in the base is tested twice; keep one.
4. The message of a missing anchor, when the pin has a hash: say also that `docaxioms pin --relocate` follows a renamed heading when the base shows that it is the same passage. Say it once, in `check` and `pin` alike. Nothing after a `--relocate` that could not follow it should send the reader back to the same command.
5. A relocation case where the digest matches one passage but its new name names two places: not moved, file unchanged.
6. `core/GUIDE.md`: the Anchor pins item as section 7 of the spec now has it, word for word.

Run the test files you touch, then `npm run check` once. Your final reply, in Chinese and short: what changed by file, how you saw each new test fail without its fix, and the check's result.
