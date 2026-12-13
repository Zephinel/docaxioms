# W18 git hooks — round 1 review

**Verdict: changes required.** The ordinary installation path and the mode authorization predicate look sound. The main problems are the scope of Git configuration, the handling of existing hook files, and incomplete rollback.

I reviewed `git diff main` on `w18-hooks`, HEAD `8721880`. The implementation is `f7241e5`, following `e12f3ea`. The additional HEAD commit contains the review brief.

## P0 — Security or data loss

### 1. Installing in one worktree can activate another worktree’s own hooks

**`src/hooks.mjs:39–41,59–67,80`**

The installer inspects `.githooks` in the current worktree, then writes `core.hooksPath=.githooks` using `git config --local`. That configuration is shared across linked worktrees.

Consider two worktrees of the same repository.

- Worktree A has no hooks.
- Worktree B contains an executable `.githooks/pre-commit` belonging to its branch, currently inactive.
- Running `docaxioms hooks` in A passes every inspection and changes the shared configuration.
- The next commit in B executes B’s previously inactive script.

The installer has enabled code it never inspected. B could also be a balanced or delegated project whose owner has not authorized the mode.

The installed Git manual confirms that repository configuration is shared by default (`git-worktree`, Configuration File) and relative hook paths resolve from the hook’s execution directory (`git-config`, `core.hooksPath`).

**Fix:** Scope the configuration to the intended worktree where worktree-specific configuration is already available. Otherwise refuse an installation that would change shared configuration across multiple worktrees unless the affected worktrees can all be checked safely. Do not silently enable `extensions.worktreeConfig`, which has its own migration requirements. Test installation from both the main and a linked worktree with a foreign hook in the other.

### 2. A symlink to an external script can pass the ownership check

**`src/hooks.mjs:19,62–64,76,80`**

The directory itself is checked with `lstatSync`, but its two recognized entries are checked with `readFileSync`, which follows symlinks.

For example, `.githooks/pre-commit` can be a symlink to an external executable whose current contents equal the generated script. The installer accepts it, skips writing that file and activates the directory. Changing the external target subsequently changes what Git executes without changing the tracked symlink.

The symlink itself is not byte-identical to the regular file this version writes. The same implementation can also block indefinitely reading a named pipe under one of the recognized names.

**Fix:** Require each existing recognized entry to be a regular, non-symlink file before reading it. Compare raw bytes against the generated script. Treat other file types as project-owned and leave them untouched.

## P1 — Contract violations

### 3. A configured empty or whitespace-bearing hook path can be overwritten

**`src/hooks.mjs:48–52,80`**

The command accepts both exit 0 and exit 1 from `git config --get`, discards the status and calls `.trim()` on the output.

That collapses distinct states.

- An explicitly configured empty value becomes indistinguishable from an unset key.
- A path consisting of spaces becomes an unset key.
- A path such as `.githooks ` becomes `.githooks`, although the trailing space can be part of a distinct directory name on POSIX.

The first two cases permit a local configuration write over an existing setting. The third can report a successful installation while Git continues looking elsewhere.

**Fix:** Preserve the command status. Use NUL-terminated configuration output and remove only its terminator. Treat a present value that cannot be established as the intended directory as project-owned configuration.

### 4. Trimming Git’s repository paths can direct writes outside the repository

**`src/hooks.mjs:39–43,53,73–80`**

Both `--show-toplevel` and `--git-common-dir` are processed with `.trim()`.

A repository named `/work/project ` and an existing sibling `/work/project` illustrate the problem. The installer can inspect and write `/work/project/.githooks`, while the configuration command still operates on the actual repository `/work/project `.

The real repository’s own `.githooks` has not been inspected before it is activated. The sibling also receives files it did not request.

**Fix:** Remove exactly Git’s output record terminator, preserving pathname whitespace. Apply the same correction to the relevant path handling in `src/git.mjs:61–64`. Add a fixture with a trailing-space repository name and an existing sibling on platforms that support it.

### 5. Lexical path normalization can mistake another hooks directory for this one

**`src/hooks.mjs:48–50,80`**

`resolve(top, path) === dir` is a lexical comparison. It does not establish which directory the filesystem reaches.

