# Move a project to docaxioms

For the agent, or the person, that moves a project's own documents after `init`. `docaxioms onboard --guide` prints this page.

Names used here: the profile is `docaxioms.json`. `GUIDE.md`, `GARDEN.md` and the axioms are in the folder that `core.dir` of the profile names. `<documents folder>` and `<history folder>` are `init.docs` and `history.dir` of the profile.

Mechanical acceptance passes when `npx --no-install docaxioms onboard` exits 0. The move is done when every line of step 7 is allowed or refused by whoever may decide it in the project's mode, and the owner has checked samples of what you moved. Until then, say that the move waits for the owner. (A0, A6)

## Rules

- Do not make a setting looser to get a pass. `onboard` lists looser settings for the owner. (A0, A6)
- Do not lose text. `init` renamed files so that you can move what they hold. Retire them; do not delete them. A file git tracked can stop being tracked when you move it where `.gitignore` matches it. Once the move is staged, `onboard` fails on each ignored, untracked file that keeps the name and text of one the base tracked at a path the index no longer has; check a copy you renamed or edited, and a file the base did not track, yourself. (A5)
- Record as the owner's only what the owner decided. If you are not sure, ask. (A0)
- Do not change the pinned specification. (A4)
- Write as current only what you checked against code, tests or a run. (A0, A1)

## 1. Read, then look

1. Read the axioms and `GUIDE.md`.
2. Start from a commit that holds what `init` did, so that each later change shows in a diff. Keep that commit and the whole move off the remote's default branch until the move is done: once that branch holds the profile, the check takes every document and decision row there for the project's own, and under balanced or delegated no decision lets a document that `reachable` matches go under `ignore` or into `log`. If that branch already holds that commit and its files have not changed there since, revert it there first, then start a new branch and bring it back on it. Ask first if you may not commit or push.
3. Run `npx --no-install docaxioms onboard`. Its first line names the files `init` renamed. If it says unknown, a setting in the profile that it reads is not valid, the record of `init` holds a key docaxioms does not know (such as a misspelt `replaced`), the profile is not a JSON object, or a part of the repository could not be read: a `FAIL` line names it. If it says no record, the profile holds no record of `init`: a project `init` did not set up has nothing to rename; in one it did, get the record back from git. Each `FAIL` line is work to do. A line that says `could not run` is not a fault in the documents: fix what stopped it, such as a file's permission or an invalid setting, and run it again. A step that says `not run` waits on something that is not known; fix that first.

While you move, the check can fail on the renamed files. `npx --no-install docaxioms check --report` does not fail on findings. It still fails when a check cannot run.

## 2. Say what the check covers

Set these in the profile before you move text. "The profile" in `GUIDE.md` has every key. Under balanced or delegated, read its floors first: they keep the folders and files the template names for roles such as history and research, so move what the project has into them instead of changing the setting, and check `ignore` and `log` against them. (A6, M2)

| Key | Set it to |
|---|---|
| `codeExtensions` | The endings of the project's code files, with the dot, such as `.py`. The checks that look for names inside code read only these files |
| `commands` | The files or lists that define the project's commands, so that documents name only real ones |
| `pathPrefixes` | The folders whose paths documents name, each ending in `/`. Keep the ones that are there |
| `history.base` | The remote's default branch, as `origin/<branch>`. If there is no remote, or no such branch, keep the value `init` wrote: the checks that compare with a base then print a note instead, and `check --require-base` fails |
| `history.dir` | The folder for documents that are no longer current. Keep `history.banner` and `history.erratum` as `init` wrote them |
| `research` | The folder for notes on open items, and the document that lists the items |
| `log` | The dated log of finished steps. Keep the log `init` made. A change list for users, such as `CHANGELOG.md` or release notes, records what changed, so it is a record too: list it beside that log, as an array. If `reachable` covers it, also link it (see below) |
| `entries` | The documents where readers start |
| `ignore` | What was never the project's documentation: generated files, vendored code, test samples, outside material |

