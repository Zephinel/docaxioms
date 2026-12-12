# W18 · Design D · Round 5

**Verdict: changes requested.** The three specific round-4 P1 examples are addressed. I found four remaining P1 cases, including two introduced by the fixes themselves. I found no confirmed P0.

Reviewed `5f8485e2941c5721297c4104f4f8860dda141b2a` on `w18-hooks`. HEAD is `838e33c`; the only intervening change adds the round-5 review brief.

All findings below are static deductions.

## Findings

### P1-1 — A newly created hooks directory can activate a valid configuration that redirects Git elsewhere

**`src/hooks.mjs:86–87, 113–123, 131`**

The final `git config --list` establishes that Git can parse its configuration. It does not establish that the effective hook destination remains unchanged.

Consider a repository with no `.git/hooks` directory and the following existing files:

```text
.git/config
.git/redirect
.git/optional -> hooks/../redirect
```

The configuration includes `optional`:

```ini
[include]
    path = optional
```

And `redirect` contains:

```ini
[core]
    hooksPath = elsewhere
```

Initially, the symlink cannot resolve because the intermediate `hooks` directory does not exist. Git ignores the missing include. The initial `core.hooksPath` query therefore finds no setting.

The installer creates `.git/hooks` and writes both files. The include now resolves to valid configuration. `git config --list` succeeds, but Git's effective `core.hooksPath` is now `elsewhere`.

The command returns `installed` even though Git will not use the hooks it wrote. It can also activate existing hooks in that other directory.

This requires no concurrent modification, environment override or external script.

**Fix:** Inside the rollback boundary, repeat the effective `core.hooksPath` query after writing and reject any newly effective setting. Reconfirm the destination as well. Add a fixture with an initially missing hooks directory and an include that becomes readable through its creation.

### P1-2 — Shell command substitution can redirect the check to a different project

**`src/hooks.mjs:32–36`**

The new physical-path check introduces a pathname corruption case. POSIX shell command substitution removes all trailing newline characters from its output.

Consider two sibling directories in one work tree:

```text
app
app␊
```

Here `␊` represents a literal newline at the end of the second directory's name. Both contain a profile. The installer is run for the second project.

The generated `dir` preserves that newline, and the initial profile test examines the intended project. However:

```sh
real=$(cd -P "$dir" && pwd -P)
```

removes both the newline emitted by `pwd` and the newline belonging to the directory name. The containment comparison succeeds for the resulting sibling path. The final `cd "$real"` runs the first project's check.

If the sibling is absent, the hook instead fails despite the intended project being present.

A work-tree root ending in a newline has the same problem. The previous direct `cd "$dir"` did not introduce this particular corruption.

**Fix:** Preserve the complete physical path through command substitution using a non-newline sentinel and remove exactly the sentinel and `pwd` terminator. Alternatively, perform the check inside the physically entered directory without reconstructing the execution directory from stripped output. Add a POSIX execution fixture with distinguishable sibling projects.

### P1-3 — The external-project fix still follows an external profile

**`src/hooks.mjs:32–36`; `bin/docaxioms.mjs:31–35`; `src/onboarding.md:138`**

Codex round 4 explicitly requested containment of both the project folder and its profile. The patch checks only the folder.

Consider another work tree containing:

```text
app/                         regular directory
app/docaxioms.json           symlink to /other/project/docaxioms.json
```

The external file exists.

- `-f` follows the profile symlink.
- `cd -P` resolves the ordinary local `app` directory.
- The directory passes the containment comparison.
- `docaxioms check` opens the external profile through `readFileSync`.

The work tree can therefore run a check using another project's configuration instead of skipping the missing local project. An incompatible external profile can stop its commits and pushes.

The separate containment check for `projectChecks` limits what modules can load. I have not established an independent privilege escalation.

**Fix:** Apply the work-tree containment requirement to the resolved profile as well. Preserve the stderr note and exit 0 for an external profile. Add a fixture where the directory is local and only `docaxioms.json` leads outside.

