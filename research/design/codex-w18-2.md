# W18 git hooks — round 2 review

**Verdict: changes required.** The round-1 fix closes most of the original findings. The remaining blockers concern Git’s hook lookup rules, configuration scope, incomplete writes and two guarantees that the documentation makes too strongly.

## Review scope

I verified the following revisions against the local repository.

| Revision | Commit |
|---|---|
| `main` | `6bf4eaa` |
| AD-26 | `e12f3ea` |
| W18 implementation | `f7241e5` |
| Round-1 fix | `1bab8ef` |
| `w18-hooks` HEAD | `38532de` |

The difference between `1bab8ef` and HEAD is the round-2 review brief alone. `core/` is unchanged against `main`.

I read both round-1 reports, the implementation and tests, the relevant specifications and decisions, the CLI dispatch and error handling, `modeAuthorized`, `inGitRepo`, `checkCommand`, and the relevant sections of the locally installed Git 2.54.0 manuals.

This was a read-only, static review. I did not edit files, create temporary directories, build, run tests or execute installation scenarios.

## 1. Round-1 disposition

### Codex report

| # | Round-1 finding | Round-2 disposition |
|---|---|---|
| 1 | Another worktree’s hooks can be activated | **Partially fixed.** Ordinary worktree directories are inspected. Other lookup contexts remain open, findings 1–3 below. |
| 2 | Matching symlink accepted as ours | **Fixed.** `lstatSync` and `isFile()` reject links before comparing bytes. |
| 3 | Empty or whitespace-bearing configuration overwritten | **Fixed.** Status and NUL-terminated raw values are preserved. |
| 4 | Trimming Git paths directs writes elsewhere | **Partially fixed.** Installation destinations are corrected. The prerequisite still trims paths, finding 7. |
| 5 | Lexical normalization mistakes another directory for ours | **Fixed.** Only the literal `.githooks` is accepted. |
| 6 | Matching non-executable hooks accepted | **Fixed for ordinary POSIX permissions.** The executable predicate is unnecessarily restrictive, finding 8. |
| 7 | Failed writes leave partial files | **Partially fixed.** Exceptions after opening are covered. Short writes remain open, finding 5. |
| 8 | Intervening filesystem changes defeat inspection | **Answered by design scale.** Concurrent changes are expressly excluded. |
| 9 | Direct refusal points to nonexistent examples | **Fixed within W18.** The README gives the command each hook runs. The agent-hook example is deferred. |
| 10 | Direct consent test missing | **Fixed at the guide-contract level.** The test now asserts the default, affirmative prerequisite and refusal outcome. |
| 11 | Global matching configuration mistaken for local installation | **Fixed for the ordinary global case.** A conflicting local setting masked by another scope remains open, finding 3. |
| 12 | Installation does not establish trackability | **Partially fixed.** Ignored paths refuse. Executable index mode remains an issue, finding 9. CRLF is a decided limit. |
| 13 | Missing installation can stop Git operations | **Partially fixed.** The warning is present but promises too much, finding 6. |
| 14 | Tests inherit user/system Git configuration | **Fixed for the stated configuration sources.** |
| 15 | Assertions weaker than claimed | **Substantially fixed.** Remaining coverage gaps are in finding 11. |
| 16 | Windows and encoded checkout paths break the test harness | **Fixed in the harness.** `fileURLToPath`, Node permission operations and platform guards are present. Windows behavior remains unexecuted. |
| 17 | Configuration-only installation asks users to commit existing files | **Fixed.** Commit instructions depend on `wrote.length`. |
| 18 | Old-code test evidence overstated | **Fixed.** The implementation note now distinguishes module-load failure from individual failures. |

### Pi report

