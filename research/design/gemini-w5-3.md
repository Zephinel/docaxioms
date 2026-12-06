Read-only review of W5, round 3, by Gemini. Pasted by the owner; kept as the record.

Checked by reading code: w5-review3.md, the rewritten W5 note, src/check.mjs (project() with all, present, unknown, baseRef, baseline; the W3 decisions gate and log aid; the history gate; codeToDocs; both W5 aids), src/baseline.mjs, src/governance.mjs, src/profile.mjs, test/invariant.test.mjs. No git, builds or tests were run. Round-2 fixes found fixed: the taken set, the root CLAUDE.md exemption before claiming, empty text rejected, present() before retirement or rename, decisionNotes split out and wired into the decisions gate and governance, the duplicate bullet. baseRef() keeps the history gate and codeToDocs as before when history.base is valid.

1. P1. On a disk that reports ino 0n, node() is undefined for every file, readNodes is empty, and every non-agent base document is reported current-doc-unread (project() handles the same case for agent files). Fix: fall back to paths when node() is undefined, with a regular-file test.
2. P1. The greedy single pass misassigns same-named documents: api/README.md renamed to docs/api.md (same text) and cli/README.md retired to docs/old/2026/README.md; api/README.md takes the history file first, so cli/README.md is reported current-doc-deleted and the rename note is missed. Fix: an augmenting-path bipartite matching, with history candidates listed before text candidates.
3. P2. A hard link to another read document hides current-doc-unread (docs/a.md ignored, hard-linked to docs/b.md). Fix: use dev:ino only for paths that differ in letter case.
4. P3. The W5 note says every check that reads the base carries baseline.notes, but the W3 log aid does not. Fix: add it there, or narrow the sentence.

P1 or worse: 2
