# Repository log

Dated record of releases and repository milestones for `docaxioms` (unshipped). Earlier pre-release design and review records are preserved on the [`archive/pre-release-research`](https://github.com/Zephinel/docaxioms/tree/archive/pre-release-research/research) branch.

## 2026-11-23

- `0.1.0-alpha.0` published to npm (initial pre-release; tagged `v0.1.0-alpha.0` on 2026-12-24 per AD-47).

## 2026-12-13

- `0.1.0-alpha.2` published to npm (tagged `v0.1.0-alpha.2` on 2026-12-24 per AD-47; `latest` moved to `0.1.0-alpha.2` by owner on 2026-12-20).

## 2026-12-22

- `0.1.0-alpha.3` published to npm under tag `alpha`; `latest` remained on `0.1.0-alpha.2` (tagged `v0.1.0-alpha.3` on 2026-12-24 per AD-47).

## 2026-12-23

- `0.1.0-alpha.4` published to npm under tag `alpha` (PRs #75–#77); `latest` unchanged (tagged `v0.1.0-alpha.4` on 2026-12-24 per AD-47).
- `0.1.0-alpha.5` published to npm under tag `alpha` (PR #80); `latest` unchanged (tagged `v0.1.0-alpha.5` with GitHub release on 2026-12-24 per AD-47).

## 2026-12-24

- `0.1.0-alpha.6` published to npm under tag `alpha` (PRs #82–#84), tagged `v0.1.0-alpha.6` with GitHub release; owner moved `latest` from `0.1.0-alpha.2` to `0.1.0-alpha.6`.

## 2026-12-25

- Overhaul landed on `dev`: unified CLI command table, static shell completion (`zsh`, `bash`, `fish`), and rail TUI prompts for `init` (AD-48); `docaxioms hooks` extended with `--print`, `--agent`, `--git`, and `-i` multi-agent installation while keeping bare git-only default and `dsh` as a personal plugin (AD-49); unified onboarding prompt across `docs/onboarding.md` and `README.md`, visual diagrams, `docs/design.md` decision landings, `docs/log.md`, and removal of archived `research/` and `walkthrough/` on `dev` (ready to merge into `main` on release) (AD-50).

## 2026-12-26

- Audit of the descriptions against the code, prompted by the owner's question about the opening of `docs/concepts.md`. All 18 findings are corrected. Two needed code: `check --json` keeps what a project's own checks print off stdout, and under balanced and delegated the wiring messages no longer offer `garden.exempt`, which a floor forbids. Not changed: the preface of the axioms, whose "has nothing else" reads as if code were no source either.
- Garden: descriptions, templates, the two diagrams and the release skill; 18 findings; by the agent and a second reader, both read-only
- `0.1.0-alpha.7` published to npm on 2026-12-26 (`2026-12-26T23:44:27.860Z`) under tag `alpha` (PRs #87, #88, #90), tagged `v0.1.0-alpha.7` with GitHub pre-release; `latest` remained on `0.1.0-alpha.6`.

## 2026-12-31

- Rules from two articles on large projects built with agents, discussed by four agents and decided by the owner: audits in batches, counted per document (AD-51); five rules in the guide and the garden page (AD-52); `impact --path` (AD-53); two reports not built (AD-54). WebReader is the first real project (AD-55). A `codeToDocs` target that does not exist is now reported also when no code changed. The full test suite had no failure in 1300 tests, one skipped because this disk does not tell case apart. On a temporary copy of WebReader, the upgrade from 0.1.0-alpha.7 to a trial version number kept `check` and `onboard` passing; the one new finding is that audits are due, because its older lines name no documents. The upgrade was not made in WebReader itself.
- `0.1.0-alpha.8` published to npm on 2026-12-31 (`2026-12-31T17:17:03.812Z`) under tag `alpha` (PRs #92, #93), tagged `v0.1.0-alpha.8` with GitHub pre-release; `latest` remained on `0.1.0-alpha.6`. Before it was staged, the packed version was tried as an upgrade on a temporary copy of WebReader, where `update`, `check` and `onboard` passed.

## 2027-01-01

- The commits by other identities were rewritten to Zephinel, and `main`, `dev`, the archive branch and the tags `v0.1.0-alpha.2` to `v0.1.0-alpha.8` were pushed again; no file changed, but every commit after the first 20 has a new id. CI now refuses a commit that is not by Zephinel alone (AD-56).