| Round-1 finding | Round-2 disposition |
|---|---|
| P1 — Missing examples after direct refusal | **Fixed within W18.** |
| P1 — Shared configuration affects uninspected worktrees | **Partially fixed.** Findings 1–3. |
| P2 — CRLF checkout | **Answered by design scale.** |
| P2 — Identical non-executable hooks reported installed | **Fixed.** |
| P2 — Missing dependency stops Git operations | **Partially fixed.** Finding 6. |
| P2 — Generic ownership line can be misleading | **Answered by the specified reporting contract.** The first line is prescribed and individual reasons follow. |
| P3.1 — README command inventory | **Fixed.** |
| P3.2 — Ambiguous clone instruction | **Fixed.** |
| P3.3 — README omits mode prerequisite | **Still open.** Finding 12. |
| P3.4 — Empty setting overwritten | **Fixed.** |
| P3.5 — Unreadable authorization conflated with missing authorization | **Fixed.** |
| P3.6 — Test harness portability | **Fixed in source.** |
| P3.7 — Git configuration isolation | **Fixed for user/system configuration.** |
| P3.8 — Missing layout and rollback coverage | **Partially fixed.** Finding 11. |
| P3.9 — Repository-wide installation location unclear | **Fixed.** |
| P3.10 — Reporting destination ambiguous | **Fixed.** |
| P3.11 — Ignored hook files | **Fixed.** |

## 2. Findings

### 1. P0 — Receive-side hooks in `$GIT_DIR/.githooks` can be activated without inspection

**`src/hooks.mjs:79–102,122`**

The installer inspects the common `hooks/` directory and `.githooks` under each listed worktree. That does not cover every directory in which Git resolves a relative `core.hooksPath`.

The installed `githooks(5)` manual explicitly identifies an exception to the usual working-directory rule. Receive-side hooks such as `pre-receive`, `update`, `post-receive`, `post-update` and `push-to-checkout` execute in `$GIT_DIR`. `git-config(1)` says a relative hooks path is resolved relative to the directory where the hooks run.

Consider a non-bare repository with:

- No configured hooks path.
- No hooks in `.git/hooks/`.
- An executable `.git/.githooks/pre-receive`.
- No `.githooks` in the worktree.

The inspection passes. Setting `core.hooksPath=.githooks` can activate the existing receive-side program. That program was never inspected.

This is a security-relevant execution change and requires neither a concurrent modification nor worktree-specific configuration.

**Fix:** Include Git administrative directories in the inspection wherever Git resolves the relative path from those directories. At minimum, cover the main Git directory and the distinct Git directories of linked worktrees. Reject dormant receive-side hooks before changing configuration. Add a fixture with a receive-side hook under the administrative directory.

### 2. P0 — Case-sensitive filename filtering misses hooks on case-insensitive filesystems

**`src/hooks.mjs:16–22,82,96–100`**

Both inspections use exact JavaScript string membership:

```js
HOOK_NAMES.has(one)
```

Git ultimately looks up hook paths through the filesystem. On a case-insensitive volume, an executable named `Commit-Msg` can satisfy Git’s lookup of `commit-msg`.

Two consequences follow:

- `.git/hooks/Commit-Msg` can be missed and switched off.
- `.githooks/Commit-Msg` can be missed and switched on.

The latter is particularly important because neither installation target collides with `Commit-Msg`. Both new files can be created successfully, followed by the configuration change.

This affects ordinary case-insensitive macOS volumes and Windows. It also applies to the inspection of sibling worktrees.

**Fix:** Probe the actual canonical hook paths with filesystem operations instead of relying exclusively on directory-entry spelling. Preserve the regular-file, link, content and permission checks for installation targets. Add case-insensitive-volume fixtures for both activation and deactivation, skipping them only when the fixture filesystem demonstrably distinguishes the names.

### 3. P1 — Configuration is inspected in one worktree but changed for the entire repository

**`src/hooks.mjs:72–86,112,122`**

The worktree loop checks files only. It never checks the effective configuration of the other worktrees.

This matters even without `extensions.worktreeConfig`. Git supports conditional includes based on the current branch and Git directory. The installed `git-config(1)` manual explicitly describes `includeIf "onbranch:…"` in terms of the branch checked out in a worktree.

For example:

- The main worktree has no effective `core.hooksPath`.
- A linked worktree receives `core.hooksPath=tools/hooks` through a branch-specific global include.
- Its `tools/hooks/pre-commit` is active.
- Neither worktree has a foreign `.githooks` entry.

Installation from the main worktree passes. The new repository-local setting takes precedence over the linked worktree’s global setting and switches off its existing hook.

There is a related overwrite within one worktree. An existing local `core.hooksPath=tools/hooks` can be masked by a later included value of `.githooks`. The effective read passes, while the explicit local read finds `tools/hooks`. Line 122 then replaces that existing local setting.

