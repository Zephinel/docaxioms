# Design discussion: W18, how `docaxioms hooks` installs git hooks (docaxioms, branch w18-hooks)

You are a design partner, read-only. Your tools cannot write: do not build, run tests, run git or create temporary folders; read files and reason. Say what you read and what you could not check. Your final reply must be the whole answer.

Repo: /Users/rexxin/Development/docaxioms. Read these files (absolute paths under the repo):
- src/hooks.mjs (the current implementation, about 160 lines) and src/onboarding.md step 8 (the paragraph starting "Git hooks can run it too").
- research/design/modes-impl.md, the paragraph starting "**W18 钩子。**" and its implementation note (the spec and the current rule set).
- research/design/mode-agreed.md §0 first bullet and §4 first bullet (the original owner-approved design); docs/decisions.md rows AD-20, AD-26, AD-27.
- The three review rounds' reports: research/design/codex-w18-1.md, codex-w18-2.md, codex-w18-3.md, pi-w18-1.md, pi-w18-2.md, pi-w18-3.md (skim; section titles are enough to see the pattern).

## The goal (owner's)
docaxioms is a documentation checker. `docaxioms hooks` gives a project local git hooks (`pre-commit`, `pre-push`) that run `npx --no-install docaxioms check`. The agent runs it once the owner agreed (direct mode) or once the mode is recorded (balanced, delegated). The owner's rule: never overwrite, and never turn a hook the project has on or off. A hook is a local reminder, not a gate (CI is the gate). Owner's design principle: pick the design that works best; avoid a direction that only grows by patches.

## The problem
The current design follows mode-agreed §4: write tracked `.githooks/pre-commit` and `pre-push` at the work-tree top and set `core.hooksPath=.githooks` in the repository config. Setting `core.hooksPath` is repository-wide: it turns off every hook in `.git/hooks` and turns on whatever any work tree (or git dir, for receive-side hooks) holds under `.githooks`, for every work tree, under each work tree's own effective config. So the tool must prove, before writing the setting, that every hook the setting reaches is its own. Three review rounds each found new places the setting reaches that the inspection missed:
- round 1: other linked work trees; empty or whitespace values; symlinked hook files; lexical path comparison;
- round 2: receive-side hooks git resolves from `$GIT_DIR/.githooks`; hook names differing only in case on case-insensitive disks; per-work-tree settings through `includeIf "onbranch:"`; a local value masked by an include;
- round 3 (codex; Pi found no P1): a bare repository with linked work trees and a branch-specific include; a main checkout whose `.git` file points to a git dir stored elsewhere (git lists the storage path, not the checkout); work-tree paths that are not valid UTF-8 (decoded lossily, so the tree is dropped as missing).
After round 2 the owner chose "close the rule set by git's documented lookup"; round 3 found more. The owner paused and asked the three of us to discuss.

## Options on the table (add others)
A. **Single work tree only.** Install only when `git worktree list` has exactly one entry, not bare, and it is the current top; otherwise change nothing and say why. Keeps `.githooks` + `core.hooksPath`; removes every multi-work-tree context. Cost: a repository with linked work trees must remove them first; work trees added later inherit the setting (and could hold a branch's own `.githooks`), which is then outside what was inspected.
B. **Keep closing contexts.** Add bare, separate git dir, strict path decoding, and refuse whenever a context cannot be established. Risk: round 4 finds the next one.
C. **Per-work-tree config.** `git config --worktree core.hooksPath .githooks` so the setting reaches only this work tree. Needs `extensions.worktreeConfig`, which changes how the repository's config is read (git's docs warn that `core.bare` and `core.worktree` must then be moved), and older git versions refuse the repository. Possibly: only when the extension is already on.
D. **Do not set `core.hooksPath` at all.** Write the two hook files straight into git's own hooks folder (`git rev-parse --git-path hooks` / common dir `hooks/`), only when `core.hooksPath` is unset in every place it could apply and `pre-commit` and `pre-push` are absent there (created with `wx`; never overwritten). Nothing is switched on or off: the only change is two new files in a folder git already uses, and no other hook's state changes. Departs from the spec (mode-agreed §4 says tracked `.githooks` + `core.hooksPath`), so it needs the owner's decision. Questions: is "tracked by git" worth what it costs; what replaces it (the command is the source of the content; each clone reruns the command in both designs, since `core.hooksPath` is not tracked either); does D still need to know the effective `core.hooksPath` per work tree (a work tree whose setting points elsewhere simply does not run our hook: is that a problem or only a "not installed there" note?); case-insensitive names (`Pre-Commit` already there: `wx` on a case-insensitive disk fails, which is safe).

## What to answer
1. For each option: the strongest failure input you can build against the owner's rule (overwrite, or turn a project hook on or off) or against "reports installed when it is not", within repository state on disk. Out of scope: config from the environment or `-c`, other processes racing the command.
2. Which option you recommend and why, judged by the goal and the owner's principle (works best; no direction that grows by patches). Say what the owner must decide (for example a change to mode-agreed §4 and AD-27) and what the guide and tests would then say.
3. Anything the current code gets wrong that every option keeps (for example `noexec` disks: the file is made but cannot run).

End with one line: "RECOMMEND: <letter>" and one line "AGREE-WITH-D: yes|no|with changes".
