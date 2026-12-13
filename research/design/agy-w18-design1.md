## What I read and what I could not check

**Read:**
- [src/hooks.mjs](file:///Users/rexxin/Development/docaxioms/src/hooks.mjs), [src/git.mjs](file:///Users/rexxin/Development/docaxioms/src/git.mjs), [src/manage.mjs](file:///Users/rexxin/Development/docaxioms/src/manage.mjs), [bin/docaxioms.mjs](file:///Users/rexxin/Development/docaxioms/bin/docaxioms.mjs#L220-L280), [test/hooks.test.mjs](file:///Users/rexxin/Development/docaxioms/test/hooks.test.mjs)
- [src/onboarding.md](file:///Users/rexxin/Development/docaxioms/src/onboarding.md#L127-L145), [README.md](file:///Users/rexxin/Development/docaxioms/README.md), [core/AXIOMS.lock.md](file:///Users/rexxin/Development/docaxioms/core/AXIOMS.lock.md), [core/GUIDE.md](file:///Users/rexxin/Development/docaxioms/core/GUIDE.md)
- [docs/decisions.md](file:///Users/rexxin/Development/docaxioms/docs/decisions.md) (AD-20, AD-26, AD-27), [research/design/mode-agreed.md](file:///Users/rexxin/Development/docaxioms/research/design/mode-agreed.md) (§0, §4), [research/design/modes-impl.md](file:///Users/rexxin/Development/docaxioms/research/design/modes-impl.md) (W18)
- Review reports: [codex-w18-1.md](file:///Users/rexxin/Development/docaxioms/research/design/codex-w18-1.md), [codex-w18-2.md](file:///Users/rexxin/Development/docaxioms/research/design/codex-w18-2.md), [codex-w18-3.md](file:///Users/rexxin/Development/docaxioms/research/design/codex-w18-3.md), [pi-w18-1.md](file:///Users/rexxin/Development/docaxioms/research/design/pi-w18-1.md), [pi-w18-2.md](file:///Users/rexxin/Development/docaxioms/research/design/pi-w18-2.md), [pi-w18-3.md](file:///Users/rexxin/Development/docaxioms/research/design/pi-w18-3.md)

**Could not check:** Read-only session with no shell/git execution. I did not run `npm run check`, tests, `git` commands, or verify Git's runtime behavior on `noexec` mounts, symlinks, Windows, non-UTF-8 paths, or conditional includes; all Git semantics below are reasoned from the code, the review reports, and documented Git behavior.

---

## 1. Strongest failure inputs per option (on-disk state only)

### Option A — Single work tree only (keep `.githooks` + `core.hooksPath`)
Restricting to a single work tree removes sibling-worktree inspection, **not** the repository-wide switch.

- **Turns a project hook ON (pure repo state, no global config):** Single work tree on `main` (no `.githooks/`). Another local branch `release` already committed in the repository contains an executable `.githooks/commit-msg` that was dormant because `core.hooksPath` was unset. `docaxioms hooks` sees one work tree, no hooks, and writes `core.hooksPath=.githooks` to `.git/config`. Switching to `release` (or adding a work tree on `release` later) immediately **turns on** `.githooks/commit-msg`.
- **Turns a project hook OFF (on-disk global config, same class as rounds 2–3):** Single work tree on `main`; global git config has `[includeIf "onbranch:release"]` setting `core.hooksPath = tools/hooks` (with active `tools/hooks/pre-push`). On `main`, effective `core.hooksPath` is unset, so Option A writes `core.hooksPath=.githooks` into `.git/config`. Local config outranks global config, so checking out `release` **turns off** `tools/hooks/pre-push`.
- **Silent drift on future Git hook names:** Because `core.hooksPath` redirects *every* hook, any hook name Git adds beyond the hardcoded `HOOK_NAMES` set in [src/hooks.mjs](file:///Users/rexxin/Development/docaxioms/src/hooks.mjs#L16-L22) is silently turned off in `.git/hooks/` or turned on in `.githooks/`.

### Option B — Keep closing contexts (patch round 3's bare, separate git dir, strict UTF-8)
Even after patching all three round-3 findings, the universal quantifier ("prove `core.hooksPath=.githooks` affects no other hook anywhere") still does not close:

- **Turns a project hook ON / OFF (same two inputs as A):** Dormant `.githooks/commit-msg` on an unchecked-out branch `release`, and global `[includeIf "onbranch:release"]` setting `core.hooksPath = tools/hooks`. Inspecting every currently checked-out work tree still misses branches not currently checked out.
- **Turns a project hook ON via locked/unmounted work tree:** A linked work tree created with `git worktree lock` on a temporarily unmounted volume is dropped by `filter((tree) => statOf(tree))` ([src/hooks.mjs](file:///Users/rexxin/Development/docaxioms/src/hooks.mjs#L88)); remounting it activates its `.githooks/*` or disables its default hooks.
- **Hardcoded `HOOK_NAMES` drift:** Same as A.
- **Reports installed where hooks do not exist (Codex round 3 #5):** Writing `.githooks/*` only in the invoking work tree while setting `core.hooksPath` repo-wide leaves sibling work trees on other branches running no hooks at all.
- **Unfixable without failing closed:** For a separate main git dir without `core.worktree` (Codex round 3 #2), Git stores no back-pointer from the git dir to the main checkout, so Option B cannot inspect it — it can only refuse.

### Option C — Per-work-tree config (`git config --worktree core.hooksPath .githooks`)
- **If the tool enables `extensions.worktreeConfig`:** Mutating a repository to `repositoryformatversion = 1` + `extensions.worktreeConfig = true` breaks repositories that have `core.bare` or `core.worktree` in shared `.git/config` unless migrated (per `git-worktree(1)`), and locks out older Git (< 2.20) or third-party Git tools.
- **Even when `extensions.worktreeConfig` is already on:**
  - **Turns a project hook ON / OFF:** Both single-worktree branch-switch attacks from Option A still work *within this one work tree* (switching to `release` turns on dormant `.githooks/commit-msg`, and `config.worktree` outranks a global `includeIf "onbranch:release"` `core.hooksPath=tools/hooks`, turning off `tools/hooks/*`).
  - **Turns a project hook OFF (shared config override):** If shared `.git/config` sets `core.hooksPath = tools/hooks`, writing `--worktree core.hooksPath .githooks` overrides it for this work tree unless shared config is also checked; and it still turns off every other hook in `<common>/hooks/` for this work tree unless all 28+ `HOOK_NAMES` and `$GIT_DIR/.githooks` are still inspected.
  - And since almost no repository enables `extensions.worktreeConfig` by default, "only when already on" leaves the 99% case unsolved.

### Option D — Do not set `core.hooksPath`; write directly to `<common>/hooks/{pre-commit,pre-push}`
Because `core.hooksPath` is never touched and no existing file is overwritten (`wx`), **no project hook anywhere can be turned on, turned off, or overwritten** — *except* for two concrete failure inputs against the naive sketch of Option D, both trivially closed:

1. **Symlinked `<common>/hooks` directory (turns on hooks outside the repo):** If `.git/hooks` is a symlink to a shared external folder (e.g. `/usr/local/share/git-hooks`), creating `pre-commit` / `pre-push` through it writes into the external folder and **turns on** docaxioms's hooks in every other repository sharing that folder.
   - *Closed by:* `lstatSync(hooksDir)` — refuse as `own` if it exists and is not a real directory (`!stat.isDirectory()`).
2. **"Reports installed when it is not" inputs:**
   - **Active `core.hooksPath` in this work tree:** If `core.hooksPath` is set (locally, globally, or via `include`/`includeIf`, including `""` which disables all hooks), Git ignores `<common>/hooks` and never runs the written files.
     - *Closed by:* refusing as `own` whenever `git config --null --get core.hooksPath` exits 0 in `root`.
   - **Another branch/worktree with `includeIf "onbranch:other"` or `config.worktree` setting `core.hooksPath` elsewhere:** In that other branch/worktree, Git runs its own configured hooks and ignores `<common>/hooks`. Notice the asymmetry with A/B/C: **no project hook is turned off or on**; the only consequence is that docaxioms's reminder does not run where `core.hooksPath` points elsewhere. That is not a false "installed" claim as long as the output/guide states the hooks run where Git uses its default hooks folder.
   - **`Pre-Commit` on a case-insensitive disk:** Relying solely on `wx` failing turns a normal `own` refusal into an exit-1 `EEXIST` error (and partial write + rollback if `pre-commit` succeeded before `Pre-Push` failed).
     - *Closed by:* checking `readdirSync(hooksDir)` case-insensitively for the two names `pre-commit` and `pre-push` before writing anything.
   - **Non-UTF-8 `<common>` path (shared with all options, see §3):** Lossy UTF-8 decoding in `git()` can resolve to a sibling path containing `U+FFFD`.
3. **Behavioral note (not a safety-rule violation):** `<common>/hooks/` is shared across linked work trees. If a linked work tree is on an older branch that lacks the subfolder project (`cd ./app`) or lacks `docaxioms`, commits there will hit the hook (and `--no-verify` skips it). No project hook is overwritten or switched on/off, and no foreign code is activated.

---

## 2. Recommendation, owner decisions, and resulting guide/tests

### Recommendation: **Option D (with changes)**

Judged by the goal (a local reminder, not a gate) and the owner's principle (works best; no direction that grows by patches):

1. **Eliminates the root cause instead of patching symptoms.** Rounds 1–3 kept finding P0s because setting `core.hooksPath` is a repository-wide global redirect whose safety requires proving a negative over every lookup context Git can ever reach. As §1 shows, even Option A and a round-3-patched Option B still have round-4 counterexamples. Option D removes the global redirect completely, so the safety invariant ("never overwrite, never turn a project hook on or off") becomes **local and decidable in ~3 checks**: `core.hooksPath` is unset here, `<common>/hooks` is absent or a real directory, and neither `pre-commit` nor `pre-push` (case-insensitively) exists there except as our exact executable script.
2. **Drops three real cross-platform traps for free.** Because `.git/hooks/` is not tracked by Git:
   - The **CRLF checkout trap** (`core.autocrlf=true` / `* text=auto` turning `#!/bin/sh` into `cd ./app\r` and breaking every commit, unrepairable by `docaxioms hooks`) disappears completely.
   - The **Windows `100644` index-mode trap** (`git add --chmod=+x` needed so Unix clones don't get inert hooks) disappears completely — each machine writes its own executable files locally.
   - The **`.gitignore` trap** (ignoring `.githooks/`) disappears completely.
3. **"Tracked by git" does not pay for its cost.** Even under `.githooks` + `core.hooksPath`, a fresh clone's hooks are inert until `docaxioms hooks` is run again (because `core.hooksPath` is not tracked). In both designs, `docaxioms hooks` is the single source of the two 3-line scripts (M3) and every clone reruns the same command. The only thing tracked `.githooks` buys is seeing the 3-line files in a PR diff, at the cost of a permanently unclosable inspection problem, a 28-name `HOOK_NAMES` table, and refusing any repository that already has an unrelated hook like `.git/hooks/commit-msg` or `pre-receive`.
4. **More useful to real projects.** Under Option D, a project with an existing `.git/hooks/commit-msg` or `pre-receive` keeps it untouched while still getting docaxioms's `pre-commit` and `pre-push`.

### Specific changes to Option D as sketched in the prompt
1. **Check `core.hooksPath` only in the invoking work tree (`root`), not "in every place it could apply."** Checking other work trees drags `git worktree list`, bare repos, and separate git dirs back in for zero safety benefit — another work tree with `core.hooksPath` set simply continues running its own hooks unaffected.
2. **Guard `<common>/hooks` with `lstatSync`:** refuse as `own` if it exists and is a symlink or non-directory; create it (and roll it back on failure) if absent.
3. **Pre-check `pre-commit` and `pre-push` case-insensitively via `readdirSync`** before writing (returning `state: "own"` cleanly instead of letting `wx` throw `EEXIST` mid-write), while keeping `ours()` exact-name + `isFile()` + exact-bytes + `X_OK` for idempotent re-runs (`already`).
4. **Fix the cross-option bugs listed in §3** (`X_OK` check after `chmodSync`, canonicalizing both `root` and `top`, strict UTF-8 decoding of Git path outputs, removing the `--path-format=absolute` Git 2.31 dependency).

### What the owner must decide
1. **Supersede tracked `.githooks` + `core.hooksPath`** in [mode-agreed.md](file:///Users/rexxin/Development/docaxioms/research/design/mode-agreed.md) §0 & §4, [modes-impl.md](file:///Users/rexxin/Development/docaxioms/research/design/modes-impl.md) W18, and **AD-27** ([docs/decisions.md](file:///Users/rexxin/Development/docaxioms/docs/decisions.md#L32)) with a new owner decision: `docaxioms hooks` writes `pre-commit` and `pre-push` directly into Git's hooks folder (`<common>/hooks`) and does not set `core.hooksPath` or create `.githooks/`. (No change to `core/` is needed: [core/GUIDE.md](file:///Users/rexxin/Development/docaxioms/core/GUIDE.md#L56) and [L82](file:///Users/rexxin/Development/docaxioms/core/GUIDE.md#L82) mention neither `.githooks` nor `core.hooksPath`.)
2. **Confirm two small scope boundaries within D:**
   - Unrelated hooks in `.git/hooks/` (e.g. `commit-msg`) do **not** block installation (they are untouched and keep running).
   - `core.hooksPath` is checked only for the current work tree (work trees/branches configured elsewhere keep their own hooks and simply do not run docaxioms's reminder).
3. **Optional wording call (Pi P2-1):** Whether the copyable refusal first line stays `hooks not installed: this project has its own hooks` or becomes `hooks not installed: this project has its own hooks or hooks setting` (so it stays true when the reason is an empty `core.hooksPath` or a non-executable/older docaxioms hook).

### What the guide, README, and tests would then say
- **[src/onboarding.md](file:///Users/rexxin/Development/docaxioms/src/onboarding.md#L138-L143) step 8:** `npx --no-install docaxioms hooks` writes `pre-commit` and `pre-push` into Git's hooks folder and leaves `core.hooksPath` untouched. Remove "Commit the files it says it made" and the Windows `git add --chmod=+x` instruction. State accurately: the hooks run on commits and pushes in this clone wherever Git uses its default hooks folder (not where `core.hooksPath` points elsewhere), checking the project folder the command was run for; rerun `docaxioms hooks` in each new clone. Keep the balanced/delegated authorization rule, direct-mode ask-once/yes-default/no-shows-example rule, refusal reporting destinations (acceptance sheet line 3 / log), and reminder caveats (`--no-verify`, `npx`).
- **[README.md](file:///Users/rexxin/Development/docaxioms/README.md#L38) & [L60-L67](file:///Users/rexxin/Development/docaxioms/README.md#L60-L67):** Update the command row and "Run the check" bullet to Git's hooks folder (frees characters under the 8,000-char budget), fix the direct-mode prerequisite wording, and note that the fenced example is for a root project (subfolder projects prepend `cd ./<folder> &&`).
- **[test/hooks.test.mjs](file:///Users/rexxin/Development/docaxioms/test/hooks.test.mjs):**
  - *Keep / adapt:* fresh install into `<common>/hooks` + real `git commit` run + idempotent second run (`already`, snapshot unchanged); refusal (`own`, exit 0, snapshot unchanged) on existing `pre-commit`/`pre-push` (foreign, symlink-to-ours, non-executable-ours, case variant `Pre-Commit`), `<common>/hooks` as file or directory symlink, and any effective `core.hooksPath` (local, global, empty `""`, trailing space, `includeIf` matching current branch); owner-only `0o700` recognized as ours; subfolder project; symlinked repo/parent directory (asserting relative `cd`); whitespace-bearing paths; balanced/delegated authorization gate; outside-git & bare refusal; guide & README contract assertions.
  - *Add:* unrelated hook (`commit-msg`) in `<common>/hooks/` allows install and remains untouched/active; linked worktree installs into `<common>/hooks` while a sibling worktree with `includeIf` `core.hooksPath` keeps its own hooks; separate git dir (`--separate-git-dir`) installs cleanly; rollback on second-hook write failure or `X_OK` failure (preserving pre-existing `hooks/` and `commit-msg`, removing newly created `hooks/`); non-UTF-8 `<common>`/`top` path refuses cleanly.
  - *Remove:* `worktree list` parsing, dormant `.githooks` in sibling work trees, `.git/.githooks/pre-receive`, masked `--local` config, `check-ignore` on `.githooks`, clone-only config write.

---

## 3. Defects in the current code that every option keeps

1. **Newly created hooks are not verified executable (`noexec` mounts) — [src/hooks.mjs](file:///Users/rexxin/Development/docaxioms/src/hooks.mjs#L134-L138):** `ours()` checks `accessSync(file, constants.X_OK)` on POSIX, but the write path only calls `chmodSync(file, 0o755)` and skips `X_OK`. On a `noexec` filesystem (or mount/ACL ignoring execute bits), `chmodSync` succeeds, the command reports `installed`, Git cannot run the hook, and the next run rejects its own files as `own`. *Fix:* call `accessSync(file, constants.X_OK)` (on POSIX) inside the `try` block after `chmodSync` so failure triggers rollback.
2. **Asymmetric `realpathSync.native(root)` vs raw `top` — [src/hooks.mjs](file:///Users/rexxin/Development/docaxioms/src/hooks.mjs#L65-L68):** `hookScript(realpathSync.native(root), top)` canonicalizes `root` but not `top`. When the repo is accessed via a symlinked parent directory (e.g. `~/work` → `/Volumes/Data/work`, or `/tmp` → `/private/tmp`) and `top` keeps the logical path (or differs in casing/short-name on Windows), `relative(top, realRoot)` in [src/manage.mjs](file:///Users/rexxin/Development/docaxioms/src/manage.mjs#L50) escapes upward (`../../../Volumes/...`), baking a broken/machine-specific `cd` into the hook. (`test/hooks.test.mjs:61` masks this by pre-canonicalizing `top`.) *Fix:* canonicalize both `root` and `top` with `realpathSync.native` (and verify the resolved `root` stays inside `top`), or derive the relative path from `--show-prefix`.
3. **Lossy UTF-8 decoding of Git paths in [src/git.mjs](file:///Users/rexxin/Development/docaxioms/src/git.mjs#L19):** `git()` always decodes stdout with `encoding: "utf8"`. This corrupts non-UTF-8 POSIX pathnames not only in `worktree list`, but also in `--show-toplevel`, `--git-common-dir`, and `inGitRepo`'s `--show-prefix` ([src/git.mjs](file:///Users/rexxin/Development/docaxioms/src/git.mjs#L62-L65)). If a sibling path matching the `U+FFFD`-corrupted string exists, the installer can inspect/write the wrong directory and report `installed`. *Fix:* read path outputs from Git as raw bytes and reject invalid UTF-8 strictly before using them.
4. **Unnecessary Git 2.31+ requirement — [src/hooks.mjs](file:///Users/rexxin/Development/docaxioms/src/hooks.mjs#L66):** `--path-format=absolute` requires Git 2.31+. Calling `resolve(root, line(git(root, ["rev-parse", "--git-common-dir"]).out))` works back to Git 2.5 with no version floor.
5. **Misleading owner-facing refusal line — [bin/docaxioms.mjs](file:///Users/rexxin/Development/docaxioms/bin/docaxioms.mjs#L249) & [src/onboarding.md](file:///Users/rexxin/Development/docaxioms/src/onboarding.md#L142):** Every `own` outcome prints `hooks not installed: this project has its own hooks`, even when the reason is `core.hooksPath=""` (hooks disabled), a non-directory `hooks` path, an older docaxioms hook, a non-executable copy of our own script, or a second docaxioms project in the same monorepo. Because the guide instructs copying that line into the acceptance sheet / log, it can record a false statement.
6. **README inaccuracies independent of hook layout — [README.md](file:///Users/rexxin/Development/docaxioms/README.md#L38), [L40](file:///Users/rexxin/Development/docaxioms/README.md#L40), [L60-L67](file:///Users/rexxin/Development/docaxioms/README.md#L60-L67):**
   - Line 38 says `waits for a recorded mode`, which overgeneralizes to `direct` mode (only `balanced`/`delegated` require a recorded row).
   - Lines 60–65 introduce the root-only snippet as "each holds", omitting `cd ./<folder> &&` for subfolder projects.
   - Line 67 ("clones rerun the command") and [bin/docaxioms.mjs](file:///Users/rexxin/Development/docaxioms/bin/docaxioms.mjs#L257) ("a new clone runs docaxioms hooks again") still attribute the action to the clone rather than the user/agent.
   - Line 40 dropped the `check` qualifier on `--json` finding fields (conflating `check --json` with `garden --json`).
7. **Two-project monorepo collision:** Every option installs one `pre-commit`/`pre-push` pair per repository/worktree whose `cd` targets the single project `--root` was run for; running `docaxioms hooks` for a second project in the same repo refuses as `own`. Worth stating explicitly as a known limit rather than letting it look like "the project has its own hooks."

RECOMMEND: D
AGREE-WITH-D: with changes
