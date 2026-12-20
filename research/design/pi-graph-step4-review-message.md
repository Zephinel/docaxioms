Checked: diff, `src/retire.mjs` (`snapshot` `probe`/`entries`/`index`/`absent`, `checkInputs`, `plan`), `git.mjs` (`ls-files -v --stage`, status), profile ignore filtering, new tests, protocol §2 item 8. Refusal condition is logically equivalent before/after: no file newly refused or accepted. No build/tests run.

**P1 — `src/retire.mjs:349`**  
Input: indexed `b.md` present on disk, marked skip-worktree, with local edits; run `retire` on another document.  
Happens: message says `check out this file again and clear the skip-worktree mark`. The file is present; clearing the mark then checking it out can discard local edits (and plain checkout may ignore the skip-worktree entry until the mark is cleared). Protocol only requires clearing the mark when the file is present.  
Should: say clear the mark only when present; when absent, clear the mark and check out / add to the sparse cone.

**P1 — `src/retire.mjs:348` (`probe` lines 47–50)**  
Input: nested submodule `libs/sub` (index mode `160000`) whose parent `libs` is absent outside a sparse-checkout cone, deleted/moved, replaced by a link, or unreadable.  
Happens: `probe` returns `missing`/`unknown` before reaching the `modules` check, so `entries` lacks `libs/sub`; line 348 does not skip it. It is then refused with `stage this change…`, `check out this file again…`, or `check this path`, although `research/退役与写入协议.md:22` exempts submodules.  
Should: decide submodule exemption from the index row/mode (`160000`), independent of parent probing; then skip it.

**P1 — `src/retire.mjs:350`; protocol `research/退役与写入协议.md:22`**  
Input: tracked regular file `b.md` replaced on disk by directory `b.md` or symlink to `other.md`, unstaged; run `retire` on another document.  
Happens: `entries.has("b.md")` is true because `entries` also stores `dir` and `link`; no refusal, and `retire` can proceed. Protocol requires every indexed file be confirmed on disk.  
Should: compare the index entry mode/type with the disk type (tracked `100644`/`100755` must be a regular file; `120000` a link), and refuse otherwise.

P0: 0, P1: 3
