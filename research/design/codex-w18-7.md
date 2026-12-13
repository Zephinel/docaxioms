# W18 · Design D · Round 7

**Verdict — one P1 remains.** The installation and preservation logic holds under the stated scope. The remaining defect is in which project the installed hook checks.

Reviewed `w18-hooks` at `abe5ab10ec448c3006727644466e157de343375f` against `main` at `6bf4eaac955379852d475ad842e20d3d897f4b42`. No tracked working-tree differences. Two untracked Round 7 report files were excluded.

## P1 — npm workspaces can redirect the check to the wrong project

**`src/hooks.mjs:33`**, `bin/docaxioms.mjs:53–61`

The generated hook ends with:

```sh
cd "$real" && npx --no-install docaxioms check
```

Changing directory does not guarantee that npm executes the command there. npm can discover an enclosing workspace and run the command from that workspace's root. The CLI then resolves its default `--root .` against the directory npm selected.

**Ordinary-use scenario**

A monorepo has this layout:

```text
repo/
  package.json                 # workspaces: ["packages/*"]
  node_modules/.bin/docaxioms
  packages/
    app/
      package.json
      backend/
        docaxioms.json
        docs/
```

The backend is a Python project within an npm workspace. docaxioms is installed at the monorepo root.

1. From `repo/`, the agent runs `npx --no-install docaxioms hooks --root packages/app/backend`.
2. Installation succeeds and records `./packages/app/backend`.
3. The owner commits. The hook finds the backend profile and changes into the backend directory.
4. npm discovers `packages/app` as the enclosing workspace and executes `docaxioms check` there.
5. The check fails because `packages/app/docaxioms.json` does not exist. If that workspace has its own profile, the check can instead succeed against the wrong project.

This requires no unusual names, configuration or manipulation of Git internals.

**Evidence.** I traced the locally installed npm 11.21.3 implementation:

- `@npmcli/config/lib/index.js:717–754` discovers the enclosing package and selects it as an implicit workspace.
- `npm/lib/npm.js:274–289` dispatches commands supporting implicit workspaces.
- `npm/lib/commands/exec.js:27–41` explicitly supports implicit workspaces and passes the workspace directory as `runPath`.
- `@npmcli/run-script/lib/make-spawn-args.js:46` uses that path as the spawned process's working directory.

The existing subfolder tests at `test/hooks.test.mjs:266–298` have no enclosing npm workspace.

**Minimal fix.** Carry the already-computed project root through the CLI boundary.

```sh
cd "$real" && npx --no-install docaxioms check --root "$real"
```

The existing CLI supports this. No additional discovery or workspace-specific logic is needed. Adjust the stand-in argument assertion and cover a project nested beneath a workspace package.

## P2 — The acceptance-sheet instruction depends on an unavailable format

**`src/onboarding.md:142`**, `research/design/modes-impl.md:202`

Balanced and delegated onboarding directs the agent to put a refusal and its reasons in line 3 of the acceptance sheet. The installed guide and templates do not define that sheet. Its implementation belongs to W19.

An agent can preserve the correct refusal information, but cannot determine the intended sheet format from the installed package alone.

**Fix.** Until W19 supplies the format, narrow the instruction to recording the refusal and reasons in the delivery report. Introduce the line number with the sheet.

I classify this as P2 because the required information is unambiguous and the planned dependency is explicit.

## P2 — Windows hook execution remains unverified

**`src/hooks.mjs:13–14, 53`**, `test/hooks.test.mjs:99–107, 266–298`

The installer deliberately uses different executable-file handling on Windows. All fixtures that actually execute the generated shell script are POSIX-only. The repository's CI runs on Ubuntu.

The Windows-safe path comparisons in the tests establish installation behavior only. They do not establish Git for Windows shell execution, path conversion or `npx` invocation.

**Fix.** Narrow the implementation record's execution claims to POSIX until Windows execution is observed. No additional production handling is justified by this evidence gap alone.

## P3 — The leading-space regression test does not distinguish the old behavior

**`src/git.mjs:62–65`**, `test/hooks.test.mjs:300–306`

The fixture checks installation and the generated `dir` assignment. That assignment comes from `realpathSync.native()` and `relative()`, independently of the prefix used by `git check-ignore`.

The leading-space part of the fixture does not establish that Git was asked about the correct ignored directory. With neither spelling ignored, trimming the prefix can still produce the same answer.

**Fix.** Make `app/` ignored while keeping ` app/` eligible, or explicitly test the inverse. That makes the existing assertion sensitive to the prefix regression.

## P3 — The manual example omits the installed hook's skip behavior

**`README.md:60–67`**, `src/onboarding.md:138–141`

The handwritten example runs `check` unconditionally. If copied into a shared hooks directory, it can stop commits on an older branch without a profile. The generated hook skips that worktree.

The example is explicitly presented as a manual alternative, and declining installation only requires showing it. I therefore do not count this as an installation defect.

**Fix.** Narrow its introduction to “By hand, for a root project present on every branch.”

## What I checked

| Area | Static review result |
|---|---|
| AD-26 direct consent | The guide requires an affirmative answer. The command itself does not prompt, consistent with the agreed division of responsibility. |
| Balanced and delegated authority | Strict CLI profile loading and `modeAuthorized()` precede installation. Missing authorization and unreadable authority evidence stop it. |
| Destination selection | Physical project path, Git worktree root and common Git directory are resolved before writing. Linked worktrees use the common destination. |
| Existing hooks | Case-insensitive conflict detection, regular-file identity, exact bytes and POSIX executable access are checked. Unrelated hooks remain untouched. |
| Existing settings | An effective `core.hooksPath`, including an empty value, takes the refusal path. No configuration-setting command is issued. |
| Installation and rollback | Exclusive creation prevents replacement. Created files are registered before writing. Verification and configuration comparison occur inside the rollback boundary. Existing files are excluded from cleanup. |
| Configuration comparison | The before-and-after `git config --list --null` comparison covers immediate configuration changes and errors reading the resulting configuration. |
| Repeated installation | Matching hooks are retained. A missing companion can be created without rewriting the existing one. |
| Hook execution | Shell quoting, physical-directory containment, missing-profile skips and propagation of check failures were traced. The npm execution-directory defect above remains. |
| CLI and reporting | Checked installed, already-installed, ownership-refusal and error paths against the guide and tests. |
| Decision consistency | AD-27's superseded destination is identified, AD-28 contains the current decision, and the implementation record and iteration plan point to the replacement. |

The tests exercise substantial parts of this contract, including rollback after both hooks have been created. They do not directly exercise a failure between the two writes, a real Git push, or the nested npm workspace scenario.

## Verification limits

This was a read-only source review. I did not build, execute tests, install hooks, create fixtures or temporary directories, or perform commits or pushes. The P1 is supported by inspection of both the generated hook and the installed npm execution path, without a dynamic reproduction.

I excluded the owner's recorded limits and deliberately constructed Git-internal cases from findings. I found no ordinary-use overwrite, data-loss or Git-configuration mutation defect within the agreed installation scope.

P1 or worse: 1