Under `suggestions`, `onboard` gives values it works out from the repository for `codeExtensions`, `commands`, `pathPrefixes`, `history.base` and `entries`. Check each before you take it. For an `AGENTS.md` whose path the profile cannot hold, it asks you to rename the folder instead. They are narrow: commands only from the root's `package.json` scripts and make files, the base only from the remote's default branch as git recorded it, code endings only of common languages. So a short list does not mean the profile is complete. Under `enabled beyond the template` it lists what makes the check stricter than the template, such as rules, endings and path prefixes added, caps lowered, and garden exemptions taken away. Suggestions and enabled lines never fail, and they are not lines for a `docaxioms-allow` block. (A6, M2)

`ignore` takes paths and globs from the repository root, with no `/` at the start or end and no `!` at the start. A folder leaves out everything in it. (A6)

- `vendor` leaves out the root's `vendor` only; `**/vendor` leaves out every `vendor`, at any depth.
- `spec/samples` leaves out that one place.
- `[`, `*`, `?`, `{` and `(` are read as a pattern: for a folder named `app/[id]` alone, write `app/[[]id[]]`.

A document that was once current goes into the history folder, not under `ignore`, even when it is out of date: old design notes, an old plan, an old README, old fix and review reports. Step 4 says where it goes. Only files that were already in the history folder without a banner are also listed in `ignore`, as step 3 says. For `ignore`, examples are generated API documents and the output of runs. Notes in a subfolder for an item that is still open go into the research folder, linked from that item; the profile names one history folder and one research folder. (A3, A5)

A change list matched by `reachable` must also be reachable from an entry, also in a nested documents folder. (A3)

`onboard` lists for the owner what you add to `ignore` and `log`, and changes to `entries`, `history.base` and the other settings that can loosen the check. (A3)

## 3. Move what the renamed files hold

Take each file that the first line of `onboard` names. Put every fact in the one document that owns it. The table "Which document owns what" in `GUIDE.md` says which. (M3, A4)

- **Rules that bind every task** (build and test commands, things never to do) go into `AGENTS.md` first. Keep it short: put detail in a document and link to it. A budget caps it; only the owner can raise a cap. Take only rules the project already has; do not make new ones. A rule that you are not sure the project has goes into the plan as an open item. (A0, M4)
- **How the software behaves now** goes into a description. Check it against the code first. (A0, A2)
- **What is active, next or not verified** goes into the stage card, `CURRENT.md`. Keep it short. (A3)
- **Open work** goes into the plan. A finished step goes into the log of finished steps, under its date, with what was run and what was not. (A1, M1)
- **Notes for an open item** go into the research folder, with `Status: open (<item>)` under the title, and a link from that item. (M4)
- **Decisions** found in the old documents go into the decisions table only if the owner made them. A sentence in an old document that reads like a decision does not show that the owner made it: list it for the owner as a question. (A0)
- **Links** that an old index or entry held to documents go into the new index, `<documents folder>/README.md`, or into the document that needs them. `onboard` fails on a document that nothing leads to. (M4)

Records that were there before stay as they are: old decisions, a log, files in the history folder. Do not rewrite them. (A5, A0)

- **Old decisions with no id, or with ids that do not start with `decisions.id`**, in a table or one file each, are records in files of their own. When the old table is the file `decisions.file` names, move it to another name beside it and start a new file there with the header `| Id | What was asked | What was decided | Status | Landing | By |`. List the old files in `log`, each by its path or together by a glob such as `<documents folder>/adr/*.md`, not by their folder; link them from the documents index and above the new table, and show the owner the setting. New decisions go into the new table, numbered on from the last old one; one that overturns an old decision names it, and a dated line at the end of the old file says so.
- **An old table whose ids start with `decisions.id`** belongs in the file `decisions.file` names, because the check looks there for each such id: if it is elsewhere, move its rows there and change nothing in them but where their relative links lead, and delete the old file when nothing else is left in it. After them, start a table with that header under a heading of its own, and set `decisions.landedSection` to the heading's whole line, such as `## Decisions since docaxioms`. The rows before it need no status and no landing, and the check keeps them as they are. Show the owner the setting.
- **An old log** keeps its entries. Add each new one under a heading of its own with its date, after the others, or before them when the log keeps its newest first under headings that hold a date written YYYY-MM-DD.
- **Old files in the history folder without a banner** stay as they are: the check fails on a banner added to one. List them in `ignore` and show the owner the setting; listed there, they are still held to what step 4 says of a history file. A `README.md` needs neither a banner nor that line.

If the check still cannot read the old records, as with decisions kept one file each whose ids start with `decisions.id`, stop and ask the owner.

