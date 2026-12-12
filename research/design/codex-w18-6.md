# W18 · Design D · Round 6

**Verdict: changes requested.** Three P1 findings remain. No confirmed P0.

Reviewed `5c3cdaaf6d6761364c0bd96e73f50e399194d65f` on `w18-hooks`. HEAD is `63372b0`; the only intervening change adds the round-6 review brief.

All findings are static deductions. I have excluded the owner's accepted limitation concerning includes that become effective later.

## Findings

### P1-1 — An immediately activated include can still change the repository's configuration and disable commits

**`src/hooks.mjs:137–140`; `test/hooks.test.mjs:215–226`**

The new check establishes that Git can read its configuration and that `core.hooksPath` remains unset. It does not establish that creating the hooks directory leaves the repository's other effective settings unchanged.

Reuse the new regression fixture exactly, except that `.git/redirect` contains:

```ini
[core]
    bare = true
```

The repository initially has no hooks directory. Its configuration ends with an include of `optional`, a symlink pointing to `hooks/../redirect`.

1. Before installation, that include cannot resolve. Git recognises the working tree.
2. Creating `.git/hooks` makes the include effective immediately.
3. The resulting configuration is valid. `git config --list` can read it, and `git config --get core.hooksPath` finds no setting.
4. The installer returns `installed`. Git now treats the repository as bare, so an ordinary commit in that working tree fails before running the hook.

Even an immediately activated include containing an unrelated valid setting would contradict the guarantee that installation changes no Git setting.

This is distinct from the accepted limitation. The configuration has already changed when the command reports success.

**Fix:** Capture Git's effective configuration before creating the destination and compare it with the configuration inside the rollback boundary after writing. Reject any change. Reconfirm that Git still recognises the same working tree. Extend the new fixture with `core.bare = true` and a valid unrelated setting.

### P1-2 — The recovery advice still identifies edited hooks as safe to remove

**`src/hooks.mjs:65–73`; `test/hooks.test.mjs:164–167`; `research/design/modes-impl.md:194`**

`whose()` accepts any replacement of the `dir=` line, provided the line count and all other lines match.

For example, an owner modifies the generated hook's assignment to run an additional project-specific check:

```sh
dir='./app'; make lint || exit 1
```

Every other line remains unchanged.

The modified hook passes both `startsWith("dir=")` and the comparison that exempts that entire line. The reason consequently identifies it as generated for another folder and advises removing it by hand if that project no longer needs it.

That assignment cannot have been emitted by `hookScript()`. It contains owner-written behaviour that following the advice would discard.

The new regression fixture appends a separate line. It cannot distinguish the current implementation from one that correctly recognises only generated assignments.

**Fix:** Recognise only the exact assignment syntax emitted by `quoted()`, recover the literal directory without evaluating shell code, regenerate the complete wrapper and compare its bytes. Give removal advice only on an exact match. Otherwise report `is there`. Add an edited-assignment fixture.

### P1-3 — A case-variant executable hook receives incorrect recovery instructions

**`src/hooks.mjs:71,119`; `test/hooks.test.mjs:132,148`**

The refusal predicate and the explanation predicate disagree.

Consider an executable `Pre-Commit` with exactly the bytes that `hookScript(root, top)` produces.

- The case-insensitive comparison finds the conflict.
- `HOOKS.includes(name)` is false because the spelling differs.
- The installer calls `whose()` without checking executable access.
- `text === script` is true, so the reason says the file is not executable for this user and recommends making it executable or removing it.

The file is already executable. Making it executable again cannot resolve the refusal. On a case-insensitive filesystem, this can also be the working hook Git already runs.

This contradicts the round-5 recovery rule that the executable-permission explanation applies only to a matching hook that cannot execute. The advice can lead an owner to remove a working hook unnecessarily.

