# Move a project to docaxioms

For the agent, or the person, that moves a project's own documents after `init`. `docaxioms onboard --guide` prints this page.

Names used here: the profile is `docaxioms.json`. `GUIDE.md`, `GARDEN.md` and the axioms are in the folder that `core.dir` of the profile names. `<documents folder>` and `<history folder>` are `init.docs` and `history.dir` of the profile. The base is the commit that the check compares with, as `GUIDE.md` defines it. A profile is usable when docaxioms can read it and finds no problem in it.

Mechanical acceptance passes when `npx --no-install docaxioms onboard` exits 0. The move is done when two more things are true. Each line of step 7 is allowed or refused by someone who can decide it in the project's mode, and the owner has checked samples of what you moved. Until then, say that the move waits for the owner. (A0, A6)

## Set up with a coding agent

You can paste the prompt below directly into Claude Code, Codex, agy, Pi, or OpenCode. It works both in a fresh repository (where the agent installs `docaxioms`, asks for your mode and documents folder, and runs `init`) and right after you have run `docaxioms init .` yourself.

<!-- agent-prompt-start -->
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
<!-- agent-prompt-end -->

## What the owner decides

Even when a coding agent runs the move, these decisions belong to the owner (with two narrowed by mode as noted):

| Decision | What the owner settles |
|---|---|
| **Mode** | Choose `direct`, `balanced`, or `delegated` (outside `direct`, record it in a decision row) |
| **Files outside project docs** | Confirm `ignore` entries for generated, vendored, or sample files that were never project documentation |
| **Past decisions** | Confirm which statements in old documents were truly decided by the owner before adding them to the decisions table |
| **Looser settings** | Under direct and balanced, approve or refuse each `docaxioms-allow` relaxation line reported by `onboard` (under delegated, the agent may record one within the delegation) |
| **Git & coding-agent hooks** | Under direct, decide whether to install git and agent hooks (`docaxioms hooks -i` or `--git --agent ...`), knowing the per-turn check cost (under balanced and delegated, install once the owner's decision row records the mode) |
| **Spot-check & merge** | Verify `AGENTS.md` rules and sampled current descriptions against the code before merging the onboarding branch |

**Non-JavaScript projects.** `docaxioms` checks projects in any language. Running `npm install --save-dev docaxioms@alpha` creates `package.json` and `package-lock.json` at the root: commit them and add `node_modules/` to `.gitignore`.

## Rules

- Do not make a setting looser to get a pass. `onboard` lists looser settings for the owner. (A0, A6)
- Do not lose text. `init` renamed files so that you can move what they contain. Retire them, and do not delete them. If you move a tracked file to a place that `.gitignore` matches, git can stop tracking it. After you stage the move, `onboard` fails on each file that was lost this way. Such a file is ignored and untracked. Its name and text are those of a file that the base tracked, at a path that the index no longer has. A file that git tracks at its new path is not lost, even if an ignored folder holds a copy of it. `onboard` does not find a copy that you renamed or edited, or a file that the base did not track. Check those yourself. (A5)
- Record as the owner's only what the owner decided. If you are not sure, ask. (A0)
- Do not change the pinned rules. (A4)
- Write as current only what you checked against code, tests or a run. (A0, A1)

## 1. Read, then look

1. Read the axioms and `GUIDE.md`.
2. Start from a commit that contains what `init` did, so that a diff shows each later change. Keep that commit and the whole move off the remote's default branch until the move is done. Once that branch contains the profile, the check takes every document and decision row on it for the project's own. Under balanced or delegated, no decision then lets a document that `reachable` matches go under `ignore` or into `log`. If that branch already contains that commit, and the files of the commit have not changed there since, revert it there first. After that, start a new branch and bring the commit back on it. If you are not allowed to commit or push, ask first.
3. Run `npx --no-install docaxioms onboard`, and read what it prints:
   - The first line names the files that `init` renamed.
   - If the first line says unknown, a `FAIL` line names the cause:
     - a setting that `onboard` reads is not valid;
     - the record of `init` contains a key that docaxioms does not know, such as a misspelt `replaced`;
     - the profile is not a JSON object;
     - a part of the repository could not be read.
   - If the first line says no record, the profile contains no record of `init`. A project that `init` did not set up has nothing to rename. In a project that `init` set up, get the record back from git.
   - Each `FAIL` line is work to do.
   - A line that says `could not run` is not a fault in the documents. Fix what stopped it, such as a file's permission or a setting that is not valid, and run `onboard` again.
   - A step that says `not run` waits for something that is not known. Fix that first.

While you move, the check can fail on the renamed files. `npx --no-install docaxioms check --report` does not fail on findings. It still fails when a check cannot run.

## 2. Say what the check covers

Set these keys in the profile before you move text. "The profile" in `GUIDE.md` has every key. Under balanced or delegated, read the floors there first, because they keep the folders and files that the template names for roles such as history and research. In these modes, move what the project has into those folders and files instead of changing the setting, and check `ignore` and `log` against the floors. (A6, M2)

| Key | Set it to |
|---|---|
| `codeExtensions` | The endings of the project's code files, with the dot, such as `.py`. The checks that look for names inside code read only these files |
| `commands` | The files or lists that define the project's commands, so that documents name only real ones |
| `pathPrefixes` | The folders whose paths documents name, each ending in `/`. Keep the ones that are there |
| `history.base` | The remote's default branch, as `origin/<branch>`. If there is no remote, or no such branch, keep the value that `init` wrote. The checks that compare with a base then print a note, and `check --require-base` fails |
| `history.dir` | The folder for documents that are no longer current. Keep `history.banner` and `history.erratum` as `init` wrote them |
| `research` | The folder for notes on open items, and the document that lists the items |
| `log` | The dated log of finished steps. Keep the log that `init` made. A change list for users, such as `CHANGELOG.md` or release notes, records what changed, so it is a record too. List it beside that log, as an array. If `reachable` covers it, also link it (see below) |
| `entries` | The documents where readers start |
| `ignore` | What was never the project's documentation: generated files, vendored code, test samples, outside material |

Under `suggestions`, `onboard` gives values for `codeExtensions`, `commands`, `pathPrefixes`, `history.base` and `entries` that it works out from the repository. Check each value before you take it. If the profile cannot express the path of an `AGENTS.md`, `onboard` asks you to rename the folder instead. The suggestions are narrow, so a short list does not mean that the profile is complete:

- Commands come only from the root's `package.json` scripts and make files.
- The base comes only from the remote's default branch as git recorded it.
- Code endings are only those of common languages.

`suggestions` also names each description, outside `pathExempt`, that has no pin and no `codeToDocs` mapping, but names source files of the project in backticks. A name alone does not show that the document describes that file, so do not map every file that is listed. Read the document, and choose (A2, A7):

- The whole document describes the code: map it in `codeToDocs`.
- Only a passage describes it: pin the lines there.
- The document describes no code: under direct, list it in `garden.exempt`. `onboard` lists that change for the owner. Under balanced or delegated, a floor forbids that, so leave the finding, which is only a review aid.

A document that names no source file in backticks, or that `pathExempt` matches, is not listed here. Once the project has source files, the check still reports an unwired description.

Under `enabled beyond the template`, `onboard` lists what makes the check stricter than the template. Examples are added rules, endings and path prefixes, lower caps, and removed garden exemptions. Suggestions and enabled lines never fail, and they are not lines for a `docaxioms-allow` block. (A6, M2)

`ignore` takes paths and globs from the repository root, with no `/` at the start or end and no `!` at the start. A folder leaves out everything in it. (A6)

- `vendor` leaves out only the `vendor` at the root. `**/vendor` leaves out every `vendor`, at any depth.
- `spec/samples` leaves out that one place.
- `[`, `*`, `?`, `{` and `(` are read as a pattern. For a folder named `app/[id]` alone, write `app/[[]id[]]`.

A document that was once current goes into the history folder, not under `ignore`, even when it is out of date. Examples are old design notes, an old plan, an old README, and old fix and review reports. Step 4 says where it goes. Only files that were already in the history folder without a banner are also listed in `ignore`, as step 3 says. Examples for `ignore` are generated API documents and the output of runs. Notes in a subfolder for an item that is still open go into the research folder, linked from that item. The profile names one history folder and one research folder. (A3, A5)

If `reachable` matches a change list, an entry must also lead to it, even in a nested documents folder. (A3)

`onboard` lists for the owner what you add to `ignore` and `log`, and changes to `entries`, `history.base` and the other settings that can loosen the check. (A3)

## 3. Move what the renamed files contain

Take each file that the first line of `onboard` names. Put every fact in the one document that owns it. The table "Which document owns what" in `GUIDE.md` says which. (M3, A4)

- **Rules that bind every task** (build and test commands, things never to do) go into `AGENTS.md` first. Keep it short: put detail in a document and link to it. A budget caps its size, and only the owner can raise a cap. Take only rules that the project already has, and do not make new ones. If you are not sure that the project has a rule, put the rule into the plan as an open item. (A0, M4)
- **How the software behaves now** goes into a description. Check it against the code first. (A0, A2)
- **What is active, next or not verified** goes into the stage card, `CURRENT.md`. Keep it short. (A3)
- **Open work** goes into the plan. A finished step goes into the log of finished steps, under its date, with what was run and what was not. (A1, M1)
- **Notes for an open item** go into the research folder, with `Status: open (<item>)` under the title, and a link from that item. (M4)
- **Decisions** found in the old documents go into the decisions table only if the owner made them. A sentence in an old document that reads like a decision does not show that the owner made it. List it for the owner as a question. (A0)
- **Links** to documents from an old index or entry go into the new index, `<documents folder>/README.md`, or into the document that needs them. `onboard` fails on a document that nothing leads to. (M4)

Records that were there before stay as they are: old decisions, a log, files in the history folder. Do not rewrite them. (A5, A0)

- **Old decisions with no id, or with ids that do not start with `decisions.id`**, in a table or one file each, are records in files of their own.
  - If the old table is in the file that `decisions.file` names, rename that file in its folder, and start a new file at the old path with the header `| Id | What was asked | What was decided | Status | Landing | By |`.
  - List the old files in `log`, each by its path, or together by a glob such as `<documents folder>/adr/*.md`. Do not list their folder. Show the owner the setting.
  - Link the old files from the documents index and above the new table.
  - New decisions go into the new table, numbered on from the last old one. A new decision that overturns an old one names it, and a dated line at the end of the old file says so.
- **An old table whose ids start with `decisions.id`** belongs in the file that `decisions.file` names, because the check looks there for each such id.
  - If the table is elsewhere, move its rows there, and change nothing in them except where their relative links lead. Delete the old file when nothing else is left in it.
  - After those rows, start a table with the header given above, under a heading of its own. Set `decisions.landedSection` to the heading's whole line, such as `## Decisions since docaxioms`. Show the owner the setting.
  - The rows before that heading need no status and no landing. The check makes sure that they stay as they are.
- **An old log** keeps its entries. Add each new entry under a heading of its own with its date, after the others. If the log keeps its newest entry first, under headings that contain a date written YYYY-MM-DD, add the new entry before the others.
- **Old files in the history folder without a banner** stay as they are, because the check fails on a banner that you add to one. List them in `ignore`, and show the owner the setting. What step 4 says of a history file still applies to them. A `README.md` needs neither a banner nor a line in `ignore`.

If the check still cannot read the old records, stop and ask the owner. One such case is decisions kept in one file each whose ids start with `decisions.id`.

`init` changed links only between the files that it renamed. A link from another document to a replaced path now leads to the template that `init` put at that path. Check that the link means the template. `init` also did not change `@` imports or HTML links in the renamed files. (A2)

Until you retire the file that was at a replaced path, `onboard` lists under `suggestions` each line with a Markdown or HTML link to that path as `init` recorded it. It does not list lines in the templates, the log and old decision rows. It also does not list a link that reaches the file another way, through a symbolic link or in another letter case. (A2)

## 4. Retire each renamed file

When every fact in the file is in the document that owns it:

1. Remove the file from the list under **Read first** in `AGENTS.md`, and remove its `@` line from `CLAUDE.md`. With the last file, remove the whole **Read first** block. Do not point these at history, because every session then loads old rules again. (M4)
2. Move the file to `onboarding/` in the history folder, at the path it had: `<history folder>/onboarding/AGENTS.project.md`, or `<history folder>/onboarding/<documents folder>/plan.project.md`. Keep its name. If a file is already there, stop and look. (A5)
3. Under its title, or at its start if it has none, add a banner with the words of `history.banner`, and say where the present is described. The check reads the first 10 lines. (A3)
4. Correct the relative links, and the pins that start with `./` or `../`, because they lead elsewhere from the new place. Relative links between the files that `init` renamed can stay. A link or pin that starts at the repository root can stay, unless it names a file that moved. (A2)

Retire every other document that is no longer current in the same way. First move what is still true in it to the document that owns it. After that, do steps 2 to 4, so that the document goes to `onboarding/` in the history folder at the path it had, such as `<history folder>/onboarding/docs/fixes/2024-03.md`. This is the place for what you retire while you move a project. The document keeps its name, except that a `README.md` becomes `README.project.md`, because the check looks for no banner in a file named `README.md`. Files that were already in the history folder stay as they are: see the end of step 3.

Do steps 2 to 4 in one commit. After that commit, a history file changes only in link targets, or gets a dated erratum at its end that says who made it. (A5)

A current document must not link to or import what you retired. Two records can: the log, and the rows of the decisions table that have no status or whose decision is superseded or withdrawn. (A3, A5)

## 5. Agent files

An agent file is an `AGENTS.md` or a `CLAUDE.md`.

- `AGENTS.md` at the root links to the axioms and to `GUIDE.md`. A link to the whole guide is enough. If the entry links any part of the guide, it must link every second-level part, each by the task that reaches it, as the template does. An entry that links the whole guide and one or two of its parts fails until it links them all or drops the parts. `onboard` checks that each part is linked, not that the line names the task that reaches it. (A3, M4)
- A link that starts with `//` is an address, so it links no file and no part. If such a link is in the root `AGENTS.md`, and the path without the extra slashes is the axioms or the guide, `onboard` reports the link and gives that path. (A3)
- `CLAUDE.md` at the root contains only import lines. It imports `AGENTS.md`, and it can also import files still to retire. When `init` renames `CLAUDE.md`, it adds an import of `CLAUDE.project.md`. Move anything else into `AGENTS.md`. `CLAUDE.md` can also be a symbolic link to `AGENTS.md`. If nothing reads `CLAUDE.md`, delete it.
- An `AGENTS.md` imports no file of the project, because an import puts the whole file into the entry, past its budget. Link the document instead, so that readers open it when they need it. A `CLAUDE.md` in a subfolder imports only an `AGENTS.md` that the check reads. (A3, M4)
- `onboard` looks for imports in every current document except the root `CLAUDE.md`. An import is `@` and a path, outside code, at the start of a line or after a space. The path is read from the folder of the importing file, without any `#` fragment. (A6)
  - An import must not lead to a missing file, out of the project, into history, or to a file still to retire.
  - A path from a home folder (`@~`, `@~/…`, `@~user/…`) leads out of the project and is always reported.
  - Another `@` word that names no project file is not an import if it is an address: `//`, or a scheme of two or more characters such as `https:`.
  - Such a word is also not an import if it does not end in `.md`. It is a name, a package, or a path with its `.md` left off, and `onboard` does not report it.
  - To name a file without importing it, write it as code.
- The log, and the rows of decisions that are no longer in force, are records, so `onboard` does not look for imports in them. A tool that reads imports in another way can load files that `onboard` does not name. (A5, A6)
- A budget measures every agent file, also in subfolders. If one is too long, move detail into a document and link to it. (A3)
  - Letter case makes no difference: `agents.md` is measured as `AGENTS.md`, and a budget rule can name either spelling. Rename a file that is written in another letter case. If two spellings are side by side, keep one. Move what the other contains into it, and delete the other.
  - A symbolic link is measured by its own name, with the content of the file that it leads to.
  - A link straight to another agent file of the project, such as a `CLAUDE.md` that links to `AGENTS.md`, is that file. The two are measured once, under that file's name. On a disk that gives no file numbers, the link is measured under its own name instead.
  - A link to anything else is measured under the link's name. This includes a link into history or the core, and a link to a link of another name.
  - A link is not measured if it leads out of the project, to a folder or to nothing, or if `ignore` or git leaves it out.
  - Below the root, the import checks read only agent files that are not links.

## 6. Documents nothing reaches

`onboard` lists each document that no entry leads to and that `reachable` does not cover. Files in root folders that start with a dot are a tool's own and are not listed, unless `reachable` matches them. What to do depends on the document (A3, M4):

- A current document: link it from an index.
- A change list: put it into `log` (step 2).
- A document that was once current: move it into history (step 4).
- What was never the project's documentation: put it under `ignore`, and have that line recorded as step 7 says.

## 7. Settings looser than the template

`onboard` prints one line for each setting that is looser than the template. Show the lines to the owner, each with your reason. Undo the ones that the owner refuses. (A0, A8)

A line does not fail by itself, with one exception. Under balanced or delegated, once the base has a usable profile, a line that is new since the base fails `check`, and `onboard` with it, until a decision records it. If the comparison itself cannot run because a setting that it reads is not valid, `onboard` says `not run` and fails until that setting is fixed.

When `autonomy` in the profile is `balanced` or `delegated`, the rules of that mode apply at once, and the check fails until a decision of the owner records the mode. "Which document owns what" in `GUIDE.md` says who decides what in each mode. (A0)

- If the owner chose the mode in this session, in `init`'s menu or by telling you, record it without asking again. Do it as below, with the line `{"set":"autonomy","now":"<mode>"}` and `owner` in By.
- If you passed `--mode` yourself and the owner did not choose in this session, ask.
- Until that row is there, do not record a decision of your own, confirm a looser setting, or install hooks.

Record the lines that are allowed (A0):

- Under direct and balanced, record a line only after the owner said yes.
- Under delegated, you can also record one yourself, within the delegation, unless a floor forbids it. Do not record one yourself in a change that edits or deletes a file of the base that the line lets through. "The profile" in `GUIDE.md` lists the floors.

To record lines:

1. Choose a current document that an entry leads to. Under a heading there, before the next heading, write the reason, name the decision's id, and copy the lines into a `docaxioms-allow` block:

```docaxioms-allow
{"set":"card.maxLines","template":45,"now":60}
```

2. Add a row to the decisions table with these cells:
   - the id;
   - what was asked;
   - what the owner decided, in the owner's words, or for a row of yours: what was chosen, what was ruled out, and why;
   - the status `active`;
   - a link to that heading by its anchor;
   - in By, `owner`, or `agent (<id>)` when you record it under the delegation `<id>`. A line for the mode takes only `owner`.

The example raises a cap above the template. Under balanced or delegated, a floor forbids a cap above the base's, or above the template's in a first onboarding, and no decision lets it through.

`onboard` compares the values, so a setting that changes again needs a new confirmation. A row that the base already had records only the lines that its section contained at the base. A line added there later needs a new row, and a note names the row and the line. `onboard` reads what the repository says. It cannot tell who approved. (A6)

Once the base has a usable profile, `check` also names each difference that is new since that profile and that no decision records. Under direct it is a review aid. Under balanced or delegated it fails until a decision records it (under balanced, only a row of the owner). (A6)

Once the base has a usable profile, `check` also names what weakens the checks since the base. Under direct these are review aids. Under balanced or delegated most of them fail, because they are the floors that "The profile" in `GUIDE.md` lists. (A6)

- A size budget is raised or removed, or exempts more.
- `reachable`, `entries` or `pathPrefixes` covers fewer of the base's documents.
- A log of the base is taken out of `log`.
- The documents folder that the template is made for changed: `init.docs`, or the folder taken when `init.docs` is not written.
- `core.dir` or `core.source` changed, except that a source that was not set becomes docaxioms' own.
- The axioms' hash changed, whatever the version.
- Another pinned copy changed while `core.version` stays the same. `update` moves the version forward.
- A code extension is removed, or the base's code is now ignored.
- A rule of `commands`, `sections` or `codeToDocs`, a phrase of `evolutionary`, `projectChecks` or `research.openUntil` is removed, rewritten or lets more through (more in `exempt` or `commands[].list`, or `research.openUntil` newly set on `research` of the base). Adding patterns to `codeToDocs` or phrases to `evolutionary` is not named. This is a review aid in every mode.
- A document is newly hidden from the checks, because `ignore` or `.gitignore` now leaves it out, or because it was in the base and is now a log. This is about an entry, a role file (such as the stage card), an agent file, a file that `init` renamed, or a document that `reachable` matches. One line names any other Markdown files that the checks newly do not read. What the base's own `.gitignore` files ignored does not count. The exclude files of this machine are not read, so write a folder to leave out into `.gitignore`.

`check` also judges `history.base`, with or without a usable profile at the base. It names a value that is counted from `HEAD` or `@`, and a value other than the default `origin/main` that does not resolve. Under direct, that second check runs only once the repository has commits. Under direct this is a review aid. Under balanced or delegated it fails. (A6)

`check` also names a legitimate change, such as a folder that moved or a source that was retired. Show it to the owner with the reason.

In a first onboarding the base has no profile, so what `init` wrote is no change:

- Under direct, only hidden documents are compared, with the template, and `history.base` is read.
- Under balanced or delegated, the floors that compare settings compare with the template instead. The core's settings and the base's code are not compared, but a core that the profile sets must still name its version. Hidden documents are only reported.

In every mode, `check` fails on a current document of the base that the checks no longer read. It fails until the document is read again, retired into history, or left out by an `ignore` line that a decision of the owner records. Under balanced or delegated, such a line does not help for a document that `reachable` matches. Files in root folders that start with a dot are not compared, unless `reachable` matches them. (A6)

`onboard` also prints a governance report. Show it to the owner. It does not fail, and its lines are not for a `docaxioms-allow` block. It lists (A6):

- each setting that it compares and that changed against the base's profile, with `from` (the base's value) and `now`. A side where the setting is absent is left out. An added code extension only adds checks and is not listed;
- the core's changes, listed and not judged;
- the base's old decision rows that changed;
- the base's files that changed, when a setting changed or is not valid. For this, the paths listed as gone and the core's version, commit, source and hashes do not count.