For example, if `alias` is a symlink to `/other/sub`, the configured path `alias/../.githooks` can reach `/other/.githooks`. Node’s lexical `resolve` removes `alias/..` and classifies the result as the intended directory.

The installer writes its own files, skips the configuration change and reports installation. Git still uses another directory.

A nonexistent intermediate component followed by `..` can produce a similar false success.

**Fix:** Accept canonical, unambiguous spellings of the intended directory. For more complex paths, establish actual filesystem identity without collapsing symlink-sensitive components first. If equivalence cannot be established, preserve the existing configuration and report it.

### 6. Existing matching files can be non-executable

**`src/hooks.mjs:62–64,76–80,87`; `bin/docaxioms.mjs:253`**

Existing files are accepted solely on their decoded contents.

Two regular files containing the generated script with mode `0644` pass inspection. The command sets `core.hooksPath` or reports `hooks already installed`, although Git ignores non-executable hooks on POSIX.

The same problem can arise with newly created files under a restrictive process umask. Supplying `mode: 0o755` does not guarantee the resulting mode.

**Fix:** Verify executability on platforms where Git requires it. Set and verify the intended mode on newly created files. For pre-existing matching files that cannot run, preserve them and report the condition explicitly unless permission repair is separately authorized. Cover both a fresh install and an already-configured directory.

### 7. A failed write can leave a partial hook behind

**`src/hooks.mjs:73–84`; `research/design/modes-impl.md:195`**

A file enters `made` only after `writeFileSync` returns successfully.

An exclusive open can succeed and create the file before a later write or close fails, for example on a full filesystem. That file is absent from `made`, so rollback leaves it behind. Removing a newly created directory then fails because it is nonempty.

If `core.hooksPath` already points there, the partial file is immediately in the active hooks directory. A subsequent installation can classify it as a project-owned hook.

The implementation note promises removal of the files and directory created by the failed run.

**Fix:** Open each file exclusively, register ownership immediately after successful creation, then write and close it with explicit cleanup. Ensure failures after creation are covered by rollback. Report any cleanup failures alongside the original error. Add fault-injection coverage for a failure after opening the first and second files.

### 8. The ownership check and rollback are unsafe against intervening filesystem changes

**`src/hooks.mjs:59–67,71–83`**

The installer validates the directory once. It later skips any file that exists at line 76 without checking that it was the file previously accepted.

If another process creates a foreign `pre-push` between inspection and installation, the installer can skip it and activate it. An additional hook created after the directory scan has the same problem.

Rollback also unlinks paths solely by name. If a file created during installation has been replaced before rollback, cleanup can delete the replacement.

`wx` protects the individual creation operation. It does not protect these later decisions.

**Fix:** Track the entries accepted during preflight and the identities of files created by this invocation. Reject unexpected entries or replacements before activation, and remove only files still identifiable as this invocation’s creations. Preserve and report anything that changed unexpectedly.

### 9. The direct-mode refusal path points to examples that do not exist

**`src/onboarding.md:138`; `README.md:53–61`; `research/迭代方案.md:90,125`; `research/design/modes-impl.md:190,196`**

AD-26 says that after an owner declines, the agent gives only examples. The onboarding guide directs the agent to README’s “Run the check”.

That section contains the installation command, CI and verification advice, and limitations. It contains neither a minimal hook example nor an agent-hook example. The previous README bullet’s advice about preferring `pre-push` was also removed.

The implementation note describes the pointer as the completed refusal path, but the destination cannot fulfill it.

**Fix:** Supply the promised examples at the referenced destination, or link from that section to a maintained example document and direct the agent specifically to those examples. Keep the installation command separate from the refusal instructions. Recover README budget by shortening existing prose.

### 10. The requested direct-consent test is missing

**`test/hooks.test.mjs:175–182`; `research/design/modes-impl.md:190,197`**

W18 explicitly asks for coverage of installation following consent and no installation following refusal.

The guide test checks only four fragments. It would still pass if the guide:

- changed the default to no;
- instructed installation before the owner answers;
- instructed installation after a refusal;
- reversed which mode uses the acceptance sheet and the log.

The command cannot observe direct-mode consent, as AD-27 recognizes. That makes the guide the relevant contract boundary for this test.

