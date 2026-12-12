# W18 git hooks — round 3 review

**Verdict: changes required.** The round-2 fix resolves most previous findings, including the ordinary linked-worktree, conditional-include, receive-hook, case-comparison and incomplete-write cases. Four remaining findings meet the owner's P1-or-worse threshold.

## 1. Scope and evidence

I verified the local revision boundary.

| Item | Observed |
|---|---|
| Branch | `w18-hooks` |
| Reviewed commit | `943011dafb9b7f7dd4dc6c698de6d96771ca994e` |
| Current HEAD | `dc5b079` |
| Difference from reviewed commit | `research/design/w18-review3.md` only |
| README | 7,999 characters, within the 8,000-character budget |

There were two untracked round-3 report files. I excluded them from the review.

I read the requested commit diff, implementation, tests, README, onboarding changes, W18 implementation note, earlier briefs and reports, relevant decisions, locked axioms, guide rules and supporting code. I also checked Git's documented hook lookup, configuration and worktree formats, and relevant upstream Git source.

This was a static, read-only review. I did not edit files, create temporary directories, build, run tests or execute installation scenarios.

## 2. Round-2 disposition

### Codex report

| # | Round-2 finding | Round-3 disposition |
|---|---|---|
| 1 | Receive-side hooks in `$GIT_DIR/.githooks` | **Fixed** for the enumerated Git directories. |
| 2 | Case-sensitive hook-name filtering | **Fixed** under the owner's case-insensitive comparison rule. |
| 3 | Other worktrees' configuration and masked local setting | **Partially fixed.** Both original examples are covered. Findings 1–3 below concern remaining lookup contexts. |
| 4 | Same-name default hooks bypassed when already configured | **Fixed.** |
| 5 | Short writes | **Fixed in source.** The complete-write API replaces the unchecked single write. |
| 6 | Missing local installation always stops Git operations | **Fixed.** README, guide and CLI now distinguish command availability. |
| 7 | `inGitRepo` trims meaningful whitespace | **Fixed in source.** The new test only partially establishes the regression. |
| 8 | Executable predicate rejects owner-only hooks | **Fixed for existing files.** Newly written files have a separate problem, finding 4. |
| 9 | Windows executable index mode | **Substantially fixed in the guide.** Remaining coverage and instruction limitations are below. |
| 10 | Base comparison description | **Fixed.** “Nothing committed” is restored. |
| 11 | Remaining test gaps | **Partially fixed.** The new fixtures improve coverage considerably. Several gaps remain. |
| 12 | README omits mode prerequisite | **Partially fixed.** The added wording overgeneralizes the prerequisite. |
| 13 | Configuration fixture directory leaked | **Fixed.** `test.after` removes `CONFIG`. |

### Pi report

| Round-2 finding | Round-3 disposition |
|---|---|
| P1 — No example after direct refusal | **Fixed.** README now contains a fenced hook example and the guide test checks it. |
| P2 — CRLF checkout and executable index mode | **CRLF answered by design scale.** Executable staging is addressed in the guide, with residual limitations below. |
| P2 — Generic ownership statement | **Answered by the reporting decision.** The prescribed first line remains, and the guide now requires copying the reasons too. |
| P2 — Missing installation guarantee | **Fixed.** |
| P2 — Every project is checked | **Partially fixed.** The guide identifies the selected project correctly but makes a new worktree-wide promise, finding 5. |
| P3.1 — Clone runs the command | **Fixed in the guide.** Still present in README and CLI wording. |
| P3.2 — README omits authorization | **Partially fixed.** Finding 6. |
| P3.3 — Commit files even when none were created | **Fixed.** |
| P3.4 — Ambiguous linked-worktree reason | **Fixed on POSIX.** Windows separator issue remains. |
| P3.5 — Directory symlink described as no folder | **Fixed.** |
| P3.6 — Strict profile prerequisite omitted | **Fixed** in the W18 note. |
| P3.7 — Superseded agreement left unexplained | **Fixed** in the W18 note. |
| P3.8 — README budget unverified | **Verified.** 7,999 characters. |
| P3.9 — Missing test coverage | **Partially fixed.** |
| P3.10 — Entire large hook read before comparison | **Fixed.** Size is checked first. |

## 3. Findings

### 1. P1 — A bare repository's existing default hook can be switched off

