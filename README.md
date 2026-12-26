# docaxioms

[![npm](https://img.shields.io/npm/v/docaxioms/alpha)](https://www.npmjs.com/package/docaxioms?activeTab=versions) [![check](https://github.com/Zephinel/docaxioms/actions/workflows/check.yml/badge.svg)](https://github.com/Zephinel/docaxioms/actions/workflows/check.yml) [![licence](https://img.shields.io/npm/l/docaxioms)](LICENSE) [![node](https://img.shields.io/node/v/docaxioms/alpha)](package.json)

**Checks a project's documentation against its code and its history. It fails on broken links, on descriptions whose pinned code changed, and on old decisions and history that were rewritten.**

It is for projects where people and coding agents work from the same documents. It runs on your machine and in CI, for projects in any language, and calls no model.

For example, a document says how often a call is retried, and an invisible comment pins the lines of code that it describes:

```markdown
<!-- pin: src/retry.py#L1-L4@ffed70bc5080 -->
A call is tried 10 times.
```

When someone changes those lines, `docaxioms check` fails and names the sentence to read again:

```text
FAIL pins are valid and code pins match the current source (A2, A6, A7): 1
       docs/retry.md:3: src/retry.py changed (pinned @ffed70bc5080, now @25a9019217ea); review the passage, then run docaxioms pin --write --pin docs/retry.md:3
```

> **Status**: pre-release (`0.x`). Commands and profile keys can still change. Install the npm tag `alpha`, because `latest` can be older. This README describes `main`, which can be ahead of both.

## Start

You need Node.js 22 or newer, and git for the checks that compare with an earlier version.

```bash
npm install --save-dev docaxioms@alpha
npx --no-install docaxioms init . -d   # -d: mode direct, documents in docs/
npx --no-install docaxioms check
```

To install directly from `main` instead of npm, run `npm install --save-dev github:Zephinel/docaxioms`.

Without `-d`, `init` asks for [the mode](#who-decides) and the documents folder. It overwrites nothing: an `AGENTS.md`, `CLAUDE.md`, `CURRENT.md`, plan or documents index of your own is renamed to `*.project.md`, and the new `AGENTS.md` says to read it first. To move what these files say, follow the [onboarding guide](src/onboarding.md).

| `init` adds | What it is |
|---|---|
| `AGENTS.md`, `CLAUDE.md` | The entry: what a person or an agent reads first |
| `CURRENT.md` | The stage card: what is active, next and not verified |
| `docs/` | The documents index, decisions, plan, log and history |
| `docaxioms/` | A pinned copy of the rules: [axioms](core/AXIOMS.lock.md), [guide](core/GUIDE.md), [audit protocol](core/GARDEN.md) |
| `docaxioms.json` | [The profile](core/GUIDE.md#the-profile): where things are, and what to check |

[How docaxioms works](docs/concepts.md) explains these parts and a working session with them.

## What it checks

- **References**: links, anchors, decision numbers, and the paths and commands that you set it to look for.
- **Code and descriptions**: pinned lines of code. Documents mapped to code that changed are reported.
- **Decisions and records**: each decision in force links to a passage that names it. Old decision rows and history files are not rewritten.
- **Reading path**: an entry leads to every current document in the documents folder. Agent files and the stage card stay short.
- **The settings**: many changes that make the check looser are reported.

A `gate` fails the run, and an `aid` only reports. No check proves that a sentence is right. [Every check](docs/checks.md) has its level and what turns it on.

## Who decides

| Mode | For you if | The agent |
|---|---|---|
| `direct` (default) | you know the stack and review the changes | advises and builds |
| `balanced` | you know engineering, but not this stack | asks before a choice of architecture |
| `delegated` | you judge the result by using it | decides technical matters |

The check fails under `balanced` and `delegated` until a decision of yours records the mode. In every mode, you decide the product, data, privacy, payment, releases and what cannot be undone. [More on modes](docs/concepts.md#who-decides).

## Commands

| Command | What it does |
|---|---|
| `check` | Runs every check |
| `start` | Shows uncommitted changes, the stage card and what to review |
| `impact` | Lists the passages to review after a change, in order |
| `pin` | Lists, fills in, moves and refreshes pins |
| `retire` | Moves an outdated document to history, after a preview |
| `garden` | Lists the descriptions to audit against the code |
| `init`, `onboard` | Set up a project, and check that the move is complete |
| `update` | Updates the pinned rules to the installed version |
| `hooks` | Adds git hooks that run the check |
| `completion` | Prints a shell completion script for zsh, bash or fish |

[Options, exit codes and what each command writes](docs/commands.md).

## Coding agents

Hooks for Claude Code, Codex, agy, Pi, dsh and opencode give each new session the report of `docaxioms start`. When the agent ends a turn after a change, they run the check, and can give it one more round to repair what it broke. No command installs them: [the onboarding guide](src/onboarding.md#coding-agent-hooks) says where each file goes and what it costs.

## Run the check

`init` does not make anything run the check. Set that up yourself, strongest first:

- **A required CI check.** Require it for merging. Fetch enough history for the base, the commit that the check compares with. Add `--require-base` to fail without one. It compares pull requests: on the base branch itself, there is nothing committed to compare.
- **The project's verify command.** Call it from the task that people and agents already run (`npm run check`, `make check`, …).
- **A local hook, optional.** `docaxioms hooks` adds `pre-commit` and `pre-push` to git's hooks folder if nothing is in the way ([the onboarding guide](src/onboarding.md#git-hooks)). By hand (`.git/hooks/pre-commit`, root project):

  ```sh
  #!/bin/sh
  npx --no-install docaxioms check
  ```

  Make it executable (`chmod +x .git/hooks/pre-commit`). It is a reminder, not a gate, because `--no-verify` skips it. Install it in each clone. It checks the working tree, not the index.

Never enforce with `--report`, which does not fail on findings.

## Work on docaxioms

```bash
git clone https://github.com/Zephinel/docaxioms.git
cd docaxioms
npm ci
npm run check
```

`npm run check` runs the tests, which include this repository's blocking checks: links, paths, commands and the axiom pin. Then it runs all of docaxioms' checks here as a report. CI must pass to merge. [A release](https://github.com/Zephinel/docaxioms/blob/main/.agents/skills/release/SKILL.md) is staged by npm's trusted publishing and approved at npm (AD-29). A change to `core/AXIOMS.lock.md` follows its "Changing this file" and updates its pin in `docaxioms.json` in the same commit.

| Part | What it is |
|---|---|
| [`AGENTS.md`](https://github.com/Zephinel/docaxioms/blob/main/AGENTS.md) | The rules for work on this repository |
| [`docs/decisions.md`](https://github.com/Zephinel/docaxioms/blob/main/docs/decisions.md) | What was decided about docaxioms, and why |
| [`core/`](core) | The rules that projects pin |
| [`src/`](src), [`bin/`](bin) | The engine, whose JavaScript exports can still change, and the command line |
| [`templates/`](templates) | What `init` copies into a project |
| [`test/`](https://github.com/Zephinel/docaxioms/tree/main/test) | Tests, with seeded faults |

## Licence

[MIT](LICENSE).