**Fix:** Classify a case-only name conflict separately before calling `whose()`. Report the existing spelling and leave the file alone. Reserve executable-permission advice for a canonical filename whose bytes match and whose executable-access check actually failed. Add an executable, exact-byte `Pre-Commit` fixture.

### P2-1 — The CLI follows a linked profile before reaching the new refusal

**`bin/docaxioms.mjs:31–36,246`; `src/hooks.mjs:83–95`; `test/hooks.test.mjs:311–321`**

The generated hook correctly skips a linked profile. The installation command still evaluates `loadProfile(root, { strict: true })` before entering `installHooks()`.

That opens and parses the symlink target. Mode validation also precedes the link check inside `installHooks()`.

Consequences include:

- A link to invalid JSON produces a parsing error instead of the promised link refusal.
- A link to another project's balanced profile can produce an owner-authorisation error.
- A link to a FIFO can block the CLI while reading the profile, before the refusal is reached.

The new fixture passes an already loaded profile directly to `installHooks()`. It cannot detect this ordering problem.

The ordinary valid-profile case does prevent installation, so I have not classified this as an incorrect successful installation.

**Fix:** Check the profile with `lstatSync` before the CLI opens it. Keep the installer boundary consistent for direct callers. Exercise the CLI against a linked profile whose target is invalid JSON and require the link-specific error.

### P2-2 — Genuine generated hooks for newline-containing folders are not reliably recognised

**`src/hooks.mjs:68–73`; `src/onboarding.md:142`; `test/hooks.test.mjs:299–309`**

This round deliberately supports project names ending in a newline. The recognition logic still assumes the assignment occupies exactly one physical line.

For example, install for `app␊`, then invoke the command for `other` in the same repository. The first hook has an additional physical line inside its quoted assignment.

`lines.length !== script.split("\n").length` returns true. The reason becomes only `is there`, despite the file being an unedited wrapper generated by this version.

The guide promises that the reason identifies a hook made for another folder. The new execution test does not exercise subsequent recognition.

**Fix:** Recognise the assignment as a complete quoted value between the generated prefix and suffix, including embedded newlines. The exact regeneration check proposed in P1-2 can cover both cases. Test installation for one newline-containing folder followed by refusal for another project.

### P2-3 — Step 8 narrows the refusal predicate and makes the recording instruction ambiguous

**`src/onboarding.md:142`; `test/hooks.test.mjs:379`**

The revised guide says `core.hooksPath` is “set to any folder”. AD-28 and the implementation refuse any explicit value, including the empty value already exercised at `test/hooks.test.mjs:135`.

The new profile-link sentence also sits between the ordinary refusal line and “write that line and the reasons”. A profile-link error exits 1 and does not print that refusal line. An agent following the paragraph could record the wrong outcome.

The wording test permits arbitrary text between `when` and the recording instruction, so it accepts both problems.

**Fix:** Say `core.hooksPath` is set to any value, including an empty one. Keep the recording instruction adjacent to the ordinary refusal. Give the linked-profile error its own sentence or bullet.

### P3-1 — The implementation record claims a rollback fixture that is absent

**`research/design/modes-impl.md:200`; `test/hooks.test.mjs:204–226,240–253`**

The new review record lists `首个文件写完后失败时撤回` among the added tests.

Neither post-write fixture induces failure between the first and second writes. Both reach configuration verification after the loop has finished writing both hooks. The permissions fixture fails before creating the directory.

The new directory rollback fixture is useful, but it does not establish cleanup after only the first hook has been created.

**Fix:** Correct the record to identify the actual post-write configuration failure and directory cleanup. Add a separate first-write-success/second-write-failure fixture before claiming that coverage.

### P3-2 — The refusal-matrix test still understates its scope

**`test/hooks.test.mjs:127–186`**

The test title still names project hooks, a hooks setting and a linked folder. Its body now covers considerably more, including a non-directory destination, link cycles, executable access, another project's wrapper and edited wrappers.

This remains a wording issue from Pi's round-5 report.