`init` changed links only between the files it renamed. A link from another document to a replaced path now leads to the template `init` put at that path: check that it means that one. `init` also did not change `@` imports or HTML links in the renamed files. Until the file that was at a replaced path is retired, `onboard` lists under `suggestions` each line that has a Markdown or HTML link to that path as `init` recorded it, outside the templates, the log and old decision rows. A link that reaches the file another way, through a link or in other letters, is not listed. (A2)

## 4. Retire each renamed file

When all it holds has an owner:

1. Remove it from the list under **Read first** in `AGENTS.md`, and remove its `@` line from `CLAUDE.md`. Remove the whole **Read first** block with the last one. Do not point these at history: every session would load old rules again. (M4)
2. Move it to `onboarding/` in the history folder, at the path it had: `<history folder>/onboarding/AGENTS.project.md`, or `<history folder>/onboarding/<documents folder>/plan.project.md`. Keep its name. If a file is already there, stop and look. (A5)
3. Under its title, or at its start if it has none, add a banner with the words of `history.banner`, and say where the present is described. The check reads the first 10 lines. (A3)
4. Change what led elsewhere from the old place: relative links, and pins that start with `./` or `../`. Relative links between the files `init` renamed can stay. A link or pin that starts at the repository root can stay, unless it names a file that moved. (A2)

Retire every other document that is no longer current the same way. First move what is still true in it to the document that owns it, as for a renamed file. Then do steps 2 to 4: it goes to `onboarding/` in the history folder at the path it had, such as `<history folder>/onboarding/docs/fixes/2024-03.md`. This is the place for what you retire while you move a project. It keeps its name, except that a `README.md` becomes `README.project.md`, because the check looks for no banner in a file named `README.md`. Files that were in the history folder before are not part of this: see the end of step 3.

Do 2 to 4 in one commit: after that, a history file changes only in link targets, or gets a dated erratum, with who made it, at its end. (A5)

Then no current document may link to or import what you retired. Two records may: the log, and the rows of the decisions table whose decision is superseded or withdrawn, or that have no status. (A3, A5)

## 5. Agent files

- `AGENTS.md` at the root links to the axioms and `GUIDE.md`. When it links any part of the guide, it links every second-level part, each by the task that reaches it, as the template does; one that links only the whole guide is enough. An entry that links the whole guide and one or two of its parts fails until it links them all or drops the parts. `onboard` checks that each part is linked, not that the line names the task that reaches it. A link written with `//` is an address, so it links no file and no part; when dropping the extra slashes would make it a link to the axioms or the guide, `onboard` reports it and gives the path. (A3, M4)
- `CLAUDE.md` at the root holds only import lines. It imports `AGENTS.md` and may also import files still to retire. When `init` renames `CLAUDE.md`, it adds an import of `CLAUDE.project.md`. Move anything else into `AGENTS.md`. It may also be a symbolic link to `AGENTS.md`. If nothing reads `CLAUDE.md`, delete it.
- An `AGENTS.md` imports no file of the project. An import puts the whole file into the entry, past its budget; link the document, and readers open it when they need it. A `CLAUDE.md` in a subfolder imports only an `AGENTS.md` that the check reads. (A3, M4)
- `onboard` reads every current document but the root `CLAUDE.md` for imports: `@` and a path read from the importing file's folder, any `#` fragment dropped, at the start of a line or after a space, outside code. A path from a home folder (`@~`, `@~/…`, `@~user/…`) leads out of the project and is always reported; another `@` word that names no file of the project is not an import when it is an address (`//`, or a scheme of two or more characters such as `https:`) or does not end in `.md` (a name, a package, or a path with its `.md` left off, which is not reported). No import may lead to a missing file, out of the project, into history, or to a file still to retire. To name a file without importing it, write it as code. (A6)
- The log, and the rows of decisions that no longer hold, are records: `onboard` does not read them for imports. A tool that reads imports another way may load files that `onboard` does not name. (A5, A6)
- A budget measures every `AGENTS.md` and `CLAUDE.md`, also in subfolders, under the name it stands for: `agents.md` is measured as `AGENTS.md`, and a symbolic link by its own name, with what the file it leads to holds. A rule may name either spelling. A link straight to another agent file of the project, such as a `CLAUDE.md` that links to `AGENTS.md`, is that file, measured once under that file's name (on a disk that gives no file numbers, it is measured under its own name instead); a link to anything else, into history or the core too, is measured under the link's name, and so is a link to a link of another name. A link that leads out of the project, to a folder or to nothing is not measured, nor is one under `ignore` or ignored by git; below the root the import checks read only agent files that are files of their own. For one that is too long, move detail into a document and link to it. Rename one written in other letters, such as `agents.md`. Where two spellings stand side by side, keep one: move what the other holds into it, then delete the other.

