# Work on docaxioms

```bash
git clone https://github.com/Zephinel/docaxioms.git
cd docaxioms
npm ci
npm run check
```

## Verification and CI

`npm run check` runs the full test suite (including this repository's blocking checks: links, paths, commands and the axiom pin) and then runs all of docaxioms' checks on this repository as a report (AD-7). Findings in the report do not fail `npm run check`, though any error running a check still fails. CI must pass to merge.

<a id="who-commits"></a>Every commit is by Zephinel alone. No commit, tag, pull request or release credits a co-author or an agent. In a new clone, check `git config user.name` and `git config user.email` before the first commit. CI reads the author, the committer and the message of every commit in the history, and fails on any other person or credit (AD-56).

## Branches

- **`dev`**: day-to-day integration branch where changes land and are verified before release (protected against deletion and force-push).
- **`main`**: release branch; cut a new branch from `dev` (such as `release/<version>` or a topic branch) to open a pull request into `main` rather than opening a PR directly from `dev` (CI blocks `dev` -> `main` PRs). After merging into `main`, sync `main` back into `dev`.
- **`archive/pre-release-research`**: read-only historical archive of pre-release design transcripts and research records.

## Releases and axioms

[A release](.agents/skills/release/SKILL.md) is staged from `main` by npm's trusted publishing (OIDC) and approved at npm with two-factor authentication (AD-29). Once npm serves the version, tag the commit and publish the GitHub release as the release skill describes.

A change to `core/AXIOMS.lock.md` follows its "Changing this file" rules and updates its pin in `docaxioms.json` in the same commit.

## Repository layout

| Part | What it is |
|---|---|
| [`AGENTS.md`](AGENTS.md) | The rules for work on this repository |
| [`docs/decisions.md`](docs/decisions.md) | What was decided about docaxioms, and why |
| [`docs/design.md`](docs/design.md) | Landed repository design specifications referenced by decisions |
| [`docs/log.md`](docs/log.md) | Dated record of releases and repository milestones |
| [`core/`](core) | The pure-text rules that projects pin |
| [`src/`](src), [`bin/`](bin) | The engine, whose JavaScript exports can still change, and the command line |
| [`templates/`](templates) | What `init` copies into a project |
| [`test/`](test) | Tests, with seeded faults |