**Fix:** Name it after the AD-28 refusal predicate and the preservation of existing files and settings.

## Round-5 disposition

### Codex

| Round-5 finding | Round-6 assessment |
|---|---|
| P1-1 Newly effective `core.hooksPath` | Original example fixed. Other immediately effective configuration changes remain open, P1-1. |
| P1-2 Trailing newline corruption | Fixed. The sentinel preserves pathname newlines through command substitution. |
| P1-3 External profile | Hook skip fixed. Installation refuses ordinary linked profiles, but the CLI still reads the target first, P2-1. |
| P1-4 Unsafe recovery advice | Partly fixed. Appended commands are recognised as edits. Assignment edits and case-only conflicts remain, P1-2 and P1-3. |
| P2-1 Incorrect `core.hooksPath` explanation | Fixed in the comment, guide and implementation record. Revised refusal wording has a separate gap, P2-3. |
| P2-2 Windows execution | Still open as an evidence gap. No new Windows execution fixture. |
| P2-3 Umask-dependent `0641` fixture | Fixed. Explicit chmod and a mode assertion establish the intended permissions. |
| P2-4 Incomplete plan and criterion 9 | Fixed. Both now describe the current conflict cases and refer to the governing predicate. |
| P3-1 Misleading verification error | Fixed. The message covers content and executable verification. |
| P3-2 README skip behaviour | Guide fixed. README still delegates to step 8. Minor documentation gap. |

### Pi

| Round-5 finding | Round-6 assessment |
|---|---|
| P2-1 Second-project recovery advice | Ordinary generated folders are named and the guide assigns the choice to the owner. Recognition remains incomplete, P1-2 and P2-2. |
| P2-2 Includes that become effective later | Answered by the owner's decision and recorded at `modes-impl.md:197`. |
| P3-1 Incorrect setting explanation | Fixed. |
| P3-2 Same-folder non-executable hook | Fixed for the canonical filename. Case-variant regression in P1-3. |
| P3-3 Function documentation | Partly fixed. `hookScript()` now describes sharing and skips. `installHooks()` still omits the explicit linked-profile refusal from its exception description. |
| P3-4 Coverage | `ELOOP` and rollback with a newly created directory added. Other execution and rollback gaps remain. |
| P3-5 README example | Unchanged. The manual example is labelled and links to the guide. |
| P3-6 Stale counts | The 11-case count is removed. The 10-of-12 comparison is defensible as historical. The new coverage claim is inaccurate, P3-1. |
| P3-7 Test name | Still open, P3-2. |

## Test-by-test assessment

I compared all 19 current tests with `943011d`'s installer, generated wrapper and CLI. The following are expected outcomes on an ordinary non-root POSIX system, without executing them.

| `test/hooks.test.mjs` | What the assertions establish | Against `943011d` |
|---|---|---|
| 84 | Destination, bytes, permissions, captured state, actual commit invocation and repeat installation | Fail |
| 117 | CLI output, clone instructions and failure advice | Fail |
| 127 | Refusal state, captured files, reasons and CLI output across the matrix. Recovery coverage has the gaps above. | Fail |
| 188 | Installation beside unrelated existing hooks | Fail |
| 197 | Owner-only executable matching wrappers accepted | Fail |
| 204 | Rollback when the written hook invalidates configuration | Fail |
| 215 | Newly effective `core.hooksPath` causes rollback, including removal of the new directory | Fail |
| 228 | A symlinked project selects its repository's hooks folder | Fail |
| 240 | Missing directory creation and failure before creation | Fail |
| 255 | Installation from a linked work tree selects the common destination | Fail |
| 268 | Direct wrapper execution, missing profile, external directory and linked-profile skips | Fail |
| 299 | Distinguishable sibling projects with and without a trailing newline | Fail |
| 311 | Installer API refuses a linked profile supplied alongside an already loaded profile | Fail |
| 323 | Direct wrapper execution with quotes, dollar sign and spaces | Fail |
| 333 | Generated path preserves boundary spaces | Fail |
| 341 | Missing and present owner decisions under both delegated modes | Pass |
| 355 | Unexpected positional produces the CLI usage message | Fail |
| 363 | Rejection outside Git | Pass |
| 373 | Selected guide and README wording | Fail |

