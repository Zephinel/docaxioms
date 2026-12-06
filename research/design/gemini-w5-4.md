Read-only review of W5, round 4, by Gemini, after the path-only redesign. Pasted by the owner; kept as the record.

Checked by reading code: w5-review4.md, the updated W5 note, src/check.mjs (baseDocuments, ignoredBy, covers, semver, semverOrder, project()'s present/unknown/baseRef/baseline, the history gate, codeToDocs, both W5 aids), src/baseline.mjs, test/invariant.test.mjs. No git, builds or tests were run. Found clean: the path-only rule (still read, current-doc-unread, retired with the README.project.md alias, current-doc-deleted, the root CLAUDE.md exemption); A6 handling of every setting both checks read, with null as unset; semver and semverOrder against SemVer 2.0.0; no dead code; the W5 note matches the code.

1. P2. The agent-link test replaces the root CLAUDE.md with a link, but the root CLAUDE.md is exempted before stillRead runs, so the test passes without `|| p.agentFiles.includes(file)`. Fix: test a non-root agent file made into a link.
2. P3. The test "an empty document names no rename, and a document still there is never taken as renamed" is named after the removed rename-by-text inference. Fix: rename it to what it asserts now.

P1 or worse: 0
