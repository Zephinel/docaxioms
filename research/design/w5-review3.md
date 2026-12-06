# Review brief: W5, invariant A and the core version, re-review of the round-2 fixes (docaxioms, branch w5-invariant-a, round 3)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w5-invariant-a; the working tree is the commit and will not change while you read. The round-2 findings are in research/design/gemini-w5-2.md and pi-w5-2.md. The scope and the owner's decisions are in research/design/w5-review1.md, and the round-1 fixes are described in w5-review2.md; both still hold. The W5 note in research/design/modes-impl.md was rewritten and describes the design as it is now.

## What the fixes did
- **Invariant A now works in two steps.** The code is the invariant-A check in src/check.mjs.
  - First, by path. Where anything stands at a document's path, or at the path init gave it, the document is either still read or `current-doc-unread`. It is never taken as retired or renamed.
  - "Still read" means the path is a regular file that the checks read as a current document or as a history file. Files are compared by what the disk says they are (`lstat` dev and inode), not by how the path is spelt. An agent file that a tool loads through a link also counts.
  - Second, only documents with nothing at their path take files this batch added. Each added file is taken once. A same-named Markdown file in history comes first; it counts as retired. A current document with the same, non-empty text comes next; it counts as renamed and gives a note.
  - The root `CLAUDE.md` is exempt before anything is taken.
- **One base branch for every check that compares with the base.** `project()` has `baseRef()`: `history.base`, else `origin/main`, or undefined when `history.base` is not valid. The history gate and the code-to-docs aid now use it too. `baseline()` uses it as well.
- **`readBaseline` keeps two kinds of notes apart.** The decision-file note is now in `decisionNotes`; `notes` keeps the note on which baseline profile was used. Every check that reads the base carries `notes`. The decisions gate and the governance report also carry `decisionNotes`.
- **`project()`'s `all` is back as it was.** Submodules are listed again. "A folder stands where the document was" is now decided inside invariant A, by the regular-file test.

## Tests
- The tests in test/invariant.test.mjs from "each file this batch added retires or renames one document only" on are new.
- test/baseline.test.mjs reads the decision-file note from `decisionNotes`.

## What to look for
- Whether each round-2 finding is fixed.
- Whether taking added files in this order can still hide a document that was dropped, or report one that was not.
- Whether `baseRef()` changed what the history gate or code-to-docs report when `history.base` is valid.
- Whether the dev/inode test misjudges a hard link, a disk that reports no inode, or Windows.
- Anything earlier rounds missed.

List all findings in one pass.

## Severity and output
- P0: data loss or security.
- P1: wrong behaviour in ordinary use.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