A worktree-specific `.githooks` value masking a different shared setting creates the same overwrite. Although general support for worktree configuration is excluded, this outcome meets the brief’s explicit exception for overwriting an existing setting.

**Fix:** Inspect the effective setting in each applicable worktree before changing shared configuration. Separately inspect the setting that will actually be written, preserving any conflicting existing value even when another scope currently masks it. Add conditional-include and masked-local-setting fixtures.

### 4. P1 — A configured path can bypass the default-hook preservation rule in the agreed specification

**`src/hooks.mjs:76–83`; `research/design/mode-agreed.md:55`; `research/design/modes-impl.md:190,194`**

The default Git hooks directory is inspected only when the effective setting is absent.

Consequently, if `.git/hooks/pre-commit` already exists and a global or local configuration already names `.githooks`, the command can create both hooks and report installation.

The agreed §4 rule and the W18 acceptance paragraph explicitly list an existing same-name hook under `.git/hooks` as a no-change case. Neither conditions that case on the current effective hooks path.

The implementation note introduces that qualification. The existing tests exercise only the unset-path case.

This differs from the broader protection of other active hooks. The original same-name refusal is an explicit acceptance case.

**Fix:** Always check the two explicitly protected names in the common hooks directory. Keep the broader scan of other default-directory hooks conditional on whether the setting would deactivate them. Alternatively, obtain an explicit amendment narrowing the original same-name rule and update both the acceptance paragraph and tests.

### 5. P1 — A short write can produce a truncated executable and a successful installation

**`src/hooks.mjs:117–122`**

The revised code correctly registers an opened file before writing it. However:

```js
try { writeSync(handle, script); } finally { closeSync(handle); }
```

`writeSync` returns the number of bytes written. The return value is discarded.

A partial write that returns a positive count instead of throwing proceeds to `chmodSync` and configuration. The command can therefore report installation with an incomplete hook. Its own subsequent `ours()` inspection will reject that file.

Registering the file for rollback fixes thrown errors, but a short write never enters the rollback path.

**Fix:** Use a complete-write operation on the already opened descriptor, or loop over a `Buffer` until every byte is written, treating zero progress as an error. Keep the existing registration and cleanup boundaries. Cover short writes on each installation target through controlled fault injection.

### 6. P1 — The documentation and CLI promise that a missing project installation always stops Git operations

**`README.md:60,62`; `src/onboarding.md:143`; `bin/docaxioms.mjs:258`; `test/hooks.test.mjs:114`; `research/design/modes-impl.md:197`**

The guide says that while docaxioms is absent from the project, the hook stops each commit and push. The CLI makes the same unconditional statement. The test requires that wording.

The generated hook runs:

```sh
npx --no-install docaxioms check
```

There is no check for a project-local installation. The README itself acknowledges two lines later that a global or cached copy can run, and that another build of the pinned version can pass.

A project without a local installation may therefore commit and push successfully. An owner relying on the stated guarantee could incorrectly assume that contributors must be using the project installation.

This meets the review brief’s threshold for a false guarantee.

**Fix:** Describe what the script actually enforces consistently across the CLI, onboarding guide, README, implementation note and test. For example:

> A failed check or an unavailable command stops the commit or push. Without a local installation, npx may use a global or cached copy.

No additional installation policy is required.

### 7. P1 — The prerequisite still trims Git paths and can reject a valid subfolder project

**`src/hooks.mjs:61–64`; `src/git.mjs:61–64`**

The installation code now removes only Git’s output terminator. Its prerequisite still does this:

```js
const prefix = git(root, ["rev-parse", "--show-prefix"]).out.trim().replace(/\/$/, "");
const top = git(root, ["rev-parse", "--show-toplevel"]).out.trim();
```

For a project under `/work/project /app`, the actual worktree top ends in a space. `inGitRepo` invokes `check-ignore` from `/work/project` instead.

If that sibling does not exist, the valid installation fails. If it exists, the prerequisite uses another repository’s ignore rules. A subfolder whose name starts with whitespace similarly has its prefix changed.

The original wrong-destination writes are corrected. The earlier inspection still uses the wrong identity, despite the round-1 fix’s claim about preserving Git paths.

**Fix:** Preserve Git’s output except for its record terminator in `inGitRepo` as well. Remove only Git’s final prefix separator. Add a trailing-space worktree containing a subfolder project and a leading-space project-folder case.