## 6. Documents nothing reaches

`onboard` lists each document that no entry leads to and that `reachable` does not cover. Link it from an index, or, if it was never the project's documentation, put it under `ignore` and have that line recorded as step 7 says. A change list goes into `log` instead (step 2), and a document that was once current goes into history (step 4). Files in root folders that start with a dot are a tool's own and are not listed, unless `reachable` matches them. (A3, M4)

## 7. Settings looser than the template

`onboard` prints one line for each setting that is looser than the template. A line does not fail by itself, but under balanced or delegated, once the base has a usable profile, a line that is new since the base fails `check`, and `onboard` with it, until a decision records it. When the comparison itself cannot run, because a setting it reads is not valid, it says `not run` and fails until that setting is fixed. Show the lines to the owner, each with your reason. Undo the ones the owner refuses. (A0, A8)

When `autonomy` in the profile is `balanced` or `delegated`, the rules of that mode hold at once, and the check fails until a decision of the owner records the mode. "Which document owns what" in `GUIDE.md` says who decides what in each mode. (A0)

- If the owner chose the mode in this session, in `init`'s menu or by telling you, record it without asking again: as below, with the line `{"set":"autonomy","now":"<mode>"}` and `owner` in By.
- If you passed `--mode` yourself and the owner did not choose in this session, ask.
- Until that row is there, do not record a decision of your own, confirm a looser setting, or install hooks.

Record the ones that are allowed: under direct and balanced only after the owner said yes; under delegated you may also record one yourself, within the delegation, unless a floor holds it ("The profile" in `GUIDE.md` lists the floors), and not in a change that edits or deletes a file of the base it lets through. (A0)

1. Choose a current document that an entry leads to. Under a heading there, before the next heading, write the reason, name the decision's id, and copy the lines into a `docaxioms-allow` block:

```docaxioms-allow
{"set":"card.maxLines","template":45,"now":60}
```

2. Add a row to the decisions table: the id, what was asked, what the owner decided in the owner's words (for a row of yours: what was chosen, what was ruled out, and why), the status `active`, a link to that heading by its anchor, and in By `owner`, or `agent (<id>)` when you record it under the delegation `<id>` (a line for the mode takes `owner` only).

The example raises a cap above the template. Under balanced or delegated, a cap above the base's, or in a first onboarding above the template, is a floor that no decision lets through.

`onboard` compares the values. A setting that changes again needs a new confirmation. A row the base already had records only the lines its section held at the base, so a line added under it needs a new row; a note names the row and the line. Once the base has a usable profile, `check` also names each difference that is new since the base's profile and that no decision records: as a review aid under direct; under balanced or delegated it fails until a decision records it (under balanced, only a row of the owner). `onboard` reads what the repository says; it cannot tell who approved. (A6)

Once the base has a usable profile, `check` also names, as review aids, what weakens the checks since the base: a size budget raised, removed or exempting more; fewer of the base's documents covered by `reachable`, `entries` or `pathPrefixes`; a log of the base taken out of `log`; the documents folder the template is made for changed (`init.docs`, or the folder taken when it is not written); `core.dir` or `core.source` changed (except a source not set becoming docaxioms's own); the axioms' hash changed, whatever the version; another pinned copy changed while `core.version` stays the same (`update` moves it forward); a code extension removed, or the base's code now ignored. It names `history.base` written from `HEAD` or `@`, or set to a base other than the default `origin/main` that does not resolve in a repository with commits. It names an entry, a role file, an agent file, a file `init` renamed or a document `reachable` matches that is now left out by `ignore` or by `.gitignore`, or one of the base now made a log, and in one line any other Markdown file the checks newly do not read. What the base's own `.gitignore` files ignored is not counted; this machine's exclude files are not read, so write a folder to leave out into `.gitignore`. A first onboarding has no base profile, so what `init` wrote is no change: under direct only the hidden documents are compared, with the template, and `history.base` is read; under balanced or delegated the floors that compare settings compare with the template instead, the core's settings and the base's code are not compared (a core the profile sets still names its version), and hidden documents are only reported. A legitimate change, such as a folder moved or source retired, is named too: show it to the owner with the reason. Under balanced or delegated, most of these fail instead: they are the floors that "The profile" in `GUIDE.md` lists. In every mode, a current document of the base that the checks no longer read also fails, until it is read again, retired into history, or left out by an `ignore` line that a decision of the owner records (under balanced or delegated, not for a document that `reachable` matches); files in root folders that start with a dot are not compared, unless `reachable` matches them. (A6)

