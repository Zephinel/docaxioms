# Guide

For whoever works in a project that uses docaxioms, a person or a model. The project's profile, `docaxioms.json` at its root, says where it keeps each thing named here. The files in this folder are copies of docaxioms, pinned: change them there, never here (A4).

Every rule here names the axioms it follows from, defined in [`AXIOMS.lock.md`](AXIOMS.lock.md): in brackets at the end of its paragraph or item, or in the **Why** column of a table.

## Before work

Read the axioms, then the stage card, then what the index leads to for the task. Leave history alone unless you trace why something was decided. Take every claim for what it is: a record, a norm, a description or a plan (A3, M1).

## Which document owns what

Each fact is kept by hand in one document, its owner; other documents link to it instead of repeating it. After a change, find the row for what changed, and update the documents that row names, in the order given (M3).

- **What changed**: the kind of change that just happened.
- **Update**: the document that owns that fact. Where a row names two, update them in that order.
- **What to write**: what the change looks like in that document.
- **Why**: the axioms the row follows from.

Documents are named here by their role. The profile says which file plays each role in a project.

- **Decisions**: a table of what the owner decided, one row per decision. A row's **landing** is a link to the **passage**, the part of a document, that now says what was decided.
- **Description**: a document that says what the software does now.
- **Log**: dated entries of finished steps. **Plan**: the open items, what is still to be done. **Research folder**: notes for an open item.
- **History**: documents that no longer describe the present, kept as records. **Stage card**: a short page that says what is active and what comes next.

| What changed | Update | What to write | Why |
|---|---|---|---|
| The owner decided something | 1. The passage it changes<br>2. The decisions | In the passage: what is now so, with the decision's id. In the decisions: a new row with the id, what was asked, what was decided in the owner's words, its status, and its landing. Record only what the owner decided. | A0 |
| A decision is overturned | The old decision's row | Set its status to `superseded by <id>` or `partly superseded (<what> by <id>)`. Leave the rest of the old row as it is, except a landing link whose passage moved or is gone (as for a withdrawal). | A5 |
| The owner withdrew a decision, and none replaces it | 1. The passage it changed<br>2. The old decision's row | In the passage: what is so now. In the row: status `withdrawn (<when, why>)`, and leave the rest as it is; if the passage its landing links to moved, change the link target, and if it is gone, write `-`. Never delete a row or reuse its id. A row with no status column stays as it is: record the withdrawal as a new row. | A0, A5, A8 |
| How something behaves | The one description of it | Change it in the same task as the behaviour. Say what is true now. If the passage must mention past behaviour, mark that part as a record; better, leave past changes to the decisions or history. | A2, A3, M1 |
| A limit became known | The document of limits, or the design | The limit, written there and not in the plan: the plan holds only what is still to be done. | M1 |
| A step is finished | The log | One short entry under the date: what was run, and what was not. | A1 |
| Something is to be done | The plan | One item, which links to its research. | M1 |
| Research starts for an open item | 1. The research folder<br>2. The plan | A note with `Status: open (<item>)` under its title, and in its open item a link to that note itself. A link to the folder does not count. | M4 |
| An item is done or dropped | 1. The plan<br>2. Its research | Delete the item. Move what is still true to the document that owns it. Move the research to history. | M3, A5 |
| What is active or next | The stage card | Rewrite it, short. Leave out commit ids, counts and ranges: another document owns them. | A3, A4 |

## Retire a document

When it stops describing the present: move what is still true to its owner, move the file to history, put the banner under its title with where the present is described, and fix what pointed at it. Look at who cites it first: an old document can still be the authority. After that it is a record: only a link target may change, and an erratum with its date may be added at its end (A5).

## Code pins, review aids, and gardening

- **Code pins**: where a description depends on a specific source slice, anchor it with an invisible comment `<!-- pin: path/to/file#Lstart-Lend@hash -->` (or `<!-- pin: path/to/file@hash -->` for a whole file; paths resolve from the repository root unless prefixed with `./` or `../`). Any mismatch fails the gate, including shifted lines: if an identical hash exists at a unique new line range, the gate names the move and `docaxioms pin --relocate` updates only the line numbers without altering hashes. When pinned content itself changes, review the passage against the code and refresh explicitly with `docaxioms pin --write --file <doc>` (or `--pin <doc:line>`), which prints the newly covered lines for verification. A pin is a comment as HTML reads it: one that is never closed fails, and one inside an element whose content is read as text, such as a script, is not read (A2, A6, A7).
- **Review aids**: checks at level `aid` (such as `codeToDocs` reminders and opt-in evolutionary phrasing hints) report findings and counts without failing the gate. Measure their signal on the project before promoting any rule to a gate (A6, A7, M2).
- **Notes**: when a check, gate or aid, cannot compare as configured (for instance, a missing comparison base), it prints a note stating what it did not compare, and shows `note` instead of `ok`. A note is not a finding and does not fail; read it, because a check with a note held less than its name says (A6).
- **Periodic gardening**: mechanical checks do not prove that prose matches behaviour. Run `docaxioms garden` and follow [`GARDEN.md`](GARDEN.md) for a read-only audit of current descriptions and the stage card (A0, A1, A6).

## Accept a change

- The check passes: `docaxioms check`, on every documentation commit and before a push. Where code and its documentation are separate commits, it is the pair that must pass.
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