**`src/hooks.mjs:84–100,119,139`**  
**`research/design/modes-impl.md:195–197`**

The parser deliberately excludes records containing `bare`. That is correct for identifying directories containing checked-out projects. It also removes the bare repository from the effective-configuration comparison.

Consider this on-disk arrangement:

- A bare repository has an executable `hooks/pre-receive`.
- Its repository configuration has no `core.hooksPath`.
- Its only linked worktree checks out branch `other`.
- A global `includeIf "onbranch:other"` supplies `core.hooksPath=.githooks`.
- The bare repository itself does not match that conditional include.
- Neither `.githooks` directory contains a foreign hook.

The linked worktree passes inspection. Its effective setting is already `.githooks`, so `unset` remains false. The default `pre-receive` is discarded by the same-name filter at line 119.

The command then writes the repository-local setting. The bare repository loses its existing receive hook.

Git explicitly supports bare repositories with linked worktrees, and bare repositories execute hooks in their Git directory. Conditional includes can differ according to branch. See [git-worktree](https://git-scm.com/docs/git-worktree), [githooks](https://git-scm.com/docs/githooks) and [git-config](https://git-scm.com/docs/git-config).

This requires neither per-worktree configuration nor concurrent modification.

**Fix:** Preserve the bare record as a configuration and default-hook lookup context. Inspect its effective setting independently. Include its unset state in the decision to protect all common-directory hooks. Add a bare-plus-linked-worktree fixture with a branch-specific include.

### 2. P0 — A separate main Git directory can hide the main worktree's dormant hooks

**`src/hooks.mjs:84–89,96–115,139`**

The inspection assumes that the main path returned by `git worktree list` identifies the actual main checkout.

That assumption does not hold universally. Git's main-worktree implementation derives the reported path from the common Git directory by removing a terminal `/.git`. It does not reconstruct an independently located checkout from its `.git` pointer. This behavior is visible in [Git 2.54.0 `worktree.c`, `get_main_worktree`](https://github.com/git/git/blob/v2.54.0/worktree.c#L105-L130).

Consider a repository with:

- A main checkout at `/projects/main` whose `.git` file points to `/storage/repository`.
- A linked checkout at `/projects/linked`.
- No configured hooks path.
- An executable `/projects/main/.githooks/commit-msg`.
- No corresponding foreign hook under `/storage/repository` or the linked checkout.

Run the installer from the linked checkout.

The listed main path can be `/storage/repository`. The fallback at line 89 adds the current linked checkout only. It does not recover `/projects/main`.

The loop can therefore inspect the Git storage directory and linked checkout while missing the actual main checkout. Writing the shared setting activates the main checkout's existing executable.

This is a security-relevant activation of an uninspected program. A `.git` file and separately located Git directory are supported repository arrangements, and the brief expressly includes repositories whose `.git` is a file.

**Fix:** Establish the identity of the main checkout independently of the listed storage path. Where Git cannot establish that identity from the current checkout and repository configuration, refuse the shared configuration change. Cover installation from both the main and linked checkout of a separately stored repository.

### 3. P0 — UTF-8 replacement can silently remove an existing worktree from inspection

**`src/git.mjs:16–19`**  
**`src/hooks.mjs:84–89,139`**

`git worktree list --porcelain -z` preserves pathname bytes, but the shared Git wrapper requests UTF-8 string decoding before the records are parsed.

On a POSIX filesystem, a worktree directory can contain bytes that are not valid UTF-8. Node replaces invalid sequences with `U+FFFD` during decoding. See [Node.js Buffer encoding documentation](https://nodejs.org/api/buffer.html#buffers-and-character-encodings).

For an existing linked worktree with such a pathname:

1. Git returns the real pathname bytes.
2. The wrapper decodes them into a different pathname.
3. `statOf(tree)` returns `undefined` for that different pathname.
4. Line 88 silently drops the record as a missing directory.
5. The installer can change the shared setting without inspecting that worktree's hooks.

An existing executable `.githooks/commit-msg` in the omitted checkout can consequently become active.

The owner's exclusion for a worktree whose directory is gone does not cover an existing directory lost through decoding.

**Fix:** Obtain the worktree-list output as bytes and decode pathname fields strictly. If any existing lookup context cannot be represented faithfully by the implementation, refuse the configuration change. A strict decoding refusal is sufficient without redesigning all filesystem operations around byte paths.

Add a POSIX fixture containing an invalid-UTF-8 linked-worktree pathname and a dormant hook.

### 4. P1 — Newly created hooks can be reported installed without being executable

**`src/hooks.mjs:39–43,130–139,147–148`**

The new `ours()` predicate correctly uses `accessSync(file, X_OK)` for an existing POSIX hook.

The write path has a weaker completion condition. After writing the script, it calls `chmodSync(file, 0o755)` and proceeds directly to the configuration write.

On a writable Linux filesystem mounted `noexec`, setting mode `0755` can succeed while executable access fails. Linux honors `MS_NOEXEC` in executable-access checks. See [access(2)](https://man7.org/linux/man-pages/man2/access.2.html).

The resulting sequence is:

- Both files are successfully created.
- Both mode changes succeed.
- The configuration is written.
- The command returns `installed`.
- Git cannot execute the hooks.
- A subsequent installation can classify those same files as foreign through `ours()`.

That is a successful installation report for hooks that cannot run, within the owner's stated threshold.

**Fix:** Apply the same executable-access requirement to newly created files after `chmodSync` and before writing the configuration. Let failure enter the existing rollback path. Reusing the existing ownership predicate would also verify the final bytes.

### 5. P1 — The guide promises execution in worktrees where the hooks do not exist

**`src/onboarding.md:138`**  
**`src/hooks.mjs:107,114,130–139`**

The guide now says:

> so they run on every commit and push in every work tree of it

The setting is shared, but the installation writes files only when `folder === dir`, meaning the invoking checkout.

A straightforward counterexample requires no unusual Git layout:

- Two ordinary worktrees exist.
- Neither contains `.githooks`.
- The installer runs successfully in the first.
- The second retains no `.githooks/pre-commit` or `.githooks/pre-push`.

A commit in the second worktree runs neither hook. Committing the files in the first tree does not place them in an independently checked-out branch.

Git resolves relative hook paths from the applicable execution directory. See [git-config, `core.hooksPath`](https://git-scm.com/docs/git-config#Documentation/git-config.txt-corehooksPath).

The new wording also overstates execution in worktrees where the committed project folder is absent or where `--no-verify` is used.

**Fix:** State the distinction explicitly:

> The setting applies to the whole repository. Git runs these hooks in each worktree that contains them. Each checks the project folder selected when the hooks were made.

Keep the existing instruction to commit newly created files. No additional cross-worktree writing is necessary.

### 6. P2 — The README gives direct mode the wrong prerequisite

**`README.md:38`**  
**`src/hooks.mjs:54–62`**  
**`src/onboarding.md:140–141`**

The command table now says:

> waits for a recorded mode

Direct mode requires affirmative owner consent during onboarding. It does not require a recorded mode, and the command cannot enforce that consent.

The recorded-owner-row prerequisite applies to balanced and delegated modes.

The README is stricter than the implementation, so I am classifying this below P1 under the owner's scale. It can still lead a direct-mode reader to create an unnecessary decision or misunderstand the authorization boundary.

**Fix:** Replace the clause with a short link to the onboarding rule, reclaiming characters elsewhere if needed. For example:

> Adds optional git hooks. See [when](src/onboarding.md) to run it.

The guide already contains the authoritative instructions.

### 7. P2 — The README example is presented as the generated content for subfolder projects too

**`README.md:60–65`**  
**`src/hooks.mjs:27–28,68`**  
**`src/manage.mjs:48–54`**

The README introduces the fenced example with “each holds”. Its script runs the check directly.

For a project under `app/`, the command generates:

```sh
cd ./app && npx --no-install docaxioms check
```

The README example omits that directory change. A reader showing or adapting the example after declining installation can run the check from the wrong project directory.

The omitted explanatory comment is harmless. The omitted directory change has behavioral significance.

**Fix:** Introduce the example as the worktree-root case. For example, replace “each holds” with “at root” and shorten the surrounding sentence to preserve the budget.

### 8. P2 — The new conditional-include fixture writes an invalid configuration on ordinary Windows paths

**`test/hooks.test.mjs:227–232`**

The test interpolates a native filesystem path directly into Git configuration:

```js
writeFileSync(EMPTY, `[includeIf "onbranch:other"]\n\tpath = ${extra}\n`);
```

On Windows, this produces paths containing backslashes. Git's configuration syntax interprets backslashes as escapes. Some sequences change the value and others are invalid. This also affects some valid POSIX directory names.

The test can therefore fail during Git configuration parsing before reaching the intended conditional-lookup assertion.

See [git-config syntax](https://git-scm.com/docs/git-config#_syntax).

**Fix:** Have Git write the fixture's configuration value through `git config --file`, or use a relative include path. Since `EMPTY` and `extra` are in the same directory, `path = other` is sufficient.

### 9. P2 — The whitespace regression test does not establish preservation of the leading-space prefix

**`test/hooks.test.mjs:248–259`**  
**`src/git.mjs:60–65`**

The new test correctly exercises a worktree top ending in a space. It also checks that the generated hook enters `./ app`.

However, the generated script gets its path from `realpathSync.native(root)` and `checkCommand`. It does not use `inGitRepo`'s `--show-prefix` result.

A regression that restores `.trim()` only on the prefix can still pass:

- The real prefix is ` app`.
- The incorrect prefix becomes `app`.
- Neither path is ignored in the fixture.
- `check-ignore` returns the same result.
- The hook still contains the correct directory change.

The fixture also uses a trailing-space directory name without a Windows guard, although ordinary Windows path handling does not reliably preserve such names.

**Fix:** Add an ignore rule for `app/` while keeping ` app/` eligible, or reverse the distinction in a separate refusal fixture. Run the trailing-space case only on a filesystem that preserves the name.

### 10. P2 — Important parts of the no-change and rollback claims remain untested

**`test/hooks.test.mjs:38–51,202–237,262–277,300–309`**  
**`research/design/modes-impl.md:202`**

The revised tests materially improve the evidence, particularly for empty directories, symlink destinations, masked configuration and the exact failed configuration command.

The remaining gaps are:

| Boundary | Remaining gap |
|---|---|
| Linked worktrees | No successful installation from a linked checkout or foreign hook under its individual Git directory. |
| Main checkout identity | No bare-plus-linked or separately stored main Git directory fixture. |
| Ownership refusal | No directory-symlink fixture, foreign home-relative setting fixture or invalid-autonomy fixture. |
| Conditional include | Checks state and reason, without comparing files and configuration before and after. |
| Rollback | No second-hook failure, existing matching hook preservation, pre-existing directory preservation or executable-access failure after creation. |
| Snapshot | Skips every entry named `objects` or `logs`, including ordinary project directories outside `.git`. |
| Clone | The CLI is invoked after the API has already configured the clone. Its first configuration-only output remains untested. |
| Executable mode | No assertion that the committed index holds mode `100755`. |

The implementation note correctly acknowledges the lack of a short-write test. I would not reopen that as a separate blocker given the replacement with a complete-write API.

**Fix:** Prioritize fixtures for findings 1–4, then strengthen the existing conditional-include and rollback assertions. Restrict snapshot exclusions to the Git internals they intend to omit.

### 11. P3 — The linked-worktree reason has platform-dependent separators

**`src/hooks.mjs:97,112`**  
**`test/hooks.test.mjs:213`**

The current-worktree reason uses `shown()`, which converts native separators to `/`. The other-worktree reason interpolates the native `join()` result unchanged.

The new test requires:

```js
/-linked\/\.githooks\/pre-commit \(another work tree\) is there/
```

On Windows, the constructed path can contain backslashes, so this assertion can fail even when the correct foreign hook was detected.

**Fix:** Normalize displayed paths consistently, or make the test compare an expected native path.

### 12. P3 — Clone instructions still attribute the action to the clone

**`README.md:67`**  
**`bin/docaxioms.mjs:257`**

Step 8 correctly says:

> In each new clone, run the command again.

The README still says “clones rerun the command”, and the CLI says “a new clone runs docaxioms hooks again”.

Neither Git nor the clone automatically executes the installer.

**Fix:** Use “rerun in each clone” in the README and an imperative instruction in the CLI.

### 13. P3 — The README shortening removes the distinction between check JSON and garden JSON

**`README.md:40`**  
**`bin/docaxioms.mjs:147–161`**  
**`src/garden.mjs:43–49`**

The previous wording specifically attributed the finding fields and `checked` count to `check`.

The revised wording follows a sentence identifying both JSON-capable commands and describes `--json` without that qualification. `garden --json` emits a manifest containing descriptions, paths and stage-card information.

**Fix:** Restore the `check` qualifier, for example “`check --json` gives each finding …”.

## 4. Checks without further findings

### Worktree parsing

The parser at `src/hooks.mjs:84–88` correctly handles the documented porcelain structure for representable paths:

- NUL-terminated attributes with `-z`.
- An empty attribute terminating a record.
- `worktree` as the first attribute.
- Standalone boolean attributes such as `bare`.
- Additional fields such as `locked`, `prunable` and `detached`.

The record-based approach avoids confusing text inside a reason with a new worktree attribute. The remaining problems concern which contexts are inspected and how pathname bytes reach the parser.

### Folder deduplication and hook names

The `seen` set prevents repeated inspection of identical folder strings across ordinary main, linked and common Git directories.

For ordinary layouts:

- The invoking worktree alone contributes installation targets.
- Shared Git directories are inspected once.
- Git-directory hooks are treated as foreign.
- Other worktree hooks are compared against the generated script.
- Case-normalized membership covers the documented hook-name list.
- Same-name default hooks are protected regardless of the current effective setting.
- Other default hooks are protected when an inspected worktree has no setting.

I found no missing hook name in the list against the current [githooks manual](https://git-scm.com/docs/githooks).

### Configuration and writes

The round-2 examples involving conditional includes and masked repository-local configuration are addressed by the separate effective and `--local` reads.

The implementation also retains:

- Empty-value preservation.
- Exact comparison with `.githooks`.
- Exclusive creation.
- Registration for rollback immediately after opening.
- Complete descriptor writes.
- Explicit permission setting.
- Configuration as the final normal write.
- Reverse-order removal of newly created files.
- Reporting of cleanup failures.

The owner-defined exclusions for environment configuration, `-c`, concurrent changes, `extensions.worktreeConfig`, CRLF, older scripts and differently spelled paths remain accepted.

### Authorization and reporting

The onboarding guide correctly preserves the central AD-26 and AD-27 decisions:

- Direct asks once, defaults to yes and requires an affirmative answer.
- A no results in an example without installation.
- Balanced and delegated wait for the owner's recorded mode.
- Existing ownership produces the prescribed line and reasons.
- The reporting destination is acceptance-sheet line 3 for balanced/delegated and the log for direct.
- The guide distinguishes an unavailable command from a missing local dependency.

The W18 note now explicitly identifies the superseded agreement passages and the strict-profile prerequisite.

### Newly added tests

| Test or assertion | Static assessment |
|---|---|
| Mixed-case hooks in both directories | Establishes the owner's conservative name-comparison policy. |
| `.git/.githooks/pre-receive` | Establishes refusal for the main administrative directory. |
| Same-name default hook with matching inherited setting | Establishes unconditional same-name refusal. |
| Masked repository-local value | Establishes preservation of the directly stored setting. |
| Conditional include in another worktree | Establishes the intended reason on a correctly formed fixture. See finding 8. |
| Owner-only executable hooks | Establishes acceptance of matching `0700` files on POSIX. |
| Whitespace-bearing paths | Establishes trailing-space handling and generated script quoting. See finding 9. |
| Configuration-write rollback | The exact error assertion now establishes that the final configuration command was reached. |
| Guide and README | Establishes the specified textual contract, including a fenced example. It does not establish the example's applicability to subfolder projects. |
| Configuration fixture cleanup | Suite-level cleanup is present. |

## 5. Verification limits and count

I did not dynamically verify the counterexamples, filesystem behavior, Windows execution, conditional includes, npm resolution, rollback failures, historical test results or a passing `npm run check`. The findings above are source-derived, with Git and platform documentation supporting the relevant lookup and execution behavior.

The severity count is:

| Severity | Count |
|---|---:|
| P0 | 2 |
| P1 | 3 |
| P2 | 5 |
| P3 | 3 |

The two P0 findings concern activation of existing executable hooks in omitted worktrees. The three P1 findings concern deactivation of a bare repository's hook, an installation reported successful without executable access, and the guide's unsupported promise of execution in every worktree.

P1 or worse: 5