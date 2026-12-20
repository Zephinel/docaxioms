**P1 — `src/retire.mjs:349`**  
A tracked file marked `skip-worktree` is present with uncommitted edits. The message tells the user to check it out again, which can discard those edits. Advise clearing the flag and inspecting local changes first. Recommend checkout only when the file is missing.

**P1 — `research/退役与写入协议.md:22`**  
Replace an unrelated indexed regular file with a directory of the same name. `probe()` records the directory in `entries`, so `checkInputs` accepts the path even though the indexed file is gone. The protocol should promise confirmed path existence, without implying file-type verification.

Checked the old and new refusal predicates, staged and unstaged deletions, renames, sparse checkout, ignored paths, submodules, linked parents and unreadable directories. The refusal predicate is unchanged. Static review only.

P0: 0 · P1: 2