# Guide

For whoever works in a project that uses docaxioms, a person or a model. The project's profile, `docaxioms.json` at its root, says where it keeps each thing named here. The files in this folder are copies of docaxioms, pinned: change them there, never here (A4).

Every rule here names the axioms it follows from, defined in [`AXIOMS.lock.md`](AXIOMS.lock.md): in brackets at the end of its paragraph or item, or in the **Why** column of a table.

## Before work

Read the axioms, then the stage card, then what the index leads to for the task. Leave history alone unless you trace why something was decided. Take every claim for what it is: a record, a norm, a description or a plan (A3, M1).

Read the mode, the profile's `autonomy`, and under balanced or delegated the passage of the decision that records it: it may hold a line on what the owner knows. Explain a choice in general concepts of architecture, without assuming that the reader knows the stack (A0, A3).

Before you change anything, look at what the task reaches: the open item and its research, the descriptions that pin or map the code it changes, and the stage card's items not verified. Check what the task reaches, not the whole project each time (A1, A3, M2).

## Which document owns what

Each fact is kept by hand in one document, its owner; other documents link to it instead of repeating it. After a change, find the row for what changed, and update the documents that row names, in the order given (M3).

- **What changed**: the kind of change that just happened.
- **Update**: the document that owns that fact. Where a row names two, update them in that order.
- **What to write**: what the change looks like in that document.
- **Why**: the axioms the row follows from.

Documents are named here by their role. The profile says which file plays each role in a project.

- **Decisions**: a table of what was decided, one row per decision: by the owner, or under balanced or delegated mode by the agent acting under the owner's delegation. A row's **landing** is a link to the **passage**, the part of a document, that now says what was decided. Its optional sixth column, **By**, says who decided: empty or `owner` for the owner, `agent (<id>)` for the agent under the owner's delegation `<id>`. It records who decided, not who wrote: what the owner decided aloud and the agent wrote down is `owner`.
- **Description**: a document that says what the software does now.
- **Log**: dated entries of finished steps. **Plan**: the open items, what is still to be done. **Research folder**: notes for an open item.
- **History**: documents that no longer describe the present, kept as records. **Stage card**: a short page that says what is active and what comes next.

**Who decides** depends on the mode, `autonomy` in the profile:

- **direct**, the default: the owner decides; the agent helps.
- **balanced**: the owner decides architecture; the agent asks first. A choice is architectural when undoing it means rewriting across modules, migrating stored data, changing a contract with the outside or between modules, replacing the core runtime, framework or build chain, adding or replacing a production runtime dependency, changing the target platform or the lowest system supported, or overturning a decision of the owner; small changes count by their sum. Within a direction the owner approved, the agent decides the conventions that bind later sessions.
- **delegated**: the agent decides technical matters within the owner's delegation.

In every mode these go back to the owner, in plain words and with a default answer: product intent and the user interface; where data is kept, whether it can be lost, exported or deleted; network, privacy, accounts, payment, releasing to others, and what cannot be undone; licences and outside liability; governance: the axioms, this guide, the mode, the delegation and the floors. The test is whether it would make something the owner told users untrue. Ask once for a direction and its scope, then work within it: one recommendation and at most three real alternatives, in concepts the owner knows. An answer the owner did not understand is not consent. Keeping documents current without loosening a check is everyone's work and needs nobody's decision; loosening a check, or turning a constraint implied by an old document into a decision, is the owner's (A0, M1).

