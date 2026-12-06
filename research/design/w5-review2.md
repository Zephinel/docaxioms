# Review brief: W5, invariant A and the core version, re-review of the round-1 fixes (docaxioms, branch w5-invariant-a, round 2)

You are a read-only reviewer. Do not edit files, run git, build, run tests or create temporary folders; read the code and compute in your head. Say what you checked and what you could not check. Your final reply must be the whole report.

Repo: /Users/rexxin/Development/docaxioms, branch w5-invariant-a; the working tree is the commit and will not change while you read. The round-1 findings are in research/design/gemini-w5-1.md and pi-w5-1.md. The scope, the owner's decisions and what to look for are in research/design/w5-review1.md; they still hold. The W5 note in research/design/modes-impl.md was updated.

## What the fixes did
The round-1 findings had three causes, each fixed at its cause:
- **Each check guessed from the raw JSON whether a setting was invalid or absent.** `project()` now has `unknown(path)`, built from `invalidSettings(given)`. Every setting the two checks read asks it: `history`, `init.replaced`, `core.version` (or the whole `core`), and, when the current profile classifies the base's files, `ignore` and `core.dir`. A setting written as `null` is absent, not invalid.
- **Each check read the base on its own, from the usable profile.** That fell back to `origin/main` when `history.base` was invalid. `project()` now has `baseline()`: it reads the base once for every check, and when `history.base` is invalid it returns a `none` state with a note. The W3 decisions gate and log aid had the same fallback and now use it too.
- **"Is it there" was answered with "can the checks read it".**
  - `project()`'s `all` takes only regular files.
  - `present(path)` says whether anything stands at a path. That covers a file, a folder, or a link, including one that leads out of the repository. Anything standing there is `current-doc-unread`, not `current-doc-deleted`.
  - Retiring takes only a Markdown file.
  - The ignore rule is one function, `ignoredBy()`, shared by `project()` and `baseDocuments()`.

## Also changed
- **New owner decision.** A current document this batch added with the same text as the base's file (line endings normalised) counts as a rename. It gives no finding, and a note says where the document went.
- **Messages.** A file renamed by init is named with its new path. Notes carry only the base's `degraded`, not its decision-row notes. The version check cites A2, A6 and M2.

## Tests
- In test/invariant.test.mjs, the tests after "SemVer precedence…" are new.
- The helper `run()` now treats `base: undefined` as a base without docaxioms.json. Before, the destructuring default replaced it with the profile.

## What to look for
- Whether each round-1 finding is fixed.
- Whether `baseline()` or `unknown()` changed what the W3 checks or any other check report.
- Whether reading only regular files in `all` hides something a check used to see. Submodules and folders listed by git are the cases to think about.
- Whether the rename-by-text rule can hide a document that was dropped. For example, two base documents with the same text, or a document emptied and renamed.
- Anything the first round missed.

List all findings in one pass.

## Severity and output
- P0: data loss or security.
- P1: wrong behaviour in ordinary use.
- P2: rare or minor.
- P3: wording.

For each finding give the severity, file:line, the concrete input and the wrong result, and a fix. End with one line: "P1 or worse: N".
