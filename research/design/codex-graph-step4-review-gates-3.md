**P1 — `src/check.mjs:1304`** — Delete `docs/design.md`, add a symlink `docs/old/design.md` pointing to the deleted file, commit, then exclude history from the sparse checkout. `p.skipped` includes symlinks regardless of index mode (lines 315–318). The gate counts the dangling link as a retirement and only notes the unchecked banner. A whole checkout rejects it. Both should report the deletion because no Markdown file was preserved.

Checked the diff, index collection, retirement counting, and baseline construction statically. Both removed baseline guards are redundant. No builds or tests run.

P0: 0 · P1: 1