### 8. P2 — The executable predicate rejects valid executable hooks

**`src/hooks.mjs:39–41`; `test/hooks.test.mjs:145–149,208–223`**

The POSIX predicate requires all three execute bits:

```js
(stat.mode & 0o111) === 0o111
```

A file with mode `0700` or `0750` can be executable by the caller and accepted by Git. A checkout made under a restrictive umask can therefore contain both exact scripts, with Git able to run them, yet the installer refuses them as foreign.

The distinction matters to the new-clone workflow. The owner may receive the prescribed “this project has its own hooks” line for a clone containing only docaxioms’ own executable scripts.

**Fix:** Use an executable-access check appropriate to the current process on POSIX, while retaining the regular-file, non-link and exact-byte conditions. Test executable owner-only files separately from genuinely non-executable files.

### 9. P2 — The Windows installation instructions omit the executable mode required by Unix clones

**`src/hooks.mjs:23–24,119–120`; `src/onboarding.md:138`; `bin/docaxioms.mjs:257`; `test/hooks.test.mjs:208–223`**

Windows skips the POSIX executable check. Writing the scripts and calling `chmodSync` does not establish that Git will record both files as mode `100755` when `core.fileMode` is false.

A contributor can follow the instruction to commit the two new files and leave them recorded as `100644`. A subsequent Unix clone then receives inert hooks, and the command refuses them as project-owned.

This is distinct from the expressly accepted CRLF limitation. It concerns how newly generated files are initially recorded.

**Fix:** Explain that the committed files must have executable index mode, including how to stage them with `git add --chmod=+x` where necessary. Keep staging under the agent’s control. Add a fixture that verifies the index mode and the resulting clone behavior.

### 10. P2 — README shortening introduced an inaccurate description of base comparisons

**`README.md:58`; `src/check.mjs:165–172,1098`**

The README now says that when the base is HEAD, the checks “compare nothing.”

The previous wording qualified this as “nothing committed.” That qualification matters. The implementation compares the working tree against the base, and `changedFiles` also includes untracked files.

A reader running the check locally on the base branch can still receive findings for uncommitted changes. This is particularly relevant now that the README recommends a pre-commit hook.

**Fix:** Restore “nothing committed,” or say that a clean base-branch checkout has no changes against itself.

### 11. P2 — Remaining test gaps leave the strongest safety assertion unverified

**`test/hooks.test.mjs:38–51,118–205,208–235,246–255`; `research/design/modes-impl.md:198`**

The revised tests are substantially stronger. The following gaps remain material to the protection and rollback claims:

| Case | What the tests establish | What remains unheld |
|---|---|---|
| Other worktrees | Refusal for a foreign hook and a common-directory hook | Successful linked-worktree installation, effective configuration differences and administrative-directory hooks |
| Configuration | Empty, relative, trailing-space, differently spelled and matching global values | Foreign global and home-relative values, conditional includes and conflicting masked local values |
| Filesystem identity | A matching symlink file is rejected | Directory symlink, symlinked project root, case-insensitive aliases and whitespace-bearing repository paths |
| Rollback | A configuration failure leaves no new hooks directory | Partial writes, failure on the second hook, preservation of an existing matching hook, and preservation of a pre-existing directory |
| Snapshot | File bytes and modes in ordinary fixture paths | Empty directories, symlink targets, and entries under any directory named `objects` or `logs` |
| Clone | API reports configuration-only installation | The first configuration-only CLI output and executable index mode |

In particular, the rollback test accepts any thrown error matching `/config/`. It does not establish that execution reached the final configuration write after both files had been created. An earlier configuration-read failure could satisfy it.

**Fix:** Add targeted fixtures for the remaining safety boundaries. Make rollback tests establish which operation failed and compare all relevant pre-existing files and configuration afterward. Record directory existence and symlink targets when those are part of the asserted invariant.

### 12. P3 — The README still omits the mode prerequisite

**`README.md:38,60`; `src/onboarding.md:140–141`**

The README lists `hooks` and explains the existing-hook exception, but does not mention the balanced/delegated authorization prerequisite or the direct-mode consent instruction.

A README-only reader encounters an unexpected refusal in an unrecorded non-direct project. The onboarding guide explains it correctly.

**Fix:** Add a short pointer to onboarding step 8, reclaiming space elsewhere if needed.