The report does not say whether a change is looser, so read each one. In a first onboarding it lists the settings looser than the template instead. Without a base, or without a usable profile there, it says what it could not tell.

## 8. Report to the owner

A pass shows that structure and settings are as expected. It does not show that what you moved is right. Give the owner these items (A6):

- The first line of `onboard`: what was renamed and where it is now.
- The lines of step 7 that still wait.
- What you did not move, and what you were not sure of.
- Each document that the move deleted without retiring it, and why. In a first onboarding no check compares them. `git diff <the commit before init's> --no-renames --diff-filter=D --name-only -- '*.md'` lists every document gone from its path, the retired ones too.
- What to check by sample: the rules in `AGENTS.md` against the retired file, and the facts you wrote as current.

Under balanced or delegated, give them on the acceptance sheet that "Accept a change" in `GUIDE.md` describes. Do that at the end of this step, once hooks are installed or refused. What was renamed goes on its line 1, and what to check by sample on its line 2. What you did not move and what you deleted go on its line 3. What you were not sure of goes on its line 6, as a question with a default answer.

### Run the check automatically

Make the check run by itself, in the project's verify command and in CI. Under balanced or delegated, CI runs `docaxioms check --require-base`, as "Accept a change" in `GUIDE.md` says. "Run the check" in the README of the docaxioms package says what each of these can and cannot stop.

