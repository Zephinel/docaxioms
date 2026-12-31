# Checks

What `docaxioms check` looks at, and how to read what it prints. A key such as `history.base` is a key of [the profile](../core/GUIDE.md#the-profile). A check with nothing to look at passes. Some keys, such as `codeExtensions`, `pathPrefixes` and `commands`, say what to look at, so set them for your project: a new profile names no code and no commands.

## Read the output

Each check prints one line, with the [axioms](../core/AXIOMS.lock.md) that it follows from, and its findings below it:

| Mark | Meaning | Effect on the exit code |
|---|---|---|
| `ok` | Nothing found | None |
| `FAIL` | A gate found something | 1, or none with `--report` |
| `aid` | A review aid found something. Read it: the document can be right as it is | None, or 1 with `--strict-aids` |
| `note` | Nothing found, and something to know, mostly what was not compared | None |
| `part` | Nothing found, but some files could not be read | None |
| `ERR` | The check could not run, so its findings are not known | 1, also with `--report` |

A check is a **gate** when it tests the property itself and is precise. Otherwise it is an **aid**. In the tables, "aid / gate" is an aid under `direct` and a gate under `balanced` and `delegated`, unless the row says otherwise. These checks hold [the floors](../core/GUIDE.md#the-profile), and the ones whose name starts with "under balanced or delegated mode" compare nothing under `direct`.

**The base** is the earlier version that some checks compare with. [How docaxioms works](concepts.md#the-base) explains it. Without one they print a note.

## References

| Check | Level | What it finds |
|---|---|---|
| links and anchors resolve | gate | A Markdown link to a file or heading that is not there, that leads out of the repository, or that git ignores. A new file that is not committed yet counts as there. External addresses are not opened |
| anchors are unique in a document | gate | Two places with one name |
| decision numbers are unique, and every cited decision exists | gate | A number used twice, or cited in a document or in code without a row. Key: `decisions` |
| cited sections exist | gate | A numbered section or table row that code cites and the document does not have. Keys: `sections`, `codeExtensions` |
| documents named in code exist | gate | A path to a Markdown file, named in code, that is not there, if its folder holds other Markdown files. Key: `codeExtensions` |
| paths named in current documents exist | gate | A path in backticks, in a description or the stage card, that starts with one of `pathPrefixes` and is not there. Also a path of `gonePaths` that is back |
| paths named in documents and documents named in code are in a clean checkout | aid | A path that is there but that git ignores, such as a build output |
| commands named in current documents exist | gate | A command in backticks, in a description, that the script file, make file or list of `commands` does not define |

## Code and descriptions

| Check | Level | What it finds |
|---|---|---|
| pins are valid and code pins match the current source | gate | A pin that cannot be read, or whose code changed or moved |
| anchor pins match their passages | aid | A pinned passage that changed |
| anchor pins form no cycles | aid | Passages that pin one another in a circle |
| code and descriptions are wired: code extensions are set, and each description has a pin or a codeToDocs mapping | aid | A description without a pin or a mapping, or source files while `codeExtensions` is empty |
| code changed, but the documents mapped to it did not | aid | A mapped document to read again, or one that does not exist. Key: `codeToDocs` |
| gardening is due for a document after 10 commits that touch code, or for 3 or more codeToDocs mappings with changed code and findings | aid | That [an audit](../core/GARDEN.md) is due, or a `Garden:` line that cannot be read. Counting commits needs `log` and `codeExtensions` |
| current descriptions narrate past changes | aid | Phrases about the past that the project lists. Key: `evolutionary` |

## Decisions

| Check | Level | What it finds |
|---|---|---|
| a decision links, while active or partly superseded, to a passage outside history that mentions it | gate | A decision without a link to a passage that names it |
| a decision row of the base keeps what was asked and decided, and its status only moves forward | gate | An old row that was rewritten or deleted |
| a decision new since the base is named in the log | aid | A new decision that the log does not mention |
| a decision row's By cell is empty, owner or agent (\<id\>), within its table's header | aid | Another value in the By column |
| a decision the agent made names a decision of the owner, not itself | gate | An agent's row that names no row of the owner |
| under balanced or delegated mode, a decision says who made it, and the agent decides only under the owner's delegation | gate | A new or changed row that does not say who decided |
| under balanced or delegated mode, an active decision of the owner records the mode, and no other mode is recorded | gate | A mode that no decision of the owner records |
| a change that leaves balanced or delegated mode is decided by the owner in a new row that supersedes the delegation | gate | A mode that was left without a decision |

## Reading path and records

| Check | Level | What it finds |
|---|---|---|
| every current document is reachable from an entry point | gate | A document that `reachable` matches and no link from `entries` leads to |
| each current document that reachable does not cover is led to by an entry, or has a role of its own | aid | The same for a document that `reachable` does not match |
| the entry links to the axioms and the guide, and to each part of the guide once it links to one | aid | An `AGENTS.md` that leaves out a part |
| an import leads to a current file of the project; AGENTS.md imports none, the root CLAUDE.md only the entry and files still to retire, and another CLAUDE.md only an AGENTS.md | aid | An `@` import that should be a link, or that leads nowhere |
| the stage card stays within its size limits | gate | A stage card that is too long. The template sets 45 lines and 4000 characters. Key: `card` |
| documents with a size budget stay within it | gate | A document that is too long. The template gives each `AGENTS.md` and `CLAUDE.md` 100 lines and 6000 characters. Key: `budgets` |
| open research is linked from an open item, open items never link into history, and history files have banners | gate | Research that no open item uses, or an old document without its banner. Keys: `research`, `history` |
| a history file changes only in link targets, or grows by a dated erratum | gate | A record that was rewritten or deleted. Key: `history` |
| a log keeps its head and its earlier records, adding new ones after or before them | aid | An old log entry that was changed. Key: `log` |
| a current document of the base is still read, or retired into history, or left out by a decision of the owner | gate | A document that was deleted, or is no longer read. [Step 7 of the onboarding guide](onboarding.md#7-settings-looser-than-the-template) has the exceptions. Key: `history` |

## Settings and pinned rules

| Check | Level | What it finds |
|---|---|---|
| the profile has only known keys and valid values | gate | A misspelt key, or a value of the wrong type |
| core files are the pinned version | gate | A pinned file that was edited or is missing, another file in their folder, or another docaxioms version |
| the core version of the base is kept and does not go down, and under balanced or delegated mode it is set | aid / gate | A step back to an older version |
| the core's folder, source and axioms are kept, and a pinned copy changes only with the core version | aid / gate | Pinned rules that changed without an update |
| a difference from the template that is new since the base is recorded by a decision | aid / gate | A new difference from the template that no decision records |
| a size budget of the base is not raised or removed, and exempts nothing more | aid / gate | A size limit that was raised or removed, or that leaves out more |
| under balanced or delegated mode, no exemption is set or rewritten, and garden.exempt lists nothing more | aid / gate | A new value of `pathExempt`, `codeDocExempt` or `decisions.citeExempt`, or more in `garden.exempt` |
| what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept | aid / gate | Documents that the checks no longer cover |
| under balanced or delegated mode, the base's card, decisions, research and history settings are kept | aid / gate | A role that moved to another file |
| history.base names a base that resolves, not one counted from HEAD | aid / gate | A base counted from `HEAD`, or one other than `origin/main` that is not there. `--require-base` fails on any missing base |
| no protected document is hidden from the checks by ignore, .gitignore or log | aid / gate | An entry or other important document that is no longer read. An aid in every mode when the base has no profile yet |
| no other Markdown file newly goes unread, left out by ignore or git | aid | Another document that is no longer read |
| the code the base's checks read is still read: no code extension removed, none of it ignored | aid / gate | Code that the checks no longer read |
| a rule or check that the base's profile turned on is still in docaxioms.json | aid | A rule of `commands`, `sections` or `codeToDocs`, a phrase of `evolutionary`, or the value of `projectChecks` or `research.openUntil`, that was removed or rewritten, or that lets more through (more in `exempt` or `commands[].list`, or `research.openUntil` newly set on `research` of the base). Adding patterns to `codeToDocs`, phrases to `evolutionary`, or fewer exemptions or allowed commands is not listed |
| under balanced or delegated mode, a relaxation the agent records does not come in the change that edits what it lets through | aid / gate | A looser setting that the agent recorded, together with an edit that it lets through |

`--require-base` adds one more gate: every check that compares with a base had one.

Nothing here finds every loosened setting. The checks compare what the profile says. They do not see an edit inside the module that `projectChecks` names, or a change to a setting of your own (`x-…`). If a rule was rewritten, the aid prints the old rule, and you judge whether the new one covers less. `onboard` lists each setting that changed since the base, except added code extensions.

## JSON

`docaxioms check --json` prints a list with one object for each check. From a check of your own, `console.log` and `process.stdout.write` are redirected to stderr, so stdout holds only the list. Child processes must keep stdout clear.

| Field | What it holds |
|---|---|
| `name`, `axioms`, `level` | The check, the axioms and `gate` or `aid` |
| `findings` | Objects with a `code`, a `message` and, where there is one place, a `file` and mostly a `line` |
| `problems` | The messages of the findings alone |
| `notes`, `errors` | What was not compared, and why the check could not run |
| `checked` | How many things the check looked at. Not there for a check that could not run, or for a project's own |
| `missed` | Only there if files could not be read: which ones |

## Checks of your own

`projectChecks` in the profile names a module in the project. Its default export is a list of checks:

```js
export default [
  {
    name: "each service has a runbook",
    axioms: "A3",
    level: "aid", // or "gate", the default
    run: (project) => project.all
      .filter((file) => /^services\/[^/]+\/main\.py$/.test(file))
      .map((file) => file.replace("main.py", "RUNBOOK.md"))
      .filter((file) => !project.isFile(file))
      .map((file) => `${file} does not exist`),
  },
];
```

`run` returns a list of texts, one for each finding, or `{ problems, notes }` with two such lists, where `notes` can be left out. It can be asynchronous. Any other value is an error, so a check that returns nothing by mistake does not pass. The module runs with the rights of the person who runs the check.

Common fields and helpers on `project`:

| Member | What it provides |
|---|---|
| `root`, `profile` | Absolute project path, and the usable profile object |
| `all`, `currentDocs`, `code`, `agentFiles` | Repository-relative paths of all files that the checks read, the current Markdown documents, the files that `codeExtensions` names, and the agent files |
| `has(file)`, `isFile(file)`, `isFolder(file)` | Path existence and kind checks inside the repository |
| `read(file)` | Reads a repository file as UTF-8 text (cached) |
| `markdown(file)`, `links(file)`, `sections(file)` | For a document: the parsed Markdown, its links and images except those to other sites, and its sections with heading, anchor and text |
| `match(patterns)` | Builds a glob matcher from a pattern string or list of patterns |