| What changed | Update | What to write | Why |
|---|---|---|---|
| The owner decided something | 1. The passage it changes<br>2. The decisions | In the passage: what is now so, with the decision's id. In the decisions: a new row with the id, what was asked, what was decided in the owner's words, its status, and its landing; outside direct, `owner` in By. Record as the owner's only what the owner decided. | A0 |
| The agent decided under the delegation | 1. The passage it changes<br>2. The decisions | As for the owner, with `agent (<id>)` in By, `<id>` the owner's delegation in force. Only a technical decision that binds later sessions and ruled out a reasonable alternative: what was chosen, what was ruled out, and why. A choice local to one place gets no row. | A0, M1 |
| The owner chose balanced or delegated, or left it | 1. A current document an entry leads to<br>2. The decisions | To enter: under a heading, the reason, the decision's id and, in a `docaxioms-allow` block, the line `{"set":"autonomy","now":"balanced"}` (or `"delegated"`); a row with `owner` in By that links that heading. One active row records the mode. To change or leave it: a new such row, and the old one `superseded by <id>`. The agent's earlier rows stay as records; looser settings recorded under them wait for the owner again. | A0, A5 |
| A decision is overturned | The old decision's row | Set its status to `superseded by <id>` or `partly superseded (<what> by <id>)`. Leave the rest of the old row as it is, except a landing link whose passage moved or is gone (as for a withdrawal). | A5 |
| The owner withdrew a decision, and none replaces it | 1. The passage it changed<br>2. The old decision's row | In the passage: what is so now. In the row: status `withdrawn (<when, why>)`, and leave the rest as it is; if the passage its landing links to moved, change the link target, and if it is gone, write `-`. Never delete a row or reuse its id. A row with no status column stays as it is: record the withdrawal as a new row. | A0, A5, A8 |
| How something behaves | The one description of it | Change it in the same task as the behaviour. Say what is true now. If the passage must mention past behaviour, mark that part as a record; better, leave past changes to the decisions or history. | A2, A3, M1 |
| A limit became known | The document of limits, or the design | The limit, written there and not in the plan: the plan holds only what is still to be done. | M1 |
| A step is finished | The log | One short entry under the date: what was run, and what was not; the id of each decision made in it. | A1, A2 |
| Something is to be done | The plan | One item, which links to its research. | M1 |
| Research starts for an open item | 1. The research folder<br>2. The plan | A note with `Status: open (<item>)` under its title, and in its open item a link to that note itself. A link to the folder does not count. | M4 |
| An item is delivered to the owner | 1. The stage card<br>2. The plan | Under not verified, what the owner is to try. In the plan, end the item with `(delivered <date>)`; keep the item and its research. Under direct, when the owner runs it and accepts at once, go straight to the next row. | A1, A6 |
| The owner accepted an item, or it is dropped | 1. The plan<br>2. Its research<br>3. The stage card<br>4. The log | Delete the item. Move what is still true to the document that owns it. Move the research to history. Clear what waited under not verified. In the log: accepted by the owner. Silence, or a new request, is not acceptance: when two or three items wait, ask once. | M3, A5, A6 |
| The owner says a delivered item is wrong | By its cause | A bug: no decision; fix it, check the description and add a test, or first make the description say what it does and add an item to fix it. Intent the item missed: a new row of the owner, a conflicting row of the agent superseded. A requirement overturned: a new row of the owner, the old one superseded, the description rewritten. | A0, A1, A5 |
| What is active or next | The stage card | Rewrite it, short. Leave out commit ids, counts and ranges: another document owns them. | A3, A4 |

## Retire a document

When it stops describing the present: move what is still true to its owner, move the file to history, put the banner under its title with where the present is described, and fix what pointed at it. Look at who cites it first: an old document can still be the authority. After that it is a record: only a link target may change, and an erratum with its date may be added at its end (A5).

## Code pins, review aids, and gardening

- **Code pins**: where a description depends on a specific source slice, anchor it with an invisible comment `<!-- pin: path/to/file#Lstart-Lend@hash -->` (or `<!-- pin: path/to/file@hash -->` for a whole file; paths resolve from the repository root unless prefixed with `./` or `../`). Any mismatch fails the gate, including shifted lines: if an identical hash exists at a unique new line range, the gate names the move and `docaxioms pin --relocate` updates only the line numbers without altering hashes. When pinned content itself changes, review the passage against the code and refresh explicitly with `docaxioms pin --write --file <doc>` (or `--pin <doc:line>`), which prints the newly covered lines for verification. A pin is a comment as HTML reads it: one that is never closed fails, and one inside an element whose content is read as text, such as a script, is not read (A2, A6, A7).
- **Review aids**: checks at level `aid` (such as `codeToDocs` reminders and opt-in evolutionary phrasing hints) report findings and counts without failing the gate. Measure their signal on the project before promoting any rule to a gate (A6, A7, M2).
- **Notes**: when a check, gate or aid, cannot compare as configured (for instance, a missing comparison base), it prints a note stating what it did not compare, and shows `note` instead of `ok`. A note is not a finding and does not fail; read it, because a check with a note held less than its name says (A6).
- **Periodic gardening**: mechanical checks do not prove that prose matches behaviour. Run `docaxioms garden` and follow [`GARDEN.md`](GARDEN.md) for a read-only audit of current descriptions and the stage card. It is due after 10 commits that touch code since the log's latest `Garden:` line, or when a check names 3 or more `codeToDocs` mappings. Under direct the owner runs it, or has the agent run it; under balanced or delegated the agent runs it in a new read-only session and says so. A finished audit, not the listing alone, gets its `Garden:` line in the log (A0, A1, A6).

## Accept a change

- The check passes: `docaxioms check`, on every documentation commit and before a push. Where code and its documentation are separate commits, it is the pair that must pass. Run it from the project's verify command, in continuous integration and as the entry says; hooks may run it too.
- Before you deliver: every document the change reached says what is true now, including the stage card, the plan and the log; the log says what was run and what was not; each pin on changed code was reviewed against it (A1, A2, M3).
- Copies of docaxioms are compared byte for byte. In a project's own documents, CRLF and LF line endings read the same: changing only them changes no record and no size (A4, A5).
- What changed was read against its owner. No check holds that a description is right, that a decision was really the owner's, or that a landing says the right thing (A6).
- A link inside the repository points to a file or folder that exists. It is read from its own document's folder, or from the repository root when it starts with `/`. A target starting with `//`, or with a scheme of two or more characters, is an external address and is not checked as a link; a relative path with `:` in its first part starts with `./`. A decision's landing is a document (A2, A4, A6).
- An anchor is a heading's, or the name of an `<a id>` or `<a name>`; other tags give none. One in a heading or in a paragraph with text names that heading's section or that block. One on its own names the next block with something to see, past other anchors and comments and inside the same list item or quote; when that block is a heading, its section. Within a document, a name, read without case, names one place (A2, A4).
- From the entry point, a reader finds what the software does now without opening research or history (A3).
- Entry documents stay concise routing maps: put detail in dedicated documents and link to them (M4).

