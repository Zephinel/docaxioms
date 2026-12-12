# W18 round 4 — Design D review

**Verdict: changes requested.** Design D removes the configuration rewrite responsible for the previous rounds’ findings. I found two remaining P1 cases, both involving repository state that the installer does not account for.

## Findings

### P1-1 — Installing a hook can invalidate Git’s own configuration

**`src/hooks.mjs:77–78, 98–115`**

An existing Git configuration can include a file that does not yet exist. Consider this entry in `.git/config`:

```ini
[include]
    path = hooks/pre-commit
```

Both requested hooks are absent, and `core.hooksPath` is unset.

Git resolves the relative include against the directory containing the configuration file. The missing include is initially ignored, so the installer’s Git queries succeed.

The installer then creates `.git/hooks/pre-commit`. Its contents are a shell script, which is invalid as Git configuration. Subsequent Git commands encounter a configuration parsing error before they can run the hook.

The installer nevertheless returns `installed`. Its final verification checks bytes and executable access, and never asks Git to read the resulting repository configuration.

This is an existing configuration file on disk, with no environmental override, race or external hook wrapper. It falls within the requested success guarantee.

**Fix:** Before returning success, while still inside the rollback boundary, ask Git to resolve the effective configuration and hook destinations again. Treat a configuration error or an unexpected destination as installation failure and remove everything created by this run. Add a regression fixture with the missing relative include.

### P1-2 — A shared hook can run the wrong project through a work-tree symlink

**`src/hooks.mjs:23–31, 73`; `src/onboarding.md:138`**

Consider two work trees of the same repository:

```text
A/app/docaxioms.json        the project being installed
B/app -> /another/project  a directory symlink
```

The other project has its own `docaxioms.json`. Work tree B does not contain the project installed from A.

The generated hook contains:

```sh
dir='./app'
if [ ! -f "$dir/docaxioms.json" ]; then ...; fi
cd "$dir" && npx --no-install docaxioms check
```

Both `-f` and `cd` follow the symlink. The hook therefore runs the external project’s check instead of skipping B. It can stop B’s commit or push based on an unrelated project.

The installation-time `realpathSync.native()` calls establish the path in A only. They provide no guarantee about that path in B or after a branch switch.

This also matters because `check` supports project-provided executable modules (`src/check.mjs:1515–1527`). The hook may execute the other project's check implementation. I have not established an independent privilege escalation, so I classify this as P1.

**Fix:** Establish project containment when the hook runs. Resolve the work-tree root and project directory physically, and skip with a diagnostic if the project resolves outside that tree. Apply the same containment rule to the profile. Add a linked-work-tree fixture where the corresponding project directory is an external symlink.

### P2-1 — The refusal message gives an incorrect reason for some valid settings

**`src/hooks.mjs:78`; `src/onboarding.md:142`; `research/design/modes-impl.md:194`**

The code and accompanying explanation say that setting `core.hooksPath` means Git does not run hooks in the default folder.

A repository can explicitly set `core.hooksPath` to the absolute path of that very folder. In an ordinary main checkout, `.git/hooks` can also resolve to it.

Refusing installation is correct under AD-28. The explanation of Git’s behaviour is incorrect and could lead an owner to remove a valid setting unnecessarily.

**Fix:** Report the configured value and explain that the installer leaves any explicit hook configuration alone. Remove the assertion about where Git necessarily looks.

### P2-2 — Some unusable links produce an installation error instead of the prescribed refusal

**`src/hooks.mjs:86–88`**

The dangling-link branch recognises only `ENOENT`. For example:

```text
.git/hooks/file         regular file
.git/hooks/post-commit -> file/missing
```

Following `post-commit` fails with `ENOTDIR`. A symlink cycle produces `ELOOP`.

Neither link resolves to a usable destination. Both cause an exception, exit 1 and omit the required refusal line, even though the installer changes nothing.

**Fix:** Treat `ENOTDIR` and `ELOOP` as unresolved-link refusals alongside `ENOENT`. Keep genuinely indeterminate inspection failures, such as permission errors, distinct.

### P2-3 — The guide omits refusal cases and conflates existing hooks with matching installed hooks

**`src/onboarding.md:142`; `README.md:60`; `docs/decisions.md:33`**

The guide says an existing `pre-commit` or `pre-push` causes the refusal line. The implementation distinguishes three outcomes:

- Both match the generated script and executable predicate → `already`.
- One matches and the other is absent → install the missing hook.
- Either conflicts → refusal.