### P1-4 — The new recovery advice can lead an owner to delete their own hook

**`src/hooks.mjs:99–103`; `src/onboarding.md:142`; `research/design/modes-impl.md:194`**

The installer correctly requires exact bytes and executable access before accepting an existing hook. Its new recovery advice uses a much weaker predicate:

```js
readFileSync(file, "utf8").startsWith(HEADER)
```

For example, an owner installs the generated hook and then adds their own lint or deployment check to it. Its first two lines remain unchanged.

The next invocation reports that the file was made for another folder or version and explicitly tells the owner to remove it by hand.

The same message is produced for an otherwise matching hook whose executable permission was removed. Neither case establishes that the hook belongs to another folder or version.

Following that advice can discard project-specific work. The command itself does not delete the file, so I classify this under the brief's P1 rule for instructions a reader can follow into failure.

There is also a migration gap: the actual round-4 wrapper has a different second line, so this detection does not recognise that version.

**Fix:** Distinguish a recognised generated wrapper from a modified or unverified file. Give unconditional replacement advice only for fully recognised generated content. Otherwise tell the owner to inspect and preserve local changes before deciding whether to replace it. Test an appended custom command, an executable-bit change and the previous wrapper.

### P2-1 — The guide still gives an incorrect explanation of `core.hooksPath`

**`src/onboarding.md:138`; `research/design/modes-impl.md:194,197`; `src/hooks.mjs:85`; `test/hooks.test.mjs:133`**

The CLI refusal message is fixed. The guide now says that a work tree setting its own `core.hooksPath` runs none of these hooks.

An explicit setting can point to the very same common hooks folder. Git can consequently run both hooks despite the setting.

The implementation note and comments retain the same incorrect generalisation. This combines the two round-4 issues concerning explicit settings and work-tree sharing.

**Fix:** Say that work trees whose effective hook destination is this folder share the hooks, and those pointing elsewhere do not. Explain separately that the installer leaves every explicit setting untouched.

### P2-2 — The Windows execution gap remains

**`test/hooks.test.mjs:99–107, 243–275, 277–283`**

The separator-independent patterns and POSIX-only trailing-space fixture address the portability defects in the assertions.

However, all three paths that actually execute a hook still exclude Windows:

- The commit with a failing stand-in.
- The missing-profile and escaping-directory wrapper.
- The quoting fixture.

The new quoting fixture also includes a double quote, which is unsuitable for an ordinary Windows directory name.

Consequently, the new `cd -P`, `pwd -P`, physical-path comparison and final `cd` are still untested under Git for Windows' shell.

**Fix:** Add a Git-driven Windows execution fixture using a supported name such as `it's app`, with a Windows-compatible stand-in. Assert the check's working directory, arguments, failure propagation and missing-profile skip.

### P2-3 — The execution-permission regression fixture depends on the process umask

**`test/hooks.test.mjs:152–153`**

The new fixture requests mode `0641` when creating the file. Creation permissions are filtered by the process umask.

With a restrictive umask such as `0077`, the resulting mode is `0600`. Even the incorrect implementation using `stat.mode & 0o111` would then reject the file and pass the test.

The fixture therefore does not reliably establish the distinction that round 4 requested.

**Fix:** Set `0641` explicitly with `chmodSync` after creation. Assert the resulting permission bits before invoking the installer.

### P2-4 — The iteration plan still describes an incomplete refusal predicate

**`research/迭代方案.md:125`; `research/design/modes-impl.md:18`**

The iteration-plan landing for AD-28 retains the historical reference to three cases and describes an existing same-name hook as sufficient for changing nothing.

That description omits the matching-hook exception and a destination that exists as a non-directory. In particular, one matching hook and one absent hook result in installation of the missing hook.

The revised criterion 9 correctly excludes unrelated hooks, but still does not describe the destination and unresolved-link cases.