**Expected distinction: 17 of 19 tests.** Several distinguish the designs through destination or return shape alone.

The new `0641`, `ELOOP`, trailing-newline, linked-profile skip and newly effective hooks-setting fixtures address their stated examples. The edited-wrapper fixture covers an appended command only.

Remaining evidence gaps include:

- No induced failure between the two writes or during post-write executable verification.
- No real `git push` invoking `pre-push`.
- No hook execution in an actual linked work tree.
- No generated hook executed under Git for Windows.
- No fixture for one matching hook and one absent hook.
- No CLI-level linked-profile refusal fixture.
- No assertion holding every individual condition in the guide's refusal paragraph.

The snapshots deliberately exclude Git objects and logs.

## Other checks

**Destination and preservation — `src/hooks.mjs:98–135`.** Resolving Git's answers against the physical project directory remains sound for the previously reported symlinked-root example. Existing matching files are excluded from the write list. Exclusive creation uses `wx`. I found no additional direct overwrite, deletion of a pre-existing file or write outside the intended hooks folder in the changed code.

**Rollback — `src/hooks.mjs:124–147`.** Each newly opened file is registered before writing. Closing, chmod, executable verification and both configuration checks remain inside the rollback boundary. Cleanup proceeds in reverse creation order and reports failures. The newly created directory is included in cleanup. The outstanding configuration issue is what the installer considers success.

**Shell behaviour — `src/hooks.mjs:27–40`.** The single-quote escape and `./` prefix handle ordinary apostrophes, spaces, dollar signs and leading hyphens. The sentinel survives command substitution, and `%?x` removes the `pwd` terminator and marker while retaining pathname newlines. The missing-profile, linked-profile and external-folder branches emit stderr notes and exit 0. The final command propagates check failure. Windows shell behaviour remains dynamically unverified.

**Mode gate and exits — `src/hooks.mjs:83–95`; `src/authority.mjs:178–194`; `src/check.mjs:1030`; `bin/docaxioms.mjs:242–258`.** The installer uses floor 1's `modeAuthorized()` predicate. Findings and indeterminate notes block installation. Direct-mode consent remains the onboarding responsibility under AD-26. Ordinary refusal, installation and repeat installation exit 0. Invalid input and installation errors exit 1.

**Guide and README — `src/onboarding.md:138–143`; `README.md:38,60–67`.** The destination, untracked installation, absence of a commit step, clone instructions, direct consent and ordinary refusal line are consistent with design D, subject to the findings above. The README's manual example remains distinguishable from the installed wrapper.

**Decision history — `docs/decisions.md:26,31–33`; `src/decisions.mjs:205–229`; `research/迭代方案.md:125`.** AD-27 retains its original decision text from `943011d` and moves from `active` to the valid `partly superseded (where the hooks go by AD-28)` form. AD-21 permits that transition. AD-28 is a new active owner decision with an existing `#hooks` landing. Its summary accurately describes the intended design. Criterion 9 and the iteration-plan landing now reflect the selected predicate.

## Evidence limits

I read the locked axioms, README, round-4 and round-5 briefs, prior findings, the requested commit diff, current installer and tests, relevant CLI and Git helpers, authority predicate, decision-status implementation, onboarding instructions and design records. I compared the relevant implementation and CLI paths with `943011d`.

I did not edit files, build, run tests, create temporary folders, execute the installer or invoke generated hooks. The configuration examples, filesystem behaviour, rollback under induced failures and platform-specific execution remain dynamically unverified.

P1 or worse: 3