### Git hooks

Git hooks can run the check too, before each commit and push. `npx --no-install docaxioms hooks` writes `pre-commit` and `pre-push` into git's own hooks folder of the repository, which git does not track, and changes no git setting. There is nothing to commit. In each new clone, run the command again. Work trees of the repository that use that folder share the hooks. A work tree whose `core.hooksPath` names another folder runs none of them. Each hook runs the check of the project folder that the command was run for. It skips a work tree where that folder or its `docaxioms.json` is missing, or where the folder leads out of the work tree.

- Under balanced or delegated, run it once the owner's row records the mode. Before that, it refuses.
- Under direct, ask the owner once, with yes as the default answer: "Install git hooks that run the check before each commit and push?" Run it only after a yes. After a no, install nothing. Show the owner the local hook below instead.
- It never overwrites a hook, and it turns no other hook on or off. Hooks that it made for this project count as installed when they are as the command writes them.
- It changes nothing, prints `hooks not installed: this repository has its own hooks or hooks setting` and says why, in these cases:
  - another `pre-commit` or `pre-push` is there (only one project of a repository can have these hooks);
  - `core.hooksPath` is set to any value, even an empty one;
  - the folder is a link or not a folder, or a link in it leads to nothing.

  Under balanced or delegated, write that line and the reasons in line 3 of the acceptance sheet. Under direct, write them in the log.
