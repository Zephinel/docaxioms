# docaxioms

[![npm](https://img.shields.io/npm/v/docaxioms)](https://www.npmjs.com/package/docaxioms) [![check](https://github.com/Zephinel/docaxioms/actions/workflows/check.yml/badge.svg)](https://github.com/Zephinel/docaxioms/actions/workflows/check.yml) [![licence](https://img.shields.io/npm/l/docaxioms)](LICENSE) [![node](https://img.shields.io/node/v/docaxioms)](package.json)

**Checks a project's documentation against its code: it fails on broken links, broken or doubled anchors, stale code pins, decisions in force that link nowhere, and documents over budget.**

> **Status**: pre-release (`0.x`). Commands and profile keys can still change. This README describes `main`, which can be ahead of the npm package.

## Use it in a project

Needs Node 22+ for projects in any language.

```bash
npm install --save-dev docaxioms@alpha   # or: npm install --save-dev github:Zephinel/docaxioms
npx --no-install docaxioms init . -d   # -d: defaults: direct, documents in docs/
npx --no-install docaxioms check
```

`init` writes `docaxioms/` (the core: the pinned specification, kept LF by its own `.gitattributes`), `docaxioms.json` (the profile) and starter documents, among them a `CLAUDE.md` that imports `AGENTS.md`. Your own `AGENTS.md`, `CLAUDE.md`, stage card, index or plan is renamed to `*.project.md` and read first. Records stay. Documents go to `docs/` (`--docs <folder>` changes it). By default, an entry must lead to each document there and in any nested folder named `docs` or `<folder>`, but not in the rest of a root `docs/`. A new profile caps every `AGENTS.md` and `CLAUDE.md`. `check` prints one line per check, for example after a broken link:

```text
ok   core files are the pinned version (A4, A6)
FAIL links and anchors resolve (A2, A4): 1
       CURRENT.md: docs/design.md leads to a file that does not exist
...
```

Each check cites in brackets the [axioms](core/AXIOMS.lock.md) that it follows from. A gate fails the run. A review aid only reports. No check proves that prose is right. [`GARDEN.md`](core/GARDEN.md) is the read-only audit for that.

| Command | What it does |
|---|---|
| `check` | Runs every check. Exits 1 if a gate fails. `--strict-aids` also fails on review aids, `--require-base` also on a missing base, `--report` only on errors |
| `pin` | Lists stale pins. `--relocate` fixes moves. `--write` refreshes named pins, `--write --all` fills missing hashes |
| `retire <doc>` | Previews a move to history with `--successor` or `--note`. Only `--apply <digest>` writes |
| `start` | Shows changes, stage card, paused and delivered items, review list. Read-only |
| `impact` | Lists what to review in dependency order |
| `garden` | Lists current descriptions, the stage card, pin counts and mapped code, for the audit |
| `init <dir>` | Sets up without overwriting. Asks for mode and documents folder unless given `--mode`, `--docs` or `-d`. `--core` names the core's folder |
| `update [<dir>]` | Updates the pinned core. Changed axioms require `--accept-axioms`, which needs the owner's explicit word |
| `onboard` | Read-only. Exits 1 for unfinished or failed mechanical steps. `--guide` prints [how to move](src/onboarding.md) |
| `hooks` | Adds git hooks ([when](src/onboarding.md)) |

All but `init` and `update` take `--root <dir>`. `check`, `start`, `impact` and `garden` also take `--json`. With `--json`, each `check` finding has a `code`, a `message` and, where it has one place, a `file` and `line`. `checked` counts what a check looked at. A project pins the CLI version and the SHA-256 of each `core/` file. A local edit or another CLI version fails the check. A CLI run from a git checkout of docaxioms pins and compares its commit too. `update` restores LF in a core checked out with CRLF.

### Profile checks

- **Code pins (`gate`):** a comment such as `<!-- pin: path/to/file#L10-L30@<hash> -->` anchors a passage to the code it describes. Any mismatch fails, also shifted lines or an unclosed comment. `pin --relocate` fixes shifted lines, and `pin --write --pin <doc>:<line>` refreshes a pin after review ([the guide](core/GUIDE.md#code-pins-review-aids-and-gardening)).
- **Code-to-docs mapping (`aid`):** `codeToDocs` globs flag documents left untouched when mapped source files change in git.
- **Budgets (`gate`):** `budgets` (and `card`) cap entry documents such as `AGENTS.md` and the stage card `CURRENT.md`.
- **Commands (`gate`):** `commands` checks backticked commands in current descriptions against a JSON file's keys (such as `package.json` scripts), a `Makefile`, or a list.
- **Project checks:** `projectChecks` names a module whose default export is a list of `{ name, axioms, level?, run(project) }`. `run` returns a list of text, or `{ problems, notes }` of such lists. Anything else, even `{}`, is an error.

Every key is in [the profile](core/GUIDE.md#the-profile).

`init` sets the decision prefix `D-`, and `update` keeps a project's own. Rows are read under one prefix.

### Run the check

`docaxioms check` exits 1 when a gate fails, so any tool can call it. Nothing calls it for you. Strongest first:

- **A required CI check.** Require it for merging. It covers the revision that CI tested. Fetch enough history for the base (`history.base`, `codeToDocs`). Without the base, the checks that need it only print a note, and `--require-base` fails. On the base branch the base is HEAD, so they compare nothing committed. They work on pull requests.
- **The project's verify command.** Call it from the task that people and agents already run (`npm run check`, `make check`, …).
- **A local hook, optional.** `docaxioms hooks` adds `pre-commit` and `pre-push` to git's hooks folder if nothing is in the way ([step 8](src/onboarding.md)). By hand (`.git/hooks/pre-commit`, root project):

  ```sh
  #!/bin/sh
  npx --no-install docaxioms check
  ```

  It is a reminder, not a gate. Run `hooks` in each clone. `--no-verify` skips it. `check` reads the working tree, not the index. If npx finds no docaxioms, the hook stops the commit.

Never enforce with `--report`. Without a local install, `npx --no-install` can run a global or cached copy. The check fails if its version differs from the pinned one, not if only its build does.

### Protect the axioms

`init` makes `AXIOMS.lock.md` read-only, and the check fails when it no longer matches its hash in `docaxioms.json`. That stops an accidental edit, not a deliberate one. Under direct, changing both passes. Git does not keep the read-only mode. For more protection, use your own tools, and say in the project what they do not stop:

- An owner review rule on `docaxioms/` and `docaxioms.json`, such as a code owners file on your host. It covers the file and its hash.
- Your agent's file permissions on the file itself, such as a Claude Code deny rule `Edit(**/AXIOMS.lock.md)` in `.claude/settings.json`. It does not stop shell commands or an edit of the hash.

## Work on docaxioms

```bash
git clone https://github.com/Zephinel/docaxioms.git
cd docaxioms
npm ci
npm run check
```

`npm run check` runs the tests, then its own check as a report. CI must pass to merge. The `release` workflow stages a release by npm's trusted publishing, and the maintainer approves it at npm (AD-29). Agents start from [`AGENTS.md`](AGENTS.md). A change to `core/AXIOMS.lock.md` follows its "Changing this file" and updates its pin in `docaxioms.json` in the same commit.

| Part | What it is |
|---|---|
| [`core/`](core) | The specification projects pin: the axioms, [`GUIDE.md`](core/GUIDE.md), [`GARDEN.md`](core/GARDEN.md), and licence |
| [`bin/docaxioms.mjs`](bin/docaxioms.mjs) | The CLI |
| [`src/`](src) | Engine and package exports |
| [`templates/`](templates) | Starter documents, the `CLAUDE.md` bridge, and the profile |
| [`test/`](test) | Tests, with seeded faults on a Python fixture |
| [`docs/decisions.md`](docs/decisions.md) | What was decided about docaxioms. The check reports on ids, statuses and landings |

## Licence

[MIT](LICENSE).