### 13. P3 — The test suite leaves its configuration fixture directory behind

**`test/hooks.test.mjs:17–20,183`**

The module creates a temporary directory holding the isolated global configuration file. The `finally` block at line 183 empties the file but never removes the directory. The per-repository cleanup does not cover this separate fixture.

Each test-process invocation therefore leaves another temporary directory.

**Fix:** Retain the temporary directory path and remove it in a suite-level cleanup hook.

## 3. Checks without a separate finding

### Mode authorization

`src/hooks.mjs:52–60` uses `modeAuthorized` from `src/authority.mjs:178–199`, the same predicate registered for floor 1 at `src/check.mjs:1030`.

- Invalid autonomy refuses.
- Balanced and delegated refuse on findings or unreadable authorization.
- These checks precede hook creation and configuration writes.
- The CLI loads the profile strictly.
- Direct-mode affirmative consent remains an agent responsibility under AD-27.

I found no separate weaker authorization predicate or path that installs before the required owner row in the project being processed.

### Ordinary ownership and rollback

The following improvements are supported by the source:

- Empty configuration is distinguished from absent configuration.
- A foreign relative, absolute or home-relative raw value is preserved.
- `.githooks` as a file or directory symlink refuses.
- An existing hook-file symlink refuses even when its target has matching bytes.
- Exclusive creation prevents ordinary replacement of an existing file.
- Newly created files are registered before writing.
- A thrown write, close, chmod or final configuration error enters cleanup.
- Cleanup failures are included in the error message.
- Ignored installation paths refuse before writes.

The concurrency exclusion, older-version hooks, CRLF classification and alternative path spellings are accepted as instructed.

### Hook script and project location

`src/hooks.mjs:26–28,63–66` and `src/manage.mjs:48–54` produce the expected command for an ordinary root project or subfolder project.

For client-side `pre-commit` and `pre-push`, the worktree root is the appropriate starting directory. The generated `cd` uses a relative path with a protective prefix and quotes shell-sensitive characters, including embedded apostrophes. Resolving the project’s real path handles an ordinary symlinked project directory.

The hooks read working-tree content and propagate the command’s failure. They remain bypassable through `--no-verify`.

### CLI result contract

`bin/docaxioms.mjs:242–260` implements the intended distinction:

| Outcome | Exit |
|---|---:|
| Installed | 0 |
| Already installed | 0 |
| Existing project hooks or setting | 0 |
| Authorization refusal, invalid profile, outside Git, ignored files or operational failure | 1 through the ordinary error handler |

The prescribed first line for project-owned hooks is directly copyable. Its following lines give reasons. The guide assigns line 3 to balanced/delegated and the log to direct.

I consider exit 0 appropriate for the decided ownership outcome.

### Onboarding, decisions and records

AD-26, AD-27 and `research/迭代方案.md:90,125,130` consistently describe the change to a tool-installed workflow. Step 8 correctly specifies asking once under direct, yes as the default, running only after affirmative consent, and showing the README example after refusal.

The implementation note accurately separates W19 and the deferred agent-hook example. The remaining discrepancies are identified above.

The README measures **7,986 characters**, leaving 14 characters under its 8,000-character budget.

### Tests against `main`

I confirmed that `main` lacks `src/hooks.mjs` and the CLI dispatch for `hooks`.

Importing the new test module against `main` therefore fails during module loading. The twelve test bodies do not independently execute in that state. The revised implementation note correctly describes this limitation.

The new guide and command-output assertions would also disagree with the corresponding `main` content if isolated. I could not independently confirm the recorded seven individual failures against the round-1 implementation without executing tests.

## 4. Verification limits

The conclusions above come from reading source, diffs, recorded decisions and local Git documentation. I did not independently establish:

- Actual Git invocation on macOS, Windows or Linux.
- The behavior of case-insensitive volumes, conditional includes or receive-side hook fixtures in a running repository.
- Actual short-write or rollback fault behavior.
- Windows index modes or cross-platform clone behavior.
- npm resolution under different local, global and cached installations.
- The recorded test results or a passing `npm run check`.

The two P0 findings concern existing executable programs becoming active through an uninspected lookup path. The five P1 findings concern shared configuration, the original same-name refusal contract, incomplete writes, the missing-installation guarantee and path preservation.

**P1 or worse: 7**