# How docaxioms works

Documents can go out of date without anyone noticing. Code shows what the software does, but not what was decided, or why. A new colleague, or an agent in a new session, may take an outdated statement as true. docaxioms brings rules that give each fact one place and record who decided what, and a check that names what to read again after a change.

This page explains the parts. [The guide](../core/GUIDE.md) holds the rules, and [Commands](commands.md) and [Checks](checks.md) are the reference.

## What a project gets

`docaxioms init` with the defaults makes this:

```text
AGENTS.md            the entry for agents: what to read, and when
CLAUDE.md            imports AGENTS.md
CURRENT.md           the stage card: active, next, not verified
docaxioms.json       the profile
docaxioms/           the pinned rules, copied from docaxioms
  AXIOMS.lock.md     nine axioms and four methods
  GUIDE.md           which document owns what, and how to change one
  GARDEN.md          how to audit descriptions
  LICENSE            and .gitattributes, which keeps these files LF
docs/
  README.md          the documents index
  decisions.md       what was decided, and by whom
  plan.md            what is still to be done
  log.md             what was done, by date
  history/           documents that no longer describe the present
```

- **The axioms** are a short, locked list of principles. An example is A4: two copies of a fact that are kept by hand disagree after enough changes. Each rule and each check names the axioms that it follows from, such as `(A2, A4)`.
- **The guide** turns the axioms into rules for daily work. Its table says which document to update for each kind of change.
- **The profile** says where this project keeps things and what to check. [The guide lists every key](../core/GUIDE.md#the-profile).
- **The check** tests what a program can decide.

The project pins the rules: the profile records the docaxioms version and the SHA-256 of each file in `docaxioms/` except `.gitattributes`. A local edit of one of these files, or another docaxioms version, fails the check. `docaxioms update` moves the project to a new version. A docaxioms that runs from a git checkout also records its commit, and compares it.

By default, an entry must lead to every current document (not history) in the documents folder and in any nested folder of that name. With `--docs <folder>`, an entry covers `<folder>/` and any nested `<folder>/` or `docs/` outside a root `docs/` folder. The profile's `reachable` changes this.

## Four kinds of text

A sentence is one of four kinds, and each kind is kept in its own way:

| Kind | Example | How it is kept |
|---|---|---|
| Record | The log, an old decision, a file in history | It is dated and never rewritten. A dated erratum corrects it |
| Norm | A decision in force | Only a decision changes or withdraws it |
| Description | What the software does now | It changes together with the code |
| Plan | An open item | It is removed when it is accepted or dropped |

## Decisions

Each decision is a row in one table: its number, what was asked, what was decided, its status, a link and who decided. While the decision is in force, the link leads to the passage in a current document that now says what was decided, and that passage names the decision. A reader can go from the rule to its reason, and back.

A later decision does not change the text of an earlier one. It sets the status of the old row to `superseded by <id>`, or says which part it replaces. The check compares the rows with an earlier version of the table. `init` sets the prefix of the numbers to `D-`.

## Code and descriptions

There are two ways to tie a document to code:

- **A pin** ties one passage to a file or to lines of it. It is a comment that readers do not see: `<!-- pin: src/retry.py#L1-L4@ffed70bc5080 -->`. The last part is a hash of those lines, or of the whole file if the pin names no lines. When they change, the check fails and names the passage. A pin can also name another passage. When that passage changes, the check only reports it.
- **A mapping** in the profile (`codeToDocs`) ties a whole document to files. If the files change and the document does not, or if the document does not exist, the check reports it and does not fail.

To add a pin, write the comment without the hash, `<!-- pin: src/retry.py#L1-L4 -->`, and run `docaxioms pin --write --all`. If the lines only move, `docaxioms pin --relocate` corrects the numbers, unless the same lines are now in more than one place: then correct them by hand. If they change, read the passage, correct it if needed, and refresh the pin with `docaxioms pin --write --pin <doc>:<line>`. That refreshes every pin on the line. `docaxioms impact` lists the passages to read.

## The base

Some checks compare the project with an earlier version, for example to see that no old decision was rewritten. That version is **the base**: the latest common ancestor of your work and the branch that `history.base` names, `origin/main` by default. A mapping can name a branch of its own.

Without git, without that branch, or in a clone with too little history, there is no base. These checks then print a note, and compare nothing. In CI, fetch the full history and run `docaxioms check --require-base`, which fails without a base.

## Who decides

The profile's `autonomy` says how much the agent decides on its own:

- **`direct`**, the default. The owner decides, and the agent advises and builds.
- **`balanced`**. The owner decides the architecture. Within it, the agent decides the conventions. It asks before a choice such as a new runtime dependency or a change of a public contract.
- **`delegated`**. The agent decides technical matters within what the owner delegated.

In every mode, the owner decides the product and its interface, data, network, privacy, accounts, payment, releases, licences and liability, what cannot be undone, and these rules themselves.

The rules of `balanced` and `delegated` apply as soon as the profile names the mode. Until a decision of the owner records it, the check fails and the agent has none of its rights. These modes also turn on **the floors**: settings that no change can make looser, such as the size limits and which documents are read. Most of them need a base to compare with. To go below a floor, the owner leaves the mode. The guide has the full rules for [who decides](../core/GUIDE.md#which-document-owns-what) and [the floors](../core/GUIDE.md#the-profile).

## A working session

![One change, step by step: who does what across the five-step cycle (Look, Decide, Change, Read again, Check)](assets/working-session.svg)

1. **Look.** `docaxioms start` shows uncommitted changes, the stage card, paused or delivered items, and what waits for review. Read the entry, then only what the task needs.
2. **Decide.** You decide what should change (or the agent decides where your mode allows it), and the decision gets a number in the decisions table. An agent's decision gets a number only when it binds later work and rules out a reasonable alternative.
3. **Change.** Edit the code, update the owning document for each fact that changed, and record the decision in the table, and what was run in the log.
4. **Read again.** `docaxioms impact` lists passages that may now be wrong, from upstream down. Read each one against its code or upstream passage, fix what changed, and refresh its pin with `docaxioms pin --write --pin <doc>:<line>`. [The guide](../core/GUIDE.md#code-pins-review-aids-and-gardening) gives the order under "After a change".
5. **Check.** Run `docaxioms check` before committing and pushing, and `docaxioms check --require-base` in CI to block merges on failures. If anything fails, go back to step 4.

[Hooks for six coding agents](onboarding.md#coding-agent-hooks) give a new session the report of step 1, and run the check when the agent ends a turn after something changed. That page says how the agents differ. Install Git and project-level agent hooks together with `docaxioms hooks -i` or `docaxioms hooks --git --agent claude-code,codex,agy,pi`. Agent hooks do not stop a commit or a push. A Git hook does, but `--no-verify` skips it. CI runs after a push, and can block the merge.

## What it cannot tell

- **Whether a sentence is right.** The check finds that pinned code changed, not that the text about it is wrong. For that there is [the audit](../core/GARDEN.md): `docaxioms garden` lists the documents, and a person or an agent compares them with the code.
- **Who approved a decision.** `owner` in the table is a claim. To prove it, use the review rules of your git host.
- **What nobody registered.** Code that no pin or mapping names can change without a report on any document.

## Protect the axioms

`init` makes `AXIOMS.lock.md` read-only, and the check fails when the file no longer matches its hash in the profile. That stops an edit by accident. Under `direct` it does not stop someone who changes the file and the hash. Git does not keep the read-only mode. For more, use your own tools, and write in the project what they do not stop:

- A review rule of your git host on the folder of the pinned rules and on `docaxioms.json`, such as a code owners file. It covers the file and its hash.
- A file permission of your coding agent, such as the deny rule `Edit(**/AXIOMS.lock.md)` in Claude Code's `.claude/settings.json`. It does not stop shell commands, or an edit of the hash.
