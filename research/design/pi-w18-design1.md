## What I read

`src/hooks.mjs` (whole), `src/git.mjs` `inGitRepo`, `src/onboarding.md:136-143`, `modes-impl.md` W18 block (190-203), `mode-agreed.md` §0/§4/§8, `docs/decisions.md` AD-16,20-27, all six review reports (headings + codex-3 findings 1-4, pi-3 §3), `test/hooks.test.mjs` (grep of the 16 cases), `README.md:38,60`, `core/GUIDE.md:82`.

Could not verify by running: that `git rev-parse --git-path hooks` names the *common* `hooks/` (and not `worktrees/<id>/hooks`) from a linked work tree; that `git config --local` skips `include.path`; that receive-side hooks resolve a relative `core.hooksPath` against `$GIT_DIR` (I take codex round 2's quote); the actual breakage mode of `extensions.worktreeConfig` on `core.bare`/`core.worktree` (I take the brief's and git config.txt's wording, not re-read); that `git worktree list` reports the git storage path for a separate-git-dir main checkout (codex round 3's reading of `worktree.c`). No git runs, no tests.

One fact that shapes everything below: **tracked branch content is mutable after install.** Any design that keeps `.githooks` in the work tree hands a `git checkout`/`merge`/`pull` the power to change which hooks run. Nothing at install time can inspect a branch it has not checked out.

## 1. Strongest failure input per option

**A. Single work tree only**