**Fix:** Assert the complete direct-mode instruction, including the default, affirmative prerequisite and refusal outcome. Assert the mode-specific reporting destinations together with their conditions. Where onboarding behavior is evaluated through agent scenarios, include both consent outcomes there and identify that evidence separately.

## P2 — Incomplete or misleading behavior

### 11. An inherited matching configuration is described as a clone-local installation

**`src/hooks.mjs:48–50,80,87`; `src/onboarding.md:138`; `research/design/modes-impl.md:195`**

A global `core.hooksPath=.githooks` makes `pointed` true. The command writes the files without establishing a local setting. Removing or changing the global configuration later disables these hooks.

The implementation note acknowledges skipping an already matching path. The guide states that the command sets the path in this clone, which is not necessarily true.

**Fix:** Distinguish an effective matching path from a repository-local setting in the result and documentation. If clone-local persistence is required, establish it explicitly without replacing a different existing project setting.

### 12. A successful installation does not establish that the hooks can be tracked

**`src/hooks.mjs:69–87`; `bin/docaxioms.mjs:257`; `src/onboarding.md:138`**

A repository can ignore `.githooks/` or either hook through its ignore rules. Installation succeeds locally, but an ordinary `git add` or `git add -A` will not include those files.

The command instructs the agent to commit them without identifying this condition. A clone will not receive the expected scripts.

The branch also does not establish LF checkout for the generated scripts. On a CRLF-converting checkout, byte comparison can classify the repository’s own generated scripts as foreign, preventing the advertised clone setup.

**Fix:** Check whether the generated files are ignored and report the exact tracking action required. Document or enforce LF checkout for generated hooks without overwriting project attributes. Verify the executable index mode where the filesystem cannot represent it reliably.

### 13. A missing project installation can prevent commits and pushes

**`src/hooks.mjs:16–17`; `src/manage.mjs:48–54`; `README.md:59–61`; `src/onboarding.md:138`**

The generated script returns the status of `npx --no-install docaxioms check`. If no usable copy can be resolved, `npx` fails and Git aborts the operation. A global or cached copy may instead run, a limitation already mentioned in the README.

The guide calls the hook a reminder without explaining that a missing dependency can stop a normal commit or push. The test deliberately demonstrates the same blocking behavior for a failing check.

**Fix:** Explain that normal Git operations stop on a failed check or an unavailable CLI, how to restore the dependency, and when `--no-verify` bypasses the local reminder. Keep CI’s separate enforcement role explicit.

### 14. The test fixtures inherit the developer’s Git configuration

**`test/hooks.test.mjs:34–48,64–70,121–155`**

The fixtures run Git with the host’s normal configuration. A global `core.hooksPath`, configured template directory, signing requirement or other inherited setting can change their behavior.

In particular, the ordinary installation test can fail before installation on a machine that already has global hooks. The commit at line 68 also omits the `commit.gpgsign=false` override used by the shared helper.

The linked-worktree test’s setup commit can invoke inherited hooks.

**Fix:** Isolate system and global Git configuration for every fixture subprocess, including the CLI and Git calls made by `installHooks`. Disable signing consistently. Add explicit fixtures for global absolute, relative, home-relative and matching hook paths.

### 15. Several tests assert a weaker property than their names and the implementation note claim

**`test/hooks.test.mjs:52–75,86–119,137–173`; `research/design/modes-impl.md:197`**

| Test | Evidence gap |
|---|---|
| Second run changes nothing | Checks the returned state, without checking file identity, permissions or configuration preservation. |
| Own hooks remain unchanged | Checks directory existence, absence of one new file and one config value. Existing hook bytes, modes and the other filename are not checked comprehensively, particularly after the CLI runs. |
| Linked worktree | Exercises refusal because of a common-directory hook. It never exercises successful installation or the effect on another worktree. |
| Subfolder | Checks generated text for `app`, without executing either hook there. |
| Balanced and delegated refusal | Checks directory absence before invoking the CLI, without verifying configuration and filesystem state afterward. |
| Outside Git | Checks the API exception only. CLI exit status and absence of writes are unasserted. |