`onboard` also prints a governance report: each setting it compares that this batch changed against the base's profile, with `from` (the base's value) and `now` (a side where the setting is absent is left out); the core's changes, listed and not judged; the base's old decision rows this batch changed; and, when a setting other than the paths listed as gone and the core's version, commit, source and hashes changed or is not valid, the base's files this batch changed. It does not say whether a change is looser: read each one. In a first onboarding it lists the settings looser than the template instead; without a base, or without a usable base profile, it says what it could not tell. An added code extension only adds checks and is not listed. It does not fail, and its lines are not for a `docaxioms-allow` block. Show it to the owner. (A6)

## 8. Report to the owner

A pass shows that structure and settings are as expected. It does not show that what you moved is right. Give the owner the items below. Under balanced or delegated, give them on the acceptance sheet that "Accept a change" in `GUIDE.md` describes, at the end of this step once hooks are installed or refused: what was renamed on its line 1, what to check by sample on its line 2, what you did not move and what you deleted on its line 3, and what you were not sure of on its line 6, as a question with a default answer. (A6)

- The first line of `onboard`: what was renamed and where it is now.
- The lines of step 7 that still wait.
- What you did not move, and what you were not sure of.
- Each document the move deleted without retiring it, and why. In a first onboarding no check compares them; `git diff <the commit before init's> --no-renames --diff-filter=D --name-only -- '*.md'` lists every document gone from its path, the retired ones too.
- What to check by sample: the rules in `AGENTS.md` against the retired file, and the facts you wrote as current.

Then make the check run by itself: in the project's verify command and in CI; under balanced or delegated, CI runs `docaxioms check --require-base`, as "Accept a change" in `GUIDE.md` says. "Run the check" in the README of the docaxioms package says what each holds.

Git hooks can run it too, before each commit and push. `npx --no-install docaxioms hooks` writes `pre-commit` and `pre-push` into git's own hooks folder of the repository, which git does not track, and changes no git setting. Work trees of the repository that use that folder share the hooks; one whose `core.hooksPath` names another folder runs none of them. Each hook runs the check of the project folder the command was run for, and skips a work tree where that folder or its `docaxioms.json` is missing, or the folder leads out of the work tree. There is nothing to commit; in each new clone, run the command again.

- Under balanced or delegated, run it once the owner's row records the mode; before that it refuses.
- Under direct, ask the owner once, with yes as the default answer: "Install git hooks that run the check before each commit and push?" Run it only after a yes. After a no, install nothing; show the owner the local hook in "Run the check" instead.
- It never overwrites and turns no other hook on or off. Hooks it made for this project as it writes them count as installed. It changes nothing, prints `hooks not installed: this repository has its own hooks or hooks setting` and says why, when another `pre-commit` or `pre-push` is there (one project of a repository holds these hooks), `core.hooksPath` is set to any value, an empty one too, the folder is a link or not a folder, or a link in it leads to nothing. Under balanced or delegated, write that line and the reasons in line 3 of the acceptance sheet; under direct, in the log.
- A hook is a reminder on this machine, not a gate: `--no-verify` skips it, a failed check or no docaxioms for npx to find stops the commit or push, and npx may run a global or cached copy instead of the project's. (A0, A6)

Where your agent can run a command when a session starts and read what it prints, set it to run `npx --no-install docaxioms start` in the project's folder, then open a new session and see that it was given the report. docaxioms does not set this up. The entry's line stays for agents that cannot.

To audit what descriptions say, run `npx --no-install docaxioms garden` for the list, and follow `GARDEN.md`. (A6)
