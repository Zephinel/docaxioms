# Commands

Run each command as `npx --no-install docaxioms <command>`. `--no-install` keeps npx from downloading a copy, but npx can still find a global or cached one. The check fails when the version that runs is not the version that the project pins. It notices another build with the same version only if docaxioms runs from a git checkout. To install from git instead of npm, use `npm install --save-dev github:Zephinel/docaxioms`.

All commands except `init`, `update`, `completion` and `hooks --print` work on the current folder, or on the one that `--root <dir>` names. The folder must hold `docaxioms.json`, except for `start`, `onboard --guide`, `hooks --print` and `completion`. An error, such as an unknown option, exits 1.

## check

```text
docaxioms check [--root <dir>] [--report] [--strict-aids] [--require-base] [--json]
docaxioms check --hook [--root <dir>]
```

Runs every check and prints one line for each. [Checks](checks.md) explains the output. docaxioms' own checks change no file. The check also runs [the project's own checks](checks.md#checks-of-your-own), which are code of the project, so run it only in a project that you trust. The same holds for `onboard`.

| Option | What it does |
|---|---|
| none | Exits 1 if a gate has a finding or a check could not run |
| `--strict-aids` | Also exits 1 if a review aid has a finding |
| `--require-base` | Also exits 1 if a commit that the checks compare with is missing. Use it in CI |
| `--report` | Exits 0 whatever the checks find, also with `--strict-aids`. Still exits 1 if a check could not run |
| `--json` | Prints [the results as JSON](checks.md#json) |
| `--hook` | Is for an agent's hook at the end of a turn. Reads what the agent gives the hook on stdin, and prints an answer only if the agent is to go on. Exits 0. [The onboarding guide](onboarding.md#coding-agent-hooks) says how to set it up |

## start

```text
docaxioms start [--root <dir>] [--json]
```

Shows where the project stands when a session begins: uncommitted changes, the branch, the stage card, the paused and delivered items of the plan, and how much `impact` finds. When an audit is due, one line names the next documents, or says that there is none to name. It changes no file and does not run the check. It also works when `docaxioms.json` cannot be read, and says so.

## impact

```text
docaxioms impact [--root <dir>] [--base <ref>] [--json]
docaxioms impact --path <file> [--path <file>...] [--root <dir>] [--json]
```

Lists what to review after a change, from the source down, and changes no file. "After a change" in [the guide](../core/GUIDE.md#code-pins-review-aids-and-gardening) says how to work through the list. `--base` names another commit to compare with, in place of the profile's. Renamed headings are still compared with the profile's.

| Part of the list | What it holds |
|---|---|
| Settle first | Pins that moved or are broken. Fix them before you review |
| Decision changes | New decisions, and rows whose question, decision or status changed |
| Review now | Passages whose pin is new, or whose pinned code or passage changed |
| Waiting upstream | Passages to review after the ones that they depend on |
| Mapped code changed | Documents that did not change, though `codeToDocs` maps them to code that did. Also each document that a mapping names and that does not exist, whether or not code changed |
| Changed code without a registered dependency | How many changed code files no pin or mapping covers |
| Pins or links changed without a change in prose | Passages where only the target or hash of a pin, or the target of a link, changed |
| Last code pin removed | Files that a code pin named at the base and no code pin names now, also when the prose changed with it. A `codeToDocs` mapping can still cover them |

With `--path`, it lists what describes a file, before you change it. It compares nothing, so it needs no change and no base, and it cannot go with `--base`. Give the path from the project's root. Under "Registered" are the passages that pin the file and the documents that `codeToDocs` maps it to. Under "Only mentioned in the file" are the decision numbers written in the file itself, and the paths of documents in a folder, with their lines. In a file that `decisions.citeExempt` names, no decision number is listed, and in one that `codeDocExempt` names, no document path. Nothing checks that a mentioned document describes the file.

## pin

```text
docaxioms pin [--root <dir>] [--relocate] [--write (--file <doc> | --pin <doc>:<line> | --all)...]
```

A pin is a comment that ties a passage to the code or to another passage that it depends on. [How docaxioms works](concepts.md#code-and-descriptions) shows one.

| Option | What it does |
|---|---|
| none | Lists the pins that are not up to date, and writes nothing |
| `--relocate` | Corrects code pins whose lines only moved, and anchor pins whose heading was renamed when [the base](concepts.md#the-base) shows it is the same passage. The hashes stay. If the new place is not unique, correct the pin by hand |
| `--write --pin <doc>:<line>` | Refreshes every pin on that line. First read each passage against what it depends on |
| `--write --file <doc>` | Refreshes every pin of that document |
| `--write --all` | Fills in new pins, those without a hash. Used alone, it does not refresh a changed pin |

`--file` and `--pin` can be given more than once. `pin` exits 1 when `--write` has no scope, when a pin is broken, when it waits for an unsettled upstream pin, or when nothing matches `--file`, `--pin` or `--all`. It can still have written the other pins. A stale pin alone is listed and exits 0.

## retire

```text
docaxioms retire <doc> (--successor <doc[#anchor]> | --note <text>) [--status <text>] [--apply <digest>] [--root <dir>]
```

Moves a document that no longer describes the present into the history folder, and puts the banner under its title. It rewrites the links that it can rewrite safely, and names the others for you to fix first. While you move a project to docaxioms, follow [step 4 of the onboarding guide](onboarding.md#4-retire-each-renamed-file) instead.

1. Move what is still true to the document that owns it.
2. Run `retire` with `--successor`, the document that replaces this one, or with `--note`, one line that says where the present is described. It writes nothing. It prints each edit and ends with a complete command, or it names what you must settle first and exits 1.
3. Read the edits, then run the printed command, with `npx --no-install` before it. The digest in `--apply` stands for these edits. If they are no longer the same, `retire` refuses and you preview again.

It needs git and [the base](concepts.md#the-base), and the document and every file to edit must be committed first. The files as they were stay in a `retire-…` folder in git's own folder, and the command prints its path. A document that still says `Status: open (…)` also needs `--status`, the text that replaces it. An empty text removes the line. [The guide](../core/GUIDE.md#retire-a-document) says when to retire a document.

## garden

```text
docaxioms garden [--root <dir>] [--json]
```

Lists the documents to audit: each current description with its size, its number of pins and the code patterns mapped to it, and the stage card. For each it says when a `Garden:` line of the log last named it. When an audit is due and there are documents to audit, it names at most three to take next and prints the line to add to the log after the audit. It leaves out the descriptions that `garden.exempt` names, but not the stage card. It audits nothing itself and changes no file. A person or an agent does the audit by [the gardening protocol](../core/GARDEN.md).

## init

```text
docaxioms init <project> [-d | [--mode <direct|balanced|delegated>] [--docs <folder>]] [--core <folder>]
```

Sets up a project: starter documents, the pinned rules and the profile.

| Option | What it does |
|---|---|
| none | Asks for the mode and the documents folder. Without a terminal, it takes the defaults and says so |
| `-d`, `--defaults` | Takes `direct` and `docs/` without asking |
| `--mode` | Names [the mode](concepts.md#who-decides) |
| `--docs` | Names the documents folder |
| `--core` | Names the folder of the pinned rules, `docaxioms/` by default |

It checks every place that it writes to before it writes, and overwrites nothing. If a file of yours has the name of a starter document, one of two things happens. An entry, stage card, plan or documents index is renamed to `*.project.md`. A `CLAUDE.md` that only imports `AGENTS.md`, and a record such as a log or the decisions, stay as they are. If a step fails, `init` undoes the others, and names what it could not undo. Under `balanced` or `delegated`, the check fails until a decision of the owner records the mode.

## onboard

```text
docaxioms onboard [--root <dir> | --guide]
```

Checks how far the move of a project's own documents is. It prints what `init` renamed, what still fails, suggested settings, and the looser settings that still have to be confirmed. It exits 1 until the mechanical steps are done. `--guide` prints [the onboarding guide](onboarding.md).

## update

```text
docaxioms update [<project>] [--accept-axioms]
```

Copies the rules of the installed docaxioms into the project, and records the version and the hashes in `docaxioms.json`. Without a folder, it updates the current one. It changes no other setting and none of your documents.

1. Install the new version: `npm install --save-dev docaxioms@alpha`.
2. Run `npx --no-install docaxioms update`.
3. Run the check, and commit the result with the new lock file.

It refuses if the project changed the text of a pinned file. If only its line endings differ, it restores them. It also refuses if the axioms changed. In that case, only the owner's explicit word allows `--accept-axioms`. Record that word in a decision yourself. Under `balanced` or `delegated`, the check still fails on changed axioms: the owner leaves the mode for that change.

## hooks

```text
docaxioms hooks [--root <dir>] [--git] [--agent <name|all>...]
docaxioms hooks -i [--root <dir>]
docaxioms hooks --print <claude-code|codex|agy|pi|opencode>
```

Without `--agent`, `-i` or `--print`, writes `pre-commit` and `pre-push` hooks that run the check into git's own hooks folder. Run it again in each new clone. If the repository has other hooks with these names or sets `core.hooksPath`, it changes nothing, says why and exits 0. Under `balanced` or `delegated`, installation refuses until a decision of the owner records the mode.

| Option | What it does |
|---|---|
| none | Installs Git `pre-commit` and `pre-push` hooks only |
| `--git` | Also installs Git `pre-commit` and `pre-push` hooks alongside `--agent` |
| `--agent <name\|all>` | Installs project-level coding-agent hooks (`claude-code`, `codex`, `agy`, `pi`, `opencode`, or `all`; comma-separated or repeatable). Merges JSON safely and never overwrites custom entries or symlinks |
| `-i`, `--interactive` | Opens an interactive multi-select picker for Git and coding-agent hooks |
| `--print <agent>` | Prints the raw packaged hook file for `claude-code`, `codex`, `agy`, `pi`, or `opencode` to stdout without reading or writing a project |

## completion

```text
docaxioms completion <zsh|bash|fish>
```

Prints a static shell completion script for `zsh`, `bash` or `fish`, and changes no file. Generate it once from a trusted project checkout into a user-owned completion file, and re-run after upgrading `docaxioms`. Do not run `npx` from a shell startup file:

```sh
# zsh (add `fpath=(~/.zsh/completions $fpath)` before `compinit` in ~/.zshrc)
mkdir -p ~/.zsh/completions && npx --no-install docaxioms completion zsh > ~/.zsh/completions/_docaxioms

# bash
mkdir -p ~/.local/share/bash-completion/completions && npx --no-install docaxioms completion bash > ~/.local/share/bash-completion/completions/docaxioms

# fish
mkdir -p ~/.config/fish/completions && npx --no-install docaxioms completion fish > ~/.config/fish/completions/docaxioms.fish
```
