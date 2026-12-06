Read-only review of W5, round 2, by Gemini. Pasted by the owner; kept as the record.

Checked by reading code: w5-review2.md, pi-w5-1.md, the W5 section of modes-impl.md, src/check.mjs (baseDocuments, ignoredBy, covers, project() with all, present, unknown, baseline, the W3 decisions gate and log aid, both W5 aids), src/baseline.mjs, src/profile.mjs, test/invariant.test.mjs. No git, builds or tests were run. Round-1 fixes found fixed: core null bypass, history.base fallback (including the W3 decisions gate and log aid), invalid history/ignore/core.dir/init.replaced, links and folders via present(), Markdown-only retirement, shared ignoredBy(), init-renamed path in messages, core vs core.version wording, axioms. The `all` isFile filter was judged not to break other checks; caching baseline() integrates with W3.

1. P1. movedTo does not claim matched files, so one added document hides several deleted base documents with the same text (two stubs "# TBD", one renamed, the other deleted: both get "renamed to docs/c.md"). Related: movedTo runs before the root CLAUDE.md exemption, so root CLAUDE.md can take a file another document needs. Fix: claim each destination once; apply the root CLAUDE.md exemption before matching.
2. P2. retired does not claim matched history files, so one retired README.md hides a deleted same-named README.md from another folder. Fix: claim each added history file once.
3. P2. Dropping baseline.notes suppresses the note that the base's docaxioms.json is not usable (mode-agreed §3 asks for it). Fix: keep the decisions-file note apart in baseline.mjs and include baseline.notes in both W5 checks.
4. P2. movedTo matches empty files (a deleted empty doc and an unrelated new empty doc), and runs before present(), so a document still there but ignored, with a copy added, is called renamed instead of unread. Fix: require non-empty text; accept a rename only when nothing is at the old path.
5. P3. Duplicate bullet in the W5 note (two bullets begin with the baseDocuments() definition). Fix: merge them.

P1 or worse: 1
