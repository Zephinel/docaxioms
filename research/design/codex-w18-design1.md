# W18 design review

**I recommend D, with changes.** Stop setting `core.hooksPath`. Install into Git’s existing default hooks directory, preserve the owner’s authorization rules, and define precisely what the command guarantees.

The decisive advantage is that D removes the operation responsible for nearly every serious finding across three review rounds. There is one important qualification. Creating a file can itself activate an existing hook through a dangling symlink. D needs to address that before claiming it never activates project hooks.

## 1. Failure inputs for each option

| Option | Strongest counterexample | Assessment |
|---|---|---|
| A. Single work tree | Another branch already contains executable project hooks | Reduces exposure but retains the underlying problem |
| B. Keep closing contexts | An existing checkout that Git’s worktree inventory does not identify | Cannot establish completeness from that inventory |
| C. Per-work-tree config | Another work tree already points into the directory being populated | Narrows the configuration change but does not isolate filesystem effects |
| D. Default hooks directory | An existing dangling hook symlink points to a file about to be created | Substantially smaller problem, with an important remaining boundary |

These are reasoned counterexamples, not reproductions. I distinguish immediate installation effects from effects requiring a subsequent checkout.

### A. Single work tree only

Consider an ordinary repository with one work tree, no configured hook path, and two branches.

```text
main
  no .githooks/

release
  .githooks/post-checkout    executable project hook
```

Install on `main`. Every proposed single-work-tree condition passes. The command writes its two files and sets the repository configuration.

The next checkout of `release` activates the project’s previously dormant `post-checkout`. Before installation, Git would not have run it. The branch and hook already existed when the command ran.

This requires a subsequent checkout, so it is outside a strictly instantaneous preservation guarantee. It is nevertheless an ordinary consequence of installation, without adding a work tree, changing configuration manually, or introducing a race.