When an item closes, look through the documents it touched for what is false, broken, said twice, or finished. Verify each finding against the code before you change anything (A0, A1).

## A new rule or check

Name the axioms it follows from. Make it a failing check (`gate`) only when what it evaluates is the property itself and it is precise; otherwise start it as a review aid (`aid`) and count what it reports on the real project first. Give it its own seeded fault: a check that was never seen to fail proves nothing (A6, A7, M2).

## The profile

Every key is optional, and a check with nothing to look at passes. An unknown key, or a value of the wrong type, fails the profile check, so that a typo cannot switch a check off unnoticed. That setting is then ignored, and the other checks still run. A project's own keys, read by its project checks, start with `x-` (A6).

| Key | What it says |
|---|---|
| `autonomy` | The mode: `direct` (the default), `balanced` or `delegated`. Outside direct it takes effect once a decision of the owner records it |
| `core` | `dir`, `source`, `version`, `commit`, `files` (name to hash): written by docaxioms, not by hand |
| `init` | Written when the project was set up, not by hand: the documents folder, and each file renamed to make room, with its new name |
| `entries`, `reachable` | Where readers enter; the pattern of documents that must be reachable from there |
| `codeExtensions`, `ignore` | What is code; folders to leave out |
| `decisions` | `file`, `id` (the prefix, such as `ADR-`), `landedSection` (the heading from which rows have a status and a landing; none: all), `citeExempt` |
| `log` | Dated log file(s) of finished steps, each a file or a glob, and the name of a file that is there means that file only (K1 records; excluded from K3 description checks and gardening) |
| `sections` | Citations of numbered sections in code: `cite`, `files`, `document`, `rowTables` |
| `pathPrefixes`, `pathExempt`, `gonePaths` | Paths named in documents that must exist; documents that may name other projects' paths; paths named as gone, which must stay gone |
| `codeDocExempt` | Code that may name documents that are not there |
| `commands` | Documented command checks on descriptions: `{ prefix, jsonFile, key }` or `{ prefix, makefile }` or `{ prefix, list }`, with optional `exempt`. Only inline code that starts with the prefix, as a whole word, is checked. The command is the first word after the prefix that does not start with `-`, so write an option that takes a value as one word, such as `--name=value` |
| `research` | `dir`, `items` (the document that lists open items), `openUntil` (the exact heading line where open items end, such as `## Done`) |
| `history` | `dir`, `banner`, `erratum` (the heading of an erratum, before its date), `base` (the branch to compare with) |
| `card` | `file`, `maxLines`, `maxChars` |
| `budgets` | Size limits for entry or current documents: `[{ files, maxLines, maxChars, exempt }]` |
| `codeToDocs` | Review aid mapping code globs to current documents: `[{ code, docs, base }]` (M2) |
| `evolutionary` | Opt-in review aid flagging unmarked past-tense transition phrases in descriptions: `{ phrases, exempt }` (M2) |
| `garden` | Gardening scope options: `{ exempt }` |
| `projectChecks` | A module whose default export is a list of `{ name, axioms, level?, run(project) }`: what only this project can check |

A setting looser than the template needs the owner's confirmation: under a heading of a current document an entry leads to, the reason, the decision's id, and the setting's line copied into a `docaxioms-allow` block, then an active row that links that heading. A changed value is confirmed again; tightening it to no looser than the template needs none. Under direct, a line not confirmed is reported and does not fail. Under balanced or delegated, once the base has a profile, a difference from the template that is new since the base fails until a decision records it, also a value tightened but still looser than the template; a line pending at the base is reported, not failed. Under balanced, only a row with `owner` in By confirms; under delegated, also a row of the agent while its delegation is in force and the setting is no floor. A row the base already had confirms only the lines its section held at the base. `owner` in By is a claim, not a proof (A0, A6, A8).

Under balanced or delegated, these floors hold whatever is confirmed, compared with the base: one active row of the owner records the mode, and none another; the size caps of the stage card and the agent files are not raised or removed, and no budget exempts more; no exemption pattern is set or rewritten, and `garden.exempt` lists nothing more; the card, decisions, research and history settings and `init.docs` are kept, and what `entries`, `reachable`, `pathPrefixes` and `log` cover does not shrink; `history.base` resolves and is not counted from `HEAD`; no protected document is hidden from the checks; the core's folder, source and axioms are kept, its version is set and does not go down; no code extension is removed and no code the base read is ignored. A looser setting the agent records does not come in the change that edits what it lets through. To loosen a floor, the owner leaves the mode in that change and confirms it as under direct. So these modes need the project in version control with a base to compare with; without a remote, nothing stops a change made on one machine, and the owner reads the diff. Under direct, the same weakenings are reported (A4, A5, A6).