**Fix:** Make the landing and acceptance criterion refer to AD-28's current conflict predicate, or reproduce the complete predicate once and link to it. Identify the former three cases as historical.

### P3-1 — The executable-verification error attributes every verification failure to permissions

**`src/hooks.mjs:51–56, 120`**

`ours()` can return false because of file type, size, unreadable content, differing bytes or executable access. The revised exception always says the file is not executable for this user.

**Fix:** Use a general verification-failure message or retain the specific cause from the verification operation.

### P3-2 — The README still leaves the generated wrapper's skip behaviour implicit

**`README.md:60–67`; `src/onboarding.md:138`**

“By hand, at the root” now distinguishes the manual example correctly. The README still does not say that the installed wrapper skips a work tree lacking the profile. The guide describes a missing folder but does not explicitly cover an existing folder with a missing profile.

**Fix:** Name the missing `docaxioms.json` condition in step 8 and briefly distinguish the installed wrapper's skip behaviour in the README.

## Round-4 disposition

### Codex

| Round-4 finding | Round-5 assessment |
|---|---|
| P1-1 Configuration includes the new hook | Original example fixed. Valid configuration becoming effective remains open, P1-1 above. |
| P1-2 External project through a work-tree link | External directory example fixed. External profile remains open, P1-3. |
| P2-1 Incorrect setting explanation | CLI fixed. Guide and implementation note remain incorrect, P2-1. |
| P2-2 `ENOTDIR` and `ELOOP` | Fixed in implementation. Only `ENOTDIR` has a new explicit fixture. |
| P2-3 Refusal cases and matching hooks | Guide and AD-28 substantially fixed. README delegates to step 8. |
| P2-4 Universal work-tree wording | Partially fixed, P2-1. |
| P2-5 Superseded acceptance criteria | Most references corrected or marked historical. Remaining mismatch in P2-4. |
| P2-6 Rollback after actual creation | Fixed for a subsequent configuration failure. Executable-verification failure remains untested. |
| P2-7 Windows portability | Assertion portability fixed. Execution coverage remains open, P2-2. |
| P2-8 Executable access for this user | Correct implementation. New fixture has the umask limitation in P2-3. |
| P3-1 Manual example and skip behaviour | Manual example fixed. Skip wording incomplete, P3-2. |
| P3-2 Second project result | Fixed at `modes-impl.md:197`. |

### Pi

| Round-4 finding | Round-5 assessment |
|---|---|
| P1 Symlinked installation root | Fixed by resolving Git's relative answer against the physical root. |
| P2 Stale hook identification | Partially fixed. Recovery advice is unsafe for modified hooks, P1-4. |
| P2 Rollback after creation | Fixed for the configuration-failure path. |
| P2 Executed quoting | Fixed for ordinary POSIX quotes, dollar signs and spaces. New pathname issue in P1-2. |
| P3-1 Missing refusal cases | Substantially fixed in step 8. |
| P3-2 Work-tree wording | Partially fixed, P2-1. |
| P3-3 `noexec` guarantee | Answered by the revised limitation and the owner's executable-access predicate. |
| P3-4 Old W18 paragraph | Fixed by marking the old behaviour superseded. |
| P3-5 `mode-agreed` references | Fixed in §0 and §4. |
| P3-6 `init` advice | Fixed at `bin/docaxioms.mjs:299–300`. |
| P3-7 AD-28 omissions | Fixed in the revised decision summary. |
| P3-8 Guide test name | Fixed. It now explicitly describes a wording test. |
| P3-9 Unreadable same-size hook | Fixed. Failed reads produce refusal. |
| P3-10 Unexpected positional | Fixed. Explicit usage error. |
| P3-11 JSDoc exceptions | Fixed. |

## Test-by-test assessment

I compared the current assertions with `943011d`'s implementation and CLI. These are expected outcomes on an ordinary non-root POSIX system, without executing the suite.