- *Turns a project hook on, after the command said installed.* Clean single-work-tree repo, install succeeds. Then `git worktree add -b docs ../wt2` (a normal operation, no warning). `../wt2` inherits the repository setting; that branch carries a tracked `.githooks/commit-msg`; commits in `wt2` now run an uninspected program. This is round 1's finding, only later in time — and by construction uninspectable. Same effect with no new work tree: `git checkout branch-with-hooks` swaps `.githooks/commit-msg` into the same tree.
- *The rule holds only at the instant of install.* A refuses contexts, not the mechanism; the mechanism is what breaks.
- *Reports installed when it is not.* After any `git worktree add`, a commit there runs no `.githooks/pre-commit` (files absent in that checkout) while the guide promises execution in every work tree.
- Cost: refuses any repo with one linked work tree, any `--separate-git-dir` clone (`worktree list` shows storage, inspection can't establish the top), any bare+worktree layout. The owner must dismantle work trees for a reminder.

**B. Keep closing contexts**

- *Turns a hook on, uninspectionable:* branch content, above — installation, then `git checkout` a branch carrying `.githooks/commit-msg`. Not a missed context; a context that does not exist yet.
- *Turns a hook off, and the rule set is not closed by documentation:* `HOOK_NAMES` is a snapshot of githooks(5) at the git version the author read. Every git release may add a hook name. A future `hooks/<new-name>` in `$GIT_DIR/hooks` stops running the moment we set `core.hooksPath`; the filter never sees it. That is "closed by git's documented lookup" failing by *git's own growth*, not by an exotic layout.
- *Round-4 candidates already visible:* `core.worktree` in the config (work tree root that `worktree list` does not report — same class as round 3's separate git dir); a hook name added by a newer git; `.githooks` content changed by `git stash pop`, `git merge`, `git rebase`; a hardlinked or bind-mounted `.githooks` whose bytes change after inspection; a linked work tree whose directory is pruned then recreated with a foreign `.githooks`.
- Verdict: three rounds each found a *new class* (paths, then git's own resolution, then identity of contexts). The class is "a repository-wide setting whose targets are mutable and whose definition moves with the git version." Closing it by patch is the direction the owner excluded.

**C. Per-work-tree config**

- *Turns the owner's repository off, not just a hook.* `extensions.worktreeConfig=true` changes how *every* work tree reads `core.bare` and `core.worktree`; the documented consequence is that those must move to `config.worktree`. A hook install that makes another work tree stop being recognized as a work tree (or an older git on the owner's machine refuse the repository with an unknown extension) is strictly worse than the thing being fixed, and it is repository-wide.
- *Still turns a hook on:* keeps `.githooks` in the work tree → branch-content hole identical to A and B. Still needs the per-tree effective `core.hooksPath` check (a user-level `core.hooksPath=/etc/git/hooks` with a foreign `pre-commit` gets shadowed → that hook turned off in this tree).
- *Restricted to "only when already on":* then almost no project gets hooks, and where it is on, `config.worktree` may belong to another tool.
- *Reports installed when it is not:* nothing new, but "installed for this work tree" is a weaker claim than the guide's "for the whole repository" — the wording now has to be per-context.

**D. No `core.hooksPath` at all**

- *Turns a hook on in unrelated repositories.* `lstat(.git/hooks)` is a symlink to a shared folder (`ln -s ~/git-hooks .git/hooks`, a real habit). Writing there installs `pre-commit` for every repo sharing it. One cheap guard fixes it: refuse unless `hooks` is a real directory, never a link. This is the only failure input I can build that is *not* cheap.
- *Turns a hook on across work trees, unguarded.* `hooks/` is the repository's, so a commit in any work tree runs our file, whose body cds to the one project top. That can block an unrelated work tree's commits. Two fixes, take both: put a guard in the body — run the check only when `git rev-parse --show-toplevel` equals the recorded top, otherwise exit 0 — so other work trees get a no-op; and say it in one guide sentence.
- *Reports installed when it is not:* (i) this work tree's effective `core.hooksPath` is set (any value, any spelling, any include) → our files never run. Fix: read that one value and refuse if set; nothing else in the repository needs reading. (ii) the folder written is not the folder git reads — verify `git rev-parse --git-path hooks` resolves to the same path as `--git-common-dir` + `/hooks`, and refuse on mismatch. (iii) `noexec` disk — same as every option, fix by requiring `X_OK` after `chmod` before reporting.
- *Stale content blocks commits:* the body holds an absolute `cd` of the realpath taken at install. Move or rename the project → the guard makes it a no-op, not a blocker. Refuse to rewrite: the file is ours but the bytes differ → "installed by an older version; remove the two files and run again."
- *Overwrites:* `openSync(…,"wx")` fails on an existing name, including `Pre-Commit` on a case-insensitive disk. On a case-sensitive disk `Pre-Commit` is inert and stays inert, because D changes no setting — case only matters for the `wx` refusal, no name list needed.
- Answers to the sub-questions: **tracked is not worth it.** It buys review visibility and free content in a clone *after* someone sets the config — and the config is untracked, so the clone must run the command either way. D removes a step the current design has (commit the files, `git add --chmod=+x`) and removes the CRLF-checkout breakage Pi found in round 2. **No, D does not need per-work-tree knowledge.** A work tree whose setting points elsewhere simply does not run our file; that is "not in effect there", not a rule break, and the guide can say it in one line. Simplest consistent rule: refuse when this work tree's setting is set at all, same message as today's "the project has a hooks setting of its own", so there is no half-installed state to explain.

## 2. Recommendation

**D.** Judged by the goal, it is the only option whose safety does not depend on enumeration: it changes no lookup, so it can neither switch a hook on nor off, and there is nothing to close. Every finding of rounds 1-3 becomes inapplicable — other work trees, bare records, receive-side folders, empty and whitespace values, include masking, symlinked hook files, case-insensitive names, separate git dirs, non-UTF-8 tree paths, per-work-tree settings. The one check it still needs is a single effective value for one work tree, plus two absences in one folder — constant size, and it does not grow when git adds a hook name, because nothing is filtered by name. B and A keep the mutable-target mechanism and will keep growing; C buys confinement by changing config semantics repository-wide, which is a bigger blast radius than the bug.

What the owner must decide:

1. That the mechanism in `mode-agreed` §4 ("tracked `.githooks/pre-commit`, `pre-push`" + `core.hooksPath`) is replaced: two unversioned files in git's own hooks folder, no setting written, plus an in-body guard. New row **AD-28** `By owner`, superseding **AD-27** (row and number stay, status gains `superseded (… by AD-28)`; AD-12, AD-21 allow forward only). **AD-26 stands unchanged** — it decides *whether*, not *how*. AD-20 untouched.
2. That the loss is accepted: nothing in the repository shows the hooks; the guide and README carry the content; each clone, and each refresh after a move, runs the command.
3. The refusal rule as stated: any `core.hooksPath` in this work tree, including a `.githooks` left by the previous design → change nothing, print the reason plus one migration sentence (`git config --unset core.hooksPath`, delete `.githooks/`, run again).

`core/GUIDE.md` needs **no** change: line 82 says only "hooks may run it too" — it names no path and no setting, so AD-18's titles and the gate are untouched, and no core version bump is forced by this.

Guide (`src/onboarding.md` step 8) then says: the command writes `pre-commit` and `pre-push` into the repository's own hooks folder (printed as an absolute path), sets nothing, and touches nothing else there; it changes nothing when either file is already there or when `core.hooksPath` is set; nothing to commit — run it again in each clone and after moving the project; in other work trees of the same repository the hook does nothing. The three existing bullets (mode gate, direct consent, reminder-not-gate, `--no-verify`) stay word for word. `README.md:38,60` drop `core.hooksPath` and "sets", the content fence stays as the exact body.

Tests shrink to D's surface and mostly delete: one install (bytes, mode, `X_OK`, real commit runs it, rerun changes nothing); refusal with each of `tools/hooks`, `""`, `.githooks`, `.githooks `, `./.githooks` set; refusal when `pre-commit`/`pre-push`/`Pre-Commit` is there, untouched; refusal when `hooks` is a symlink; rollback when the second write fails; no-op in a linked work tree (exit 0, no check run); stale-content refusal; outside git and bare refused; balanced/delegated authorization and direct wording; onboarding and README wording. Deleted: every work-tree, bare-record, receive-side, include, hook-name-list and byte-decoding case. `HOOK_NAMES` and the whole `worktree list` parser go.

## 3. Wrong today, and kept by every option

- **`noexec` / permissionless disks:** files are created, `chmod 755` succeeds, `installed` is reported, git cannot run them. Fix once, in whatever option wins: require `accessSync(file, X_OK)` on the created file after `chmod`, before the final report, and let it take the rollback path.
- **Stale absolute `cd`:** the body pins `realpathSync.native(root)`. Moving the project, renaming the work tree, or reaching it through another mount leaves a hook that fails and therefore blocks commits — the one failure mode a "reminder, not a gate" should never have. D's top guard turns it into a silent no-op; A, B, C keep the blocker.
- **Direct mode cannot prove consent:** the command runs when it is run. No option changes this; it is a guide promise plus the owner's log.
- **`npx --no-install` may resolve a cached or global docaxioms,** so the hook may check with another version. Documented; kept.
- **Windows needs Git's `sh`,** and the check runs only if `node_modules` (or a global) is present — a missing docaxioms blocks the commit. Kept everywhere; the current design's extra Windows instruction (`git add --chmod=+x`) disappears under D.

RECOMMEND: D
AGREE-WITH-D: yes