The presumed project hooks in the default-folder fixtures are also created without executable permissions, so those cases do not demonstrate preservation of a currently active hook.

**Fix:** Compare relevant files, modes and configuration before and after both API and CLI calls. Make active-hook fixtures executable. Add the missing successful worktree, rollback, subfolder execution and refusal cases.

### 16. The new test file is not portable to ordinary Windows environments or encoded checkout paths

**`test/hooks.test.mjs:13,64–65`**

`new URL(...).pathname` retains URL encoding and produces a drive-prefixed URL pathname on Windows. A checkout containing a space can therefore give Node a nonexistent CLI filename.

The test skips its POSIX mode assertion on Windows but unconditionally executes `chmod` and creates a POSIX-only stand-in. Native Windows environments do not necessarily provide that command or resolve the stand-in as expected.

**Fix:** Use `fileURLToPath` for the CLI path. Use Node filesystem operations for permissions and provide a platform-appropriate executable stand-in. Separate genuinely POSIX-only execution assertions from cross-platform installation tests.

## P3 — Wording and evidence precision

### 17. The configuration-only success message asks the user to commit files already committed

**`bin/docaxioms.mjs:254–257`; `test/hooks.test.mjs:121–134`**

In a fresh clone containing both tracked scripts, `wrote` is empty and `set` is true. The CLI nevertheless prints `commit .githooks/pre-commit and .githooks/pre-push`.

**Fix:** Print commit instructions only for newly created or demonstrably untracked files. For a configuration-only installation, report that the existing hooks were enabled in this clone.

### 18. The implementation note overstates the evidence from running the tests against old code

**`research/design/modes-impl.md:197`; `test/hooks.test.mjs:10`**

The note says all tests fail on the old code. Applying the test file to `main` without the implementation makes its static import of `src/hooks.mjs` fail during module loading. Individual test bodies cannot establish their own failures in that state.

The CLI tests and onboarding assertions would independently distinguish the old behavior if isolated. That is a different claim from observing every test fail individually.

**Fix:** Describe the missing-module failure accurately. Separate independently runnable CLI and guide tests from API tests if individual old-code failures are important evidence.

## Checked without finding a defect

- **Mode authorization.** `src/hooks.mjs:29–36` calls `modeAuthorized` from `src/authority.mjs:178–199`, the same function registered for floor 1 in `src/check.mjs:1030`. It refuses findings and notes. The CLI also loads the profile strictly before installation. I found no separate weaker authorization predicate.
- **Direct consent boundary.** Leaving direct consent to the agent follows AD-27. Step 8 correctly says to ask once, default to yes and run only after an affirmative answer.
- **Ordinary Git discovery.** Using the worktree top and common Git directory accommodates ordinary subfolders, linked worktrees and `.git` files. The shared configuration defect is separate from directory discovery.
- **Ordinary existing hooks.** The wider scan of the default hooks directory and `.githooks` follows the stated decision. A `.githooks` file or directory symlink is rejected by `lstatSync`.
- **Script working directory and quoting.** Git runs both relevant client-side hooks from the worktree root. `checkCommand` uses a relative project path, prevents `CDPATH` lookup and quotes shell-sensitive characters, including embedded apostrophes. Existing tests in `test/docaxioms.test.mjs:459–474` cover several unusual POSIX names. Resolving the project’s real path also handles an ordinary symlinked project folder.
- **Exit codes and reporting.** The project-owned case returns 0 and prints the exact copyable line specified by step 8. Ordinary thrown errors reach the CLI’s exit-1 handler. The guide assigns the line to acceptance-sheet line 3 outside direct and the log under direct.
- **Decision records.** AD-26 and AD-27 agree on consent and installation responsibility. The amended plan records the supersession of the old no-command decision. No `core/` change is present. The README replacement bullet is shorter than its predecessor.

## Verification limits

This was a static review. I read the locked axioms, README, specified decisions and design passages, changed implementation and tests, relevant existing helpers and the installed Git manuals. I did not edit files, build, run tests, create fixtures or exercise Git installations.

The filesystem, Windows, worktree, configuration and failure scenarios above are source-derived findings. I did not dynamically reproduce them. I also did not independently measure the README’s exact character count or verify the historical test-run claim.

P1 or worse: 10