| `test/hooks.test.mjs` | What the test establishes | Against `943011d` |
|---|---|---|
| 84 | Destination, bytes, modes, captured state, real commit invocation, repeat installation | Fail |
| 117 | CLI paths, clone and failure advice | Fail |
| 127 | Refusal result, reasons and captured state across the fixture matrix | Fail |
| 176 | Successful installation alongside unrelated hooks | Fail |
| 185 | Owner-only executable matching hooks accepted | Fail |
| 192 | Rollback after newly written hook invalidates configuration | Fail |
| 203 | Symlinked project selects its repository's hooks folder | Fail |
| 215 | Creation of missing directory and initial creation failure | Fail |
| 230 | Common destination from a linked work tree | Fail |
| 243 | Direct wrapper execution, missing profile and external directory skip | Fail |
| 267 | Direct wrapper execution with multiple quoting characters | Fail |
| 277 | Generated path preserves boundary spaces | Fail |
| 285 | Missing and present owner records in both delegated modes | Pass |
| 299 | Unexpected positional produces usage | Fail |
| 307 | Outside-repository rejection | Pass |
| 317 | Required guide and README wording | Fail |

**Expected distinction: 14 of 16.** The implementation note's historical 10-of-12 statement remains consistent with the earlier suite.

Several tests distinguish the designs through the destination or return shape alone. The count does not establish all safety properties independently.

Additional coverage limits:

- No explicit symlink-cycle fixture exercises `ELOOP`.
- No fixture forces verification of a newly written file to fail.
- No rollback fixture combines a newly created hooks directory with a later failure.
- No fixture covers one matching hook alongside one missing hook.
- No actual push executes `pre-push`.
- The linked-work-tree fixture checks installation destination. The skip fixture simulates the other tree by modifying the original fixture.
- The guide refusal regex accepts arbitrary text between `when` and the end of the sentence. It does not hold the individual refusal conditions.
- The snapshots deliberately exclude Git objects and logs.

## Other checks

**Exclusive creation and rollback — `src/hooks.mjs:107–130`.** The installer opens missing files with `wx`, registers each immediately after open, and keeps writing, closing, chmod, verification and configuration parsing inside the rollback boundary. Existing matching hooks are excluded from `made`. Cleanup failures are reported. I found no ordinary overwrite or deletion of a pre-existing hook by the installer itself.

**Mode gate and exits — `src/hooks.mjs:66–76`; `src/authority.mjs:178–194`; `src/check.mjs:1030`; `bin/docaxioms.mjs:242–258`.** The command shares floor 1's `modeAuthorized()` predicate. Findings and indeterminate notes prevent installation. Direct-mode consent remains an onboarding responsibility under AD-26. Ordinary refusal and success exit 0, while invalid input and installation failures exit 1.

**Shell quoting — `src/hooks.mjs:18,25–38`.** The single-quote escape and `./` prefix handle ordinary apostrophes, spaces, dollar signs and leading hyphens. The missing-profile branch emits a stderr note and exits 0. The final command propagates check failure. The physical-path exceptions are described above.

**Decision history — `docs/decisions.md:26,31–33`; `src/decisions.mjs:205–229`.** AD-27 retains its original decision text and moves from `active` to a valid `partly superseded (where the hooks go by AD-28)`. AD-21 permits that transition. AD-28 is a new active owner row relative to `943011d` and local `main`, with the existing `#hooks` landing. The revised AD-28 summary matches the intended installation and conflict rules. The remaining discrepancy lies in the landing text.

## Evidence limits

I read the locked axioms, README, both round-4 reports, both review briefs, the requested commit and parent diff, implementation, tests, CLI paths, onboarding instructions, relevant decision and design records, Git helper, authority predicate, status-transition logic and previous design.

I did not edit repository files, build, run tests, create temporary directories, execute the installer or invoke generated hooks. The findings are reasoned from source. Windows execution, filesystem permission behaviour, the configuration witnesses and rollback under induced failures remain dynamically unverified.

P1 or worse: 4