There is also an immediate ownership problem in the current implementation. An existing executable `.githooks/pre-commit` that happens to equal `hookScript()` passes `ours()` at [src/hooks.mjs:39–44](src/hooks.mjs#L39-L44). Setting the configuration activates it. Exact content establishes equivalence, but cannot establish who created the file. The current implementation note explicitly accepts that equivalence. If the owner means actual provenance, this is already insufficient.

**Verdict:** A is a reasonable containment measure if the tracked design is mandatory. I would not adopt it as the final design. It excludes legitimate repositories while retaining branch-dependent activation and tracked-file portability problems.

### B. Keep closing contexts

The third-round separate-Git-directory finding illustrates the fundamental difficulty. Git’s administrative inventory and the set of filesystem locations from which a repository can be used are different things.

Consider extending that case.

```text
/storage/repo.git/              shared Git directory
/projects/first/.git            gitdir: /storage/repo.git
/projects/second/.git           gitdir: /storage/repo.git
/projects/second/.githooks/commit-msg
                                 executable project hook
```

The second checkout can have a copied Git pointer without being separately registered as a linked work tree. In a layout where Git derives the work-tree top from each pointer, inspecting the administrative inventory cannot discover every such checkout. Changing the shared configuration affects both.

I have not executed this particular layout. I would treat it as a proposed fixture requiring confirmation. Its significance is that adding support for the third-round separate-directory case does not establish that all checkout locations can be recovered.

A less exotic problem is conditional configuration already present on disk. A branch-specific include can select a different hooks directory when another branch is checked out. Git explicitly supports branch-dependent configuration through [`includeIf onbranch`](https://git-scm.com/docs/git-config). Inspecting every currently checked-out branch does not establish what happens on the next branch.

The implementation at [src/hooks.mjs:72–119](src/hooks.mjs#L72-L119) consequently has to model:

- Every relevant repository and work-tree context.
- Configuration precedence and conditional includes in each context.
- Hook lookup locations and filenames.
- Filesystem identity, encoding, case and executable semantics.
- Which existing files the command is entitled to activate.

Each new Git lookup feature potentially expands that model.

**Verdict:** Reject. Closing the documented rules is useful for testing a lookup implementation. It does not give this installer a stable boundary from which it can prove preservation.

### C. Per-work-tree configuration

Enabling `extensions.worktreeConfig` automatically is disproportionate to installing two reminders. Git documents that enabling it changes the treatment of `core.bare` and `core.worktree`, and that existing values may need migration. See [Git’s worktree configuration documentation](https://git-scm.com/docs/git-worktree).

Restricting C to repositories where the extension is already enabled avoids that migration. It still leaves an immediate counterexample.

```text
worktree A
  core.hooksPath unset
  .githooks/ absent

worktree B
  core.hooksPath = /projects/A/.githooks
```

Installing in A creates hooks that Git will now also find in B. To make this a direct violation of the owner’s preservation rule, give B its own hooks directory containing:

```text
post-commit -> /projects/A/.githooks/pre-commit
```

Before installation the link is dangling. Afterwards B’s existing `post-commit` becomes executable. Only A’s configuration changed.

A simpler reporting failure also remains. With an existing work-tree-specific setting pointing elsewhere, writing the lower-precedence shared setting cannot establish installation there. Conversely, overwriting the work-tree-specific setting to make installation effective would violate the owner’s rule.

**Verdict:** C is useful when a product explicitly needs different hook policies for individual work trees. W18 has no such requirement. I would neither enable the extension nor maintain a separate installation strategy for repositories that already use it.

### D. Write into Git’s default hooks directory

The strongest immediate counterexample is surprisingly small.

```text
.git/hooks/
  post-commit -> pre-commit
```

`core.hooksPath` is unset. Both requested filenames are absent.

The installer successfully creates `pre-commit` with `wx` and makes it executable. The existing `post-commit` symlink now resolves to an executable file. Git can run it after commits.

No file was overwritten. No configuration changed. A project hook was switched on.

There is a second important input.

```text
.git/hooks -> /some/other/project/hooks
```

Exclusive creation protects the terminal filename. It does not prevent following a symlink in the parent directory. Writing through this link could install hooks in another project.

Both cases warrant explicit handling.

There is a more general limit. Another work tree could have a custom hooks directory containing a dangling symlink into the common default directory. Inspecting only the destination directory cannot discover that reverse reference. The same is true of arbitrary external hook wrappers that conditionally invoke a file when it appears.

**Verdict:** D has the smallest configuration and ownership surface. It still requires a precise definition of the preservation guarantee. The proposed `wx` rule alone is insufficient.

## 2. Recommended design

### D, with a deliberately narrow installation contract

I would make `docaxioms hooks` a conservative installer for a repository’s existing default hooks directory.

Its central invariant should be:

> The command never changes Git configuration, never replaces an existing filesystem entry, and never installs into a hooks directory containing project hooks or an ambiguous directory link.

That gives the implementation a concrete boundary it can enforce.

| Condition | Result |
|---|---|
| Invalid profile, invalid autonomy, missing required owner record, or outside a work tree | Refuse with an error |
| Effective `core.hooksPath` is set in the invoking work tree, including an empty value | Skip, explain the setting |
| Default hooks directory is a symlink or otherwise unsuitable | Skip, explain the destination |
| Existing project hook, including a dangling hook symlink | Skip the entire installation |
| Both generated hooks already match and are executable | Report already installed |
| One matching generated hook exists and the other is absent | Create only the missing hook |
| Neither exists and the destination is suitable | Create both exclusively |
| Creation or verification fails | Remove only entries created by this run and report any cleanup failure |

I would retain the existing conservative treatment of other project hooks in the destination, even though ordinary unrelated hooks can technically coexist with D. This preserves AD-27’s broader promise to change nothing where the project already has hooks, and closes the local dangling-symlink example without trying to resolve chains of links.

For an even simpler implementation, recognize only the expected generated files and ordinary inert entries such as Git’s regular `.sample` files. Refuse ambiguous symlinks and unexpected entries. That trades some unnecessary refusals for a smaller, more stable implementation. The owner should choose whether that tradeoff is acceptable.

### Does D need every work tree’s effective configuration?

**No, for an installation claim limited to the invoking work tree.**

The distinction is important.

| Situation | What D should do |
|---|---|
| Current work tree uses the default hooks directory | Install there if otherwise safe |
| Current work tree uses a custom directory | Skip |
| Another work tree uses a custom directory | Leave its configuration alone and make no installation claim for it |
| Another work tree uses the default directory | It shares the newly installed hooks |
| A future work tree uses the default directory | It inherits the local reminders |
| A new clone is created | Run the installer again with the applicable authorization |

The default directory should be obtained through Git’s resolved path, with checks that it corresponds to the intended common hooks directory. Do not blindly interpret a configured hooks path as permission to write there. Do not lose path bytes while interpreting Git output.

This removes the need to enumerate work trees **for configuration preservation and ordinary installation reporting**.

It does not establish that no custom hook anywhere references a newly created file. That is a separate question about the owner's guarantee.

### The decision the owner must make explicit

There are two possible readings of “never turn a project hook on or off.”

1. **Preserve Git’s hook selection and existing hooks in the destination.** Never redirect lookup, replace existing hooks, or activate dormant hooks in the directory being populated.
2. **Preserve the behaviour of every existing project hook under every possible filesystem reference.** This includes custom directories whose symlinks or scripts depend on files the installer creates.

I recommend the first, with the local symlink protections above. It is meaningful, enforceable and directly related to the purpose of the command.

The second cannot generally be guaranteed by an automatic installer that creates executable files. Even a project hook containing a conditional check for the existence of `pre-commit` can change its behaviour when that file appears.

If the owner insists on the second interpretation, my recommendation changes to an examples-only mechanism with no automatic installation. None of A–D can honestly promise that unrestricted guarantee.

This distinction should be approved explicitly. It should not disappear into an implementation note as an unacknowledged exception.

### Is tracking worth retaining?

I do not think so for W18.

| Property | Tracked `.githooks` | Default local hooks |
|---|---|---|
| New clone requires local setup | Yes | Yes |
| Hook content reviewable in project history | Yes | No |
| Hook changes distributed by checkout | Yes | No |
| Branch changes can replace the executable | Yes | Normally no |
| Checkout line-ending conversion affects scripts | Yes | No |
| Requires changing Git configuration | Yes | No |
| Supports automatic delivery of updated hook content | Through tracked changes | Requires explicit local action |

Tracking has real benefits. A team can review, distribute and update its hook scripts alongside its code. Those benefits matter if the project's hook scripts are themselves maintained project artifacts.

Here the scripts are generated wrappers around one command. Their authoritative content already exists in [`hookScript()`](src/hooks.mjs#L26-L28) and `checkCommand()`. The actual documentation policy belongs to the project and its CI configuration.

D gives up automatic distribution of wrapper changes. That cost should be documented. In particular, an old generated script that differs from the current one must not be replaced automatically under the existing ownership rule.

The cost is proportionate for an optional local reminder.

## 3. What needs an owner decision

I would record a new decision superseding the installation mechanism in AD-27 and mode-agreed §4. Preserve the original decisions as historical records.

The decision should settle four things.

1. **Destination.** Use the common local default hooks directory. Write no tracked files and change no Git configuration.
2. **Existing hooks.** Retain the conservative refusal when the destination contains project hooks, including dangling hook links. Skip an invoking work tree with a configured hook path.
3. **Scope.** Installation establishes the current work tree’s lookup and the files in the shared default directory. It makes no universal claim about custom hook directories, indirect references, other branches or other work trees’ ability to run the check.
4. **Maintenance.** Each clone installs locally. A different existing script requires explicit owner handling.

AD-20 and AD-26 can remain unchanged. AD-27’s decision to use a command instead of agent-written files also remains sound.

`init` should continue to install nothing.

## 4. What the guide and tests should say

### Onboarding step 8

I would replace the installation paragraph and related operational instructions with wording along these lines:

> `npx --no-install docaxioms hooks` installs local `pre-commit` and `pre-push` hooks in Git’s default hooks folder. It changes no Git settings and creates no files to commit. Work trees using that folder share the hooks. Each hook runs the check from the selected project folder relative to the work-tree top.
>
> If this work tree has a custom hooks setting, or the destination contains project hooks, the command changes nothing and explains why. Run the command again in each new clone.
>
> Under balanced or delegated, run it once the owner’s decision records the mode. Under direct, ask once with yes as the default and run it only after agreement. After a no, show the README example.
>
> Hooks are local reminders. A failed check can stop a commit or push, `--no-verify` can skip the hooks, and the check reads working-tree files. CI remains the gate.

Retain the existing guidance about global or cached `npx` resolution and acceptance-sheet reporting.

The README and CLI should distinguish **skipped because of a setting**, **skipped because of existing hooks**, and **failed to install**. The current generic message at [bin/docaxioms.mjs:249](bin/docaxioms.mjs#L249) conflates them.

Remove staging, executable-index-mode and tracked `.githooks` instructions. The installation mechanism does not require changing the pinned `core/` documents.

### Tests

The main acceptance property should become **the filesystem and configuration difference caused by installation**.

| Test group | Required evidence |
|---|---|
| Successful installation | Exactly the two expected files created, correct bytes and usable executable permissions, all configuration unchanged |
| Actual execution | A real commit and local push invoke the expected check in the expected project directory |
| Idempotence | Second run changes no files, modes or configuration |
| Existing hooks | Same-name files, unrelated project hooks, non-executable files, different content and directories all remain untouched |
| Symlinks | Terminal symlinks, dangling links to the proposed filenames, and a symlinked hooks directory cause no writes |
| Configuration | Empty, whitespace, relative, absolute, inherited, conditional and work-tree-specific effective settings cause no redirection or overwrite |
| Multiple work trees | Default-directory users share the hooks, custom-directory users retain their existing lookup, no universal success claim |
| Repository layouts | Ordinary checkout, linked work tree, separate Git directory and linked checkout from a bare repository resolve the intended common directory |
| Path handling | Spaces, non-ASCII names and undecodable path bytes are handled faithfully or refused before writing |
| Failure | Second-file creation failure, write failure, permission failure and verification failure roll back only this run’s additions |
| Authorization | Direct onboarding consent wording, balanced/delegated authorization and invalid autonomy remain covered |
| Clone and branch behaviour | Nothing is staged or tracked, checkout does not replace the generated scripts, a new clone needs installation |

Keep the earlier review fixtures where they demonstrate a meaningful property of D. The bare and separate-directory cases, for example, should now establish correct destination resolution and unchanged configuration. They no longer need to prove that the installer discovered every dormant `.githooks` directory.

That change in what the tests need to establish is one of D’s strongest advantages.

## 5. Problems that survive a change of destination

### P1 — Successful creation does not establish executability

[src/hooks.mjs:134–139](src/hooks.mjs#L134-L139) writes the script and calls `chmodSync`, then proceeds without checking the newly created files using the executable predicate already used by `ours()`.

On a filesystem where the executable permission cannot take effect, the first run can report installation and a later run can classify the same files as unsuitable.

Verify the completed files before announcing success. Check their type, exact bytes and effective executability where supported. A `noexec` mount is an important platform-specific fixture.

Git documents that non-executable hooks are ignored in [githooks](https://git-scm.com/docs/githooks).

Even an executable-access check cannot prove the interpreter, `npx`, package resolution or check will succeed. The CLI should describe what it actually established.

### P1 — A shared hook can run in a work tree without the selected project

`checkCommand()` correctly generates a relative `cd` for a subfolder project. But consider:

```text
worktree A: packages/docs/docaxioms.json exists
worktree B: packages/docs/ does not exist
```

Under D, both work trees use the same default hooks directory. In B, the generated `cd ./packages/docs && ...` fails. An unrelated commit or push can be stopped.

The same issue arises when the folder exists but contains a different project or lacks the required installation.

This is especially relevant to D because the wrapper will be physically present for every default-directory user.

The owner must choose whether a missing project should skip with a warning or retain the current failure behaviour. I would preserve the existing failure behaviour until that choice is made, disclose it before installation, and test it. Silently skipping on a missing profile could conceal a broken documentation setup.

### P1 — Lossy Git path decoding remains dangerous

[`src/git.mjs`](src/git.mjs) requests UTF-8 strings from `spawnSync`. Git paths containing invalid UTF-8 can therefore be decoded into different filesystem names.

D removes the need to decode every work-tree record. It still needs to resolve the actual destination and project location without silently changing their identities.

Use lossless path handling where supported, or reject undecodable path output before making filesystem changes.

### P2 — Content equality is not provenance

The current `ours()` predicate establishes that a file is regular, executable and byte-identical.

That is an adequate definition for leaving a working file alone. It does not justify describing the file as proven to have been created by this command.

D makes this distinction easier to manage. An identical existing hook in an already active directory can remain untouched without changing its activation state.

### P2 — Installation, execution and enforcement are different claims

The generated hook propagates failure. It can stop a commit or push, even though it is bypassable and CI is the authoritative gate.

The guide should retain that distinction.

A successful installer can establish file placement, content, configuration lookup and some permission properties. It cannot guarantee future execution in every work tree or successful dependency resolution. Keep the status message correspondingly narrow.

### P2 — Direct consent remains an agent responsibility

The code at [src/hooks.mjs:53–63](src/hooks.mjs#L53-L63) verifies recorded balanced and delegated authority. It has no independent evidence of direct-mode consent.

That matches the implementation note. Tests of guide wording establish instructions for the agent. They do not establish that the CLI itself enforces owner consent.

I would retain that division of responsibility and state it accurately.

## 6. Evidence and limits

I read:

- `core/AXIOMS.lock.md` and `README.md`.
- All of `src/hooks.mjs` and the relevant step 8 text in `src/onboarding.md`.
- W18 and its implementation note in `research/design/modes-impl.md`.
- The specified bullets of `research/design/mode-agreed.md` §§0 and 4.
- AD-20, AD-26 and AD-27 in `docs/decisions.md`.
- The headings and relevant findings of all six Codex and Pi review reports.
- Supporting portions of `src/git.mjs`, `src/manage.mjs`, `bin/docaxioms.mjs` and `core/GUIDE.md`.
- Git’s published documentation for hook lookup, conditional configuration and work-tree configuration.

I did not run Git, build, execute tests, create fixtures, modify files or independently establish the branch or revision. I did not verify the proposed counterexamples dynamically, filesystem-specific behaviour, or the existing test suite’s assertions. The review reports provide historical evidence, not fresh execution evidence.

The recurring finding across the three rounds is that changing lookup requires reasoning about locations beyond the files being installed. D removes that dependency for ordinary hook installation. Its remaining filesystem and reporting limitations are real, but they can be stated as a much smaller contract.

RECOMMEND: D
AGREE-WITH-D: with changes