- A hook is a reminder on this machine, not a gate. `--no-verify` skips it. A failed check stops the commit or push, and so does npx when it finds no docaxioms. npx can also run a global or cached copy instead of the project's. (A0, A6)

By hand (`.git/hooks/pre-commit`, root project):

```sh
#!/bin/sh
npx --no-install docaxioms check
```

Make it executable (`chmod +x .git/hooks/pre-commit`). It is a reminder, not a gate, because `--no-verify` skips it. Install it in each clone. It checks the working tree, not the index.

### Coding-agent hooks

Some agents can run a command at fixed moments of a session. `src/agent-hooks/` in the docaxioms package has two hooks for six of these agents. The packaged hook files need docaxioms 0.1.0-alpha.4 or newer in the project and, for dsh, in the profile too (an older one has neither `--hook` nor the dsh plugin); `docaxioms hooks --agent`, `-i`, and `--print` require 0.1.0-alpha.7 or newer (`main`).

- **When a session starts**, `docaxioms start` gives its report, even to an agent that overlooks the entry's line. The report comes again when a session is resumed or cleared, after its context was compacted, and in a fork, except as noted below the table.
- **When the agent ends a turn**, `docaxioms check --hook` runs the check. If something fails that the session has not been told, the agent works on for one more round. It repairs what its own changes caused and leaves the rest. Nothing happens if git shows that no file changed and no commit was made since the session began.

For projects worked on across multiple coding agents, `docaxioms hooks` can install the project-level hook files in one step, merging existing JSON safely and never overwriting custom entries or symlinks:

- Interactive picker: `npx --no-install docaxioms hooks -i`
- Batch install: `npx --no-install docaxioms hooks --git --agent claude-code,codex,agy,pi` (or `--agent all`)
- Read-only print: `npx --no-install docaxioms hooks --print <agent>` (or inspect `node_modules/docaxioms/src/agent-hooks/`)

| Agent, version tried | File | Goes to | In an interactive session, a person must first |
|---|---|---|---|
| Claude Code 2.1.355 | `claude-code.json` | `.claude/settings.json` | trust the folder |
| Codex 0.179.0 | `codex.json` | `.codex/hooks.json` | trust the project, then both hooks in `/hooks`, again after each change |
| agy 1.6.2 | `agy.json` | `.agents/hooks.json` | trust the folder |
| Pi 1.11.0 | `pi.js` | `.pi/extensions/docaxioms.js` | trust the project |
| dsh 0.3.0-rc.4 | none: the docaxioms package is a plugin | that person's own profile | install the plugin |
| opencode 2.6.7 | `opencode.js` | `.opencode/plugins/docaxioms.js` | do nothing: opencode does not ask |

They were tried on macOS on 2026-12-22. opencode had scripted answers in place of a model. opencode must be 2.6 or newer: an older one gives no report and does not say so. agy gives the report only to a new session, because none of its events tells a resumed session from the next turn. dsh's web server and opencode's background service keep sessions open. Going back to such a session brings no new report. With `-p`, Claude Code and agy run a project's hooks without asking anyone.

- Under balanced or delegated, add the hooks for the agents in use once the owner's row records the mode. Under direct, ask the owner once: "Give each session the report of `docaxioms start`, and check the documents each time the agent ends a turn? For which of these agents?" The default answer is yes, for the agents in use. Add them only after a yes. The dsh plugin is part of a person's own configuration, so in every mode ask that person.
- Before you ask, tell the owner what it costs. Once something changed since the session began, almost every turn ends with a full check. `time npx --no-install docaxioms check` shows how long that takes.
- Keep what is there. If the JSON file exists, add the entries to it, once. If `.codex/config.toml` holds hooks, write the entries there instead. If another Pi extension or opencode plugin has the name, choose a new one. Commit what goes into the project.
- Put the file in the folder where sessions start, and for Codex at the root of the repository. The hooks expect the project there. If it is in a subfolder, change the folder after `cd`, `folder` in `pi.js`, or `ROOT` in `opencode.js`.
- Install the dependencies in each work tree that lies outside the main folder. Without docaxioms there, a session in it gets neither the report nor the check. In dsh the report still comes, and for the check, list that folder too.
- Then open a new session and ask it for a fact that only the stage card has, without running a command or reading a file.

For dsh, a person runs `dsh plugin --profile <name> add docaxioms@alpha` for each profile in use. The report then comes in every folder with a `docaxioms.json`. The check at the end of a turn runs the project's own code, and dsh does not ask whether a folder is trusted. So that check runs only in the folders that the person lists in `~/.dsh/profiles/<name>/cordis.patch.yml`, each as `pwd -P` prints it:

```yaml
- id: docaxioms
  config:
    projects:
      - "/absolute/path/of/the/project"
```

That file holds one YAML list. Add to it, and replace an empty `[]`. The check uses the docaxioms in the `node_modules` of the listed folder itself. If npm put it at the root of a workspace instead, no check runs and dsh logs a warning.

For another agent that can run a command when a session starts and read what it prints, set it to run `npx --no-install --offline docaxioms start` in the project's folder. Without `--offline`, npx can wait over a minute for a registry that it cannot reach, and the session waits with it. `docaxioms check --hook` reads on stdin what a `Stop` hook of Claude Code, Codex or agy is given, and prints the answer that such a hook gives.

No check looks for agent hooks, and docaxioms never edits a person's own configuration such as dsh's profile. The lines in the entry stay, because a hook can fail without the agent being told.

### Audit the first document

Nothing so far compared a description with the code. `onboard` ends with how many descriptions nothing ties to code, and how many documents no `Garden:` line names. Neither number fails. Audit one document now, so that the next session has an example (A3, A6):

1. Run `npx --no-install docaxioms garden`, and take one document from its list. It names the next ones only when an audit is due.
2. Follow `GARDEN.md` for that document. Under direct, ask the owner first.
3. If it depends on code, tie it to that code, as step 6 of `GARDEN.md` says. If it does not, leave it.