The guide also omits an existing non-directory destination and a dangling link inside the destination. An agent using the guide to decide what to record could misclassify these outcomes.

The README has the same abbreviated existing-file condition. AD-28's wording also omits the matching-file exception.

**Fix:** Describe conflicting hooks explicitly and list the other refusal conditions in the onboarding guide. The README can link to that description. Clarify AD-28 through the repository's permitted decision-record correction procedure if the exception needs recording there.

### P2-4 — The work-tree wording implies universal execution

**`src/onboarding.md:138`; `research/design/modes-impl.md:197–198`**

The guide says every work tree shares the folder and describes each hook running the project's check. The implementation note correctly acknowledges that a different work tree can have an effective `core.hooksPath` pointing elsewhere.

The latter work tree receives no reminder. This behaviour is explicitly allowed by the owner, but the operational guide does not tell the agent or owner about it.

**Fix:** Say that work trees using Git’s default hooks folder share these hooks. Work trees configured to use another folder retain their own behaviour.

### P2-5 — The plan retains incompatible acceptance criteria from the previous design

**`research/design/modes-impl.md:18, 190`; `research/迭代方案.md:90, 125`**

Several standing instructions still describe superseded behaviour:

- Criterion 9 says existing project hooks prevent installation, including unrelated hooks under its ordinary reading.
- The W18 introductory paragraph still requires an existing hook under `.githooks` to prevent installation.
- The iteration plan still says the agent installs tracked hooks before describing AD-28's replacement.
- The reference to the three former existing-hook cases remains alongside the replacement design.

For example, an unconfigured `.githooks/pre-commit` and an unrelated `.git/hooks/commit-msg` are both compatible with installation under the new code. A reviewer applying the old acceptance criteria would reject that correct result.

**Fix:** Update the current acceptance criteria to describe AD-28's destination and conflict predicate. Keep the former requirements explicitly identified as historical where their history is useful.

### P2-6 — The rollback test never reaches rollback after creating a file

**`test/hooks.test.mjs:186–199`; `src/hooks.mjs:98–113`**

The test removes the hooks folder and makes `.git` unwritable. Consequently, `mkdirSync(folder)` fails before either hook is created.

The assertions would still pass if the implementation stopped removing created hook files after a later failure. They also do not exercise the newly added executable verification.

The implementation itself has the right ordering for ordinary failures: each successful exclusive open is registered before writing, and the executable check is inside the `try`. The missing evidence concerns what happens after creation.

**Fix:** Add a deterministic failure after the first hook has been created, plus a failure of the post-write executable check. Assert that existing entries survive and that only this run's files and newly created directory disappear.

### P2-7 — The tests have Windows-specific failures and leave Git’s Windows shell unverified

**`test/hooks.test.mjs:99–107, 129–149, 214–235`**

Several expected reasons contain literal POSIX separators, such as `/hooks\/pre-commit is there/`. The implementation builds the displayed path with `node:path.join`, which uses backslashes on Windows.

The trailing-space repository fixture also runs on Windows, where ordinary path handling does not reliably preserve that final space.

Meanwhile, both behavioural hook executions are excluded on Windows. A Windows run therefore cannot establish that Git’s `sh` executes the generated wrapper successfully.

**Fix:** Construct expected paths with `join` or normalise separators in assertions. Restrict the trailing-space fixture to platforms that preserve it. Add an execution fixture through Git for Windows with a supported project directory containing spaces and an apostrophe.

### P2-8 — The executable-only fixture does not distinguish user access from any executable bit

**`test/hooks.test.mjs:179–184`; `src/hooks.mjs:46–50`**

Creating both files with `0700` establishes that owner-only execution is accepted. It does not establish the stated distinction between executable **for this user** and merely having an executable bit.

An implementation using `stat.mode & 0o111` would pass this fixture and the `0644` refusal fixture, despite accepting a file whose owner cannot execute it but whose other execute bit is set.

**Fix:** On POSIX under a non-root user, add an owner-readable file with only another class’s execute bit, such as `0641`, and require refusal. Retain the positive `0700` case.

### P3-1 — The README example does not identify the generated hook’s skip behaviour

**`README.md:60–67`**

The example is labelled minimal and is suitable as a manual root-level example. However, it immediately follows the installer description and omits the missing-profile branch, making it easy to confuse with the installed wrapper.

**Fix:** Label it a manual example for a project at the repository root. Briefly mention that the installed wrapper skips work trees without the project.

### P3-2 — The implementation note overstates the second-project result

**`research/design/modes-impl.md:197`; `src/hooks.mjs:90–93`; `bin/docaxioms.mjs:246–252`**

