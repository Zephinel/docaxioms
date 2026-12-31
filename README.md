# docaxioms

[![npm](https://img.shields.io/npm/v/docaxioms/alpha)](https://www.npmjs.com/package/docaxioms?activeTab=versions) [![check](https://github.com/Zephinel/docaxioms/actions/workflows/check.yml/badge.svg)](https://github.com/Zephinel/docaxioms/actions/workflows/check.yml) [![licence](https://img.shields.io/npm/l/docaxioms)](LICENSE) [![node](https://img.shields.io/node/v/docaxioms/alpha)](package.json)

**Checks a project's documentation against its code and its history for people and coding agents working from the same documents. It fails on broken links, drifted code pins, unlanded or rewritten decisions, and rewritten history files, for projects in any language, with no model calls.**

Pin a passage to the lines of code it describes with an invisible comment; when those lines change, `docaxioms check` fails and names the passage to review:

```markdown
<!-- pin: src/retry.py#L1-L4@ffed70bc5080 -->
A call is tried 10 times.
```

```text
FAIL pins are valid and code pins match the current source (A2, A6, A7): 1
       docs/retry.md:3: src/retry.py changed (pinned @ffed70bc5080, now @25a9019217ea); review the passage, then run docaxioms pin --write --pin docs/retry.md:3
```

> **Status**: pre-release (`0.x`). Commands and profile keys can still change. Install the npm tag `alpha`, because `latest` can be older. This README describes `main`, which can be ahead of both.

## How it works

Every rule derives from nine locked [axioms](core/AXIOMS.lock.md). Each fact has **one hand-kept owner** across four kinds of text: **Record** (dated, never rewritten), **Norm** (active decision), **Description** (current behaviour, tied to code), and **Plan** (open work). `docaxioms check` runs deterministic **gates** (fail on broken links, drifted code pins, unlanded or rewritten decisions, and rewritten history files) and **review aids** (flag changed upstream passages, mapped code diffs, and due audits) without calling any model.

![How docaxioms works: nine locked axioms feed the five-step cycle (Look, Decide, Change, Read again, Check), deterministic gates, and review aids](docs/assets/how-it-works.svg)

See [Concepts and working-session diagram](docs/concepts.md) and [All checks](docs/checks.md).

## Start

Requires Node.js 22+ and git.

**With a coding agent** (paste into Claude Code, Codex, agy, Pi, or OpenCode, before or after `init`):

```text
Set up docaxioms in this project.

1. If there is no docaxioms.json yet: install docaxioms@alpha as a dev dependency
   (in a non-JS project, package.json is expected; add node_modules/ to .gitignore).
   Explain direct, balanced and delegated modes in one line each, ask me which mode
   and documents folder (docs by default) I want, then run:
   npx --no-install docaxioms init . --mode <mode> --docs <folder>
2. Run `npx --no-install docaxioms onboard --guide` and follow it on a branch.
   Ask me once before committing on that branch, and always ask before pushing or
   changing settings outside this project.
3. Ask me, in my language, about everything that is mine to decide, and wait for my
   answer. Never loosen a setting just to get a pass.

Stop when `npx --no-install docaxioms onboard` exits 0 and `npx --no-install
docaxioms check` and the project's own tests pass. Then list what still waits for
my decision and what I should spot-check.
```

**Interactive CLI:**

```bash
npm install --save-dev docaxioms@alpha
npx --no-install docaxioms init .
npx --no-install docaxioms onboard
```

Pass `-d` for quiet defaults (`direct` mode and `docs/`), or install `github:Zephinel/docaxioms` for `main`. `init` overwrites nothing: an existing `AGENTS.md`, `CLAUDE.md`, `CURRENT.md`, plan, or documents index is renamed to `*.project.md` and read first until moved (a `CLAUDE.md` that only imports `AGENTS.md` stays). Follow the [Onboarding guide](docs/onboarding.md).

## Who decides

| Mode | For you if | The agent |
|---|---|---|
| `direct` (default) | you know the stack and review the changes | advises and builds |
| `balanced` | you know engineering, but not this stack | asks before a choice of architecture |
| `delegated` | you judge the result by using it | decides technical matters |

Outside `direct`, `check` fails until a decision of yours records the mode. In every mode, you decide the product, data, privacy, payment, releases and what cannot be undone. [More on modes](docs/concepts.md#who-decides).

## Commands

| Command | What it does |
|---|---|
| `check` | Runs every gate and review aid |
| `start` | Shows uncommitted changes, the stage card and what to review |
| `impact` | Lists passages to review after a change, from upstream down. With `--path <file>`, lists what describes a file before you change it |
| `pin` | Lists, fills in, relocates and refreshes code and anchor pins |
| `retire` | Moves an outdated document to history, after a preview |
| `garden` | Lists descriptions to audit against the code |
| `init`, `onboard` | Set up a project and verify that onboarding is complete |
| `update` | Updates the pinned rules to the installed version |
| `hooks` | Installs Git hooks and coding-agent hooks (`-i`, `--git`, `--agent`, `--print`) |
| `completion` | Prints a static shell completion script for zsh, bash or fish |

[Options, shell completion and exit codes](docs/commands.md).

## Run the check

`init` does not wire the check into your workflow. Set it up strongest first:

- **Required CI gate.** Require `npx --no-install docaxioms check --require-base` for merging, with `fetch-depth: 0` so git has the base commit to compare against. On the base branch itself there is nothing committed to compare.
- **Project verify script.** Call `docaxioms check` from the command people and agents already run (`npm run check`, `make check`, …).
- **Local Git & multi-agent hooks.** Run `npx --no-install docaxioms hooks -i` (or `npx --no-install docaxioms hooks --git --agent claude-code,codex,agy,pi`) to add Git `pre-commit`/`pre-push` hooks and coding-agent `start`/`check --hook` integrations ([Onboarding guide](docs/onboarding.md#git-hooks)). Git hooks are reminders (`--no-verify` skips them), check the working tree (not the index), and must be installed in each clone. Never enforce with `--report`, which exits 0 on findings.

## Contributing and licence

Development workflow, branches, and releases live in [CONTRIBUTING.md](https://github.com/Zephinel/docaxioms/blob/main/CONTRIBUTING.md). Licensed under [MIT](LICENSE).