The note says the second project reports “已有”. Different project paths produce different scripts. The second invocation therefore returns `own` with the refusal line, whereas `already` is reserved for two matching hooks.

**Fix:** Name the refusal result explicitly so readers do not confuse it with successful idempotent installation.

## Test-by-test assessment

The following is a static comparison of the new tests against the implementation at `943011d`. It is not a test-run result.

| Test line | What its assertions establish | Expected against `943011d` |
|---|---|---|
| 84 | Default destination, contents, permissions, unchanged captured files, POSIX commit execution and repeat installation | Fail |
| 117 | CLI paths, nothing to commit, clone and failure advice | Fail |
| 127 | Eleven refusal fixtures on POSIX, reasons and captured state | Fail |
| 170 | Unrelated hook and sample survive successful installation | Fail |
| 179 | Matching `0700` hooks accepted, with the limitation above | Fail |
| 186 | Missing directory creation and failure before creation | Fail |
| 201 | Linked work tree selects the common hooks folder | Fail |
| 214 | Direct wrapper execution from the expected directory, then missing-profile skip | Fail |
| 229 | Generated path preserves boundary spaces on supporting filesystems | Fail |
| 237 | Missing and present owner records under both delegating modes | Pass |
| 251 | Outside-repository rejection | Pass |
| 261 | Required onboarding and README wording | Fail |

The reported **10 of 12** distinction is consistent with the source comparison on an ordinary non-root POSIX fixture. Several tests fail against the previous design simply because its destination or return shape differs. That distinction alone does not demonstrate the new safety properties.

Additional coverage gaps:

- The partial installation path, with one matching hook and one absent, has no direct fixture.
- The linked-work-tree test verifies destination selection, while the skip test simulates a missing project in the original tree. Neither executes the hook through Git in a linked work tree.
- No fixture covers an apostrophe in the project path.
- No actual push invokes `pre-push`.
- The mode tests cover an absent owner row, but do not exercise the separate `modeAuthorized()` notes branch.
- The snapshot intentionally excludes Git objects and logs. Its unchanged-state assertion is bounded accordingly.

## What I checked and found consistent

- **Revision:** `w18-hooks` was at `3fbfc55`, one commit after `ffc2398`. The only intervening change adds `research/design/w18-review4.md`. All eight requested review files match the specified implementation commit.
- **Exclusive creation:** `src/hooks.mjs:99–106` uses `wx` and never opens an existing destination for replacement. I found no ordinary overwrite or deletion of a pre-existing hook.
- **Git settings:** The new implementation contains no configuration-writing command. It removes the previous repository-wide `core.hooksPath` mutation.
- **Ordinary destination conflicts:** Existing conflicting names, case variants, linked destinations, regular-file destinations, ordinary dangling links and matching non-executable hooks are handled conservatively.
- **Rollback structure:** The write, close, chmod and executable-check paths are inside the same rollback boundary. Pre-existing matching hooks are excluded from `made`. Cleanup failures are surfaced.
- **Shell quoting:** The apostrophe replacement in `quoted()` produces the standard shell single-quote escape sequence. The `./` prefix and quoted expansions preserve spaces, apostrophes and leading hyphens. Ordinary missing profiles produce a stderr note and exit 0. The final `cd && npx` propagates failure.
- **Mode gate:** `src/hooks.mjs:60–68` shares `modeAuthorized()` with floor 1 at `src/check.mjs:1030`. Both findings and indeterminate notes prevent installation. Direct-mode consent remains an explicit onboarding responsibility, consistent with AD-26.
- **CLI:** Strict profile loading, normal refusal exit 0, successful installation exit 0 and ordinary exception exit 1 are consistent with the intended command contract, subject to the refusal cases above.
- **Decision history:** AD-27 preserves its original decision text and moves from `active` to a syntactically valid `partly superseded (where the hooks go by AD-28)`. This is permitted by AD-21 and `src/decisions.mjs:205–229`. AD-28 has a new number, active status, owner attribution and a landing at the existing `hooks` anchor. Its architectural replacement is consistent with design D.

## Evidence limits

I read the locked axioms, README, implementation, CLI, tests, onboarding instructions, decisions, research records, supporting Git and authority helpers, previous implementation and the relevant locally installed Git manual sections.

I did not edit files, build, run tests, create fixtures or temporary directories, or execute the installer or generated hooks. The failure inputs above are static deductions. Windows execution, filesystem-specific permission behaviour, actual rollback under induced failure and the historical test results remain dynamically unverified.

P1 or worse: 2