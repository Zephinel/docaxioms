# Guide

For whoever works in a project that uses docaxioms, a person or a model. The project's profile, `docaxioms.json` at its root, says where it keeps each thing named here. The files in this folder are copies of docaxioms, pinned: change them there, never here (A4).

Every rule here names the axioms it follows from, defined in [`AXIOMS.lock.md`](AXIOMS.lock.md): in brackets at the end of its paragraph or item, or in the **Why** column of a table.

## Before work

Read the axioms, then the stage card, then what the index leads to for the task. Leave history alone unless you trace why something was decided. Take every claim for what it is: a record, a norm, a description or a plan (A3, M1).

At the start of a session, run `docaxioms start`, unless you were already given its report. It changes nothing. It prints uncommitted changes, the stage card, the paused and delivered items of the plan, and what `docaxioms impact` finds. Settle uncommitted changes before anything else: read them, and look in the plan, the stage card, the log and the latest commits for what they belong to. Go on with them only when the owner asks you to, or when your task is to resume a paused item and what that item says accounts for all of them; a file it names may have been changed again since. Leave what is not accounted for as it is and ask the owner: another session may still be writing it, and version control cannot show that. Work that does not touch them can go on. Do not describe them as finished behaviour. Never discard, stash or commit them, or run a command again, on a guess; discarding them is the owner's to decide in every mode. Once you take them over, bring the description, the plan, the stage card and the log to the same point, and leave what was not run as not run (A0, A1, A6, A7).

Read the profile's `autonomy`, and under balanced or delegated the passage of the decision that records it: it may hold a line on what the owner knows. Explain a choice in general concepts of architecture, without assuming that the reader knows the stack (A0, A3).

Before you change anything, look at what the task reaches: the open item and its research, the descriptions that pin or map the code it changes, and the stage card's items not verified. Check what the task reaches, not the whole project each time (A1, A3, M2).

## Which document owns what

Each fact is kept by hand in one document, the one that owns it; other documents link to it instead of repeating it. After a change, find the row for what changed, and update the documents that row names, in the order given (M3).

- **What changed**: the kind of change that just happened.
- **Update**: the document that owns that fact. Where a row names two, update them in that order.
- **What to write**: what the change looks like in that document.
- **Why**: the axioms the row follows from.

Documents are named here by their role. The profile says which file plays each role in a project.

- **Decisions**: a table of what was decided, one row per decision: by the owner, or under balanced or delegated mode by the agent acting under the owner's delegation. A row's **landing** is a link to the **passage**, the part of a document, that now says what was decided. Its sixth column, **By**, which a project adds to the header before it leaves direct, says who decided: an empty cell or `owner`, in any case, is read as the owner, `agent (<id>)` as the agent under the owner's delegation `<id>`. It records who decided, not who wrote: what the owner decided aloud and the agent wrote down is `owner`.
- **Description**: a document that says what the software does now.
- **Log**: dated entries of finished steps. **Plan**: the open items, what is still to be done. **Research folder**: notes for an open item.
- **History**: documents that no longer describe the present, kept as records. **Stage card**: a short page that says what is active and what comes next.

**Who decides** depends on the mode, `autonomy` in the profile:

- **direct**, the default: the owner decides; the agent helps.
- **balanced**: the owner decides architecture, and the agent asks before such a choice. Within a direction the owner approved, the agent decides the conventions that bind later sessions. Judge whether a choice is architectural by what undoing it would take; small changes count by their sum:
  - rewriting across modules, or migrating stored data;
  - changing a contract with the outside or between modules;
  - replacing the core runtime, framework or build chain, or adding or replacing a production runtime dependency;
  - changing the target platform or the lowest system supported;
  - overturning a decision of the owner.
- **delegated**: the agent decides technical matters within the owner's delegation.

In every mode these go back to the owner, in plain words and with a default answer: product intent, the user interface and the experience; where data is kept, whether it can be lost, exported or deleted; network, privacy, accounts, payment, releasing to others, and what cannot be undone; licences and outside liability; governance: the axioms, this guide, the mode, the delegation and the floors ([The profile](#the-profile) lists the floors). The test is whether it would make something the owner told users untrue. In the change where balanced or delegated mode takes effect, `docaxioms onboard` prints these questions once, as the entry asks them; without a base it cannot tell that change, and only notes where they are.

Ask once for a direction and its scope, then work within it: one recommendation and at most three real alternatives, in concepts the owner knows. An answer the owner did not understand is not consent (A0).

Keeping documents current without loosening a check needs nobody's decision, and no round of acceptance of its own. A constraint implied by an old document is never dropped as upkeep; outside delegated, only the owner turns it into a decision. A setting looser than the template is confirmed under direct and balanced by the owner, under delegated also by the agent within its delegation, never past a floor (A0, M1).

**The base** is the latest common ancestor of the current work and what `history.base` names; a **change** is all that differs from it, over any number of commits.

**Who is recorded**: the By rules hold when the base's mode or the current one is balanced or delegated, also in the change that leaves one. Then each row the change adds or edits writes `owner` or `agent (<id>)` out, as an empty cell does not; `<id>` is the owner's delegation in force for the current mode, so a change that returns to direct writes `owner` in every row it adds. A row of the base whose status or landing alone changes keeps its By, `agent (<id>)` too. In every mode, an `agent (<id>)` whose `<id>` is missing, is the row itself, or is not a row of the owner is reported (A0, A5).

| What changed | Update | What to write | Why |
|---|---|---|---|
| The owner decided something | 1. The passage it changes<br>2. The decisions | In the passage: what is now so, with the decision's id. In the decisions: a new row with the id, what was asked, what was decided in the owner's words, its status, its landing, and `owner` in By while the By rules hold. Record as the owner's only what the owner decided. | A0 |
| The agent decided under the delegation | 1. The passage it changes<br>2. The decisions | As for the owner, with `agent (<id>)` in By. Only a technical decision that binds later sessions and ruled out a reasonable alternative: what was chosen, what was ruled out, and why. A choice local to one place gets no row. Under balanced, its landing is not a section that holds a `docaxioms-allow` block. | A0, M1 |
| The owner chose balanced or delegated, or left it | 1. A current document an entry leads to<br>2. The decisions | To enter balanced or delegated, or move between them:<br> under a heading, the reason, the decision's id and, in a `docaxioms-allow` block, the line for the mode, `{"set":"autonomy","now":"balanced"}` or `{"set":"autonomy","now":"delegated"}`; a row with `owner` in By that links that heading; the earlier mode's row, if there is one, `superseded by <id>`. One active row records the mode.<br>To leave for direct: a new row with `owner` in By that lands in a passage saying why and naming its id, and the mode's row superseded by it; no line.<br>The value counts at once: the check fails until its row is there, and until then the agent decides nothing under it, confirms no looser setting and installs no hooks.<br>The agent's earlier rows stay as records; looser settings they confirmed are pending again, reported and not failed, as expected. | A0, A5 |
| A decision is overturned | The old decision's row | Set its status to `superseded by <id>` or `partly superseded (<what> by <id>)`. While the By rules hold, `<id>` is a row this change adds, and a row of the owner is superseded only by a row with `owner` in By. Leave the rest of the old row as it is; if the passage its landing links to moved, change the link target. A row wholly superseded whose passage is gone may write `-`; a row partly superseded keeps a landing whose passage names its id. A row from before `decisions.landedSection`, or an old decision in a file `log` lists, stays as it is: see the last sentence of the next row. | A5 |
| The owner withdrew a decision, and none replaces it | 1. The passage it changed<br>2. The old decision's row | In the passage: what is so now. In the row: status `withdrawn (<when, why>)`; while the By rules hold, `withdrawn (<when>, by owner: <why>)`, and a row of the agent is withdrawn only while its delegation is in force, else superseded by a new row. Leave the rest as it is; if the passage its landing links to moved, change the link target, and if it is gone, write `-`. Never delete a row or reuse its id. A row from before `decisions.landedSection`, and an old decision in a file `log` lists, stay as they are, whatever status they show: a new row names the old decision and says what holds now; in a file `log` lists, also add a dated line at its end. | A0, A5, A8 |
| How something behaves | The one description of it | Change it in the same task as the behaviour. Say what is true now. If the passage must mention past behaviour, mark that part as a record; better, leave past changes to the decisions or history. | A2, A3, M1 |
| A limit became known | The document of limits, or the design | The limit, written there and not in the plan: the plan holds only what is still to be done. | M1 |
| A step is finished | The log | One short entry for each step, under a heading of its own with its date, `## YYYY-MM-DD`, after the others, or before them in a log that keeps its newest first: what was run, and what was not; the id of each decision made in it. | A1, A2 |
| Something is to be done | The plan | One item, which links to its research. | M1 |
| You stop before an item is done | The plan | End the item with `(paused <date>)`, the date as YYYY-MM-DD, and say in it what is left, which files hold changes not committed and how far they got; where there is no item, add one. Take the mark away when work on it goes on, and put `(delivered <date>)`, the date written the same way, in its place when it is delivered. The mark must end a paragraph or a heading; `docaxioms start` does not find it in a table cell. | A1, A6 |
| Research starts for an open item | 1. The research folder<br>2. The plan | A note with `Status: open (<item>)` under its title, and in its open item a link to that note itself. A link to the folder does not count. | M4 |
| An item is delivered to the owner | 1. The stage card<br>2. The plan | Under Not verified: what was verified, what was not run, and what the owner is to try. In the plan, end the item with `(delivered <date>)`; keep the item and its research. Under direct, an item the owner runs and accepts at once, or one the agent verified itself, goes straight to the next row. Under balanced or delegated, give the [acceptance sheet](#accept-a-change). Upkeep of documents is not delivered. | A0, A1, A6 |
| An item is accepted or dropped | 1. The plan<br>2. Its research<br>3. The stage card<br>4. The log | Delete the item. Move what is still true to the document that owns it. Move its research to history only when no other open item still uses it. Clear its lines under Not verified. In the log: accepted by the owner, verified by the agent under direct, or dropped and why. Silence, or a new request, is not acceptance: when two or three items wait, ask once. | M3, A5, A6 |
| The owner says a delivered item is wrong | By its cause | A bug: no decision; fix it, check the description and add a test, or first make the description say what it does and add an item to fix it. Intent the item missed: a new row of the owner, a conflicting row of the agent superseded. A requirement overturned: a new row of the owner, the old one superseded, the description rewritten. | A0, A1, A5 |
| What is active or next | The stage card | Rewrite it, short. Leave out commit ids, counts and ranges: another document owns them. | A3, A4 |

## Retire a document

When it stops describing the present: move what is still true to the document that owns it, move the file to history, put the banner under its title with where the present is described, and fix what pointed at it. `docaxioms retire` previews the move, lists what a person has to settle first, and writes only with the digest its preview printed. Look at who cites it first: an old document can still be the authority. After that it is a record: only a link target may change, also in the other cells of old decision rows, and an erratum with its date may be added at its end (A5).

## Code pins, review aids, and gardening

- **Code pins**: where a description depends on a specific source slice, anchor it with an invisible comment `<!-- pin: path/to/file#Lstart-Lend@hash -->` (or `<!-- pin: path/to/file@hash -->` for a whole file; paths resolve from the repository root unless prefixed with `./` or `../`). Any mismatch fails the gate, including shifted lines: if an identical hash exists at a unique new line range, the gate names the move and `docaxioms pin --relocate` updates only the line numbers without altering hashes. When pinned content itself changes, review the passage against the code and refresh that pin with `docaxioms pin --write --pin <doc>:<line>`, or with `--file <doc>` once you have reviewed every pin it would refresh; it prints the newly covered lines for verification. A pin is a comment as HTML reads it: one that is never closed fails, and one inside an element whose content is read as text, such as a script, is not read (A2, A6, A7).
- **Anchor pins**: where a passage restates or depends on what another passage says, pin that other passage, in a current document, by its anchor. Write `<!-- pin: docs/x.md#anchor -->` on a line of its own between paragraphs, read both passages, and let `docaxioms pin --write --pin <doc>:<line>` fill in the hash: `<!-- pin: docs/x.md#anchor@v1:hash -->`. A heading's anchor covers its section with the subsections; an `<a id>` or `<a name>` covers what it names. The hash is of the text written there. The section's own heading, tags that only name a place, pins, and where links lead are left out, so changing only those leaves the hash as it is; an address shown as text counts. When renaming a heading changes its own anchor, a pin that uses that anchor needs the new one. A pin that cannot be read or has no hash, whose document or anchor is missing, whose anchor names two places, or whose passage is empty, fails the gate. A hash that no longer matches is a review aid: the pinned passage changed, which does not say that yours is wrong. Read the two, correct yours if needed, then refresh the pin with `--pin <doc>:<line>`, or with `--file <doc>` once you have reviewed every pin it would refresh. Your pin waits while a pin upstream of it is unsettled (changed, moved, without a hash or broken), also through several passages; for a named block, pins in its section's own text can count too. A waiting pin that the command would otherwise write is left alone: the command writes the others, names what to settle first and exits 1, unless it settles that too. Pins in a cycle do not wait for one another, only for what is upstream of the cycle. `docaxioms impact` lists what to review, from the source down. Used alone, `pin --write --all` fills in only pins that have no hash; with `--file` or `--pin`, the pins these name are refreshed too (A2, A6, A7). `#L10` is always a line. Where a link is enough, link and do not pin (A2, A6, A7, M3).
- **After a change**: run `docaxioms impact`. For decision changes, for other documents to update and for who decides, follow [Which document owns what](#which-document-owns-what). Under "Settle first", run `docaxioms pin --relocate` for moved pins and fix the pins listed under "By hand", then run `docaxioms impact` again. Read each passage under "Review now" against what it depends on, a cycle as one, and fix only what the change made untrue. Before you refresh a code pin, check that its line range still covers the code that the passage describes, and correct the range if not. Refresh each reviewed pin, also when the text stays. With `--pin`, give the line where the pin comment is now; if several pins share that line, review them all first. Run `docaxioms impact` again, until no moved or broken pin and nothing under "Review now" is left. Apart from fixes under "Settle first" and what the part linked above requires, edit in this review only passages under "Review now". Do not reformat, and keep no list of what you reviewed. Keep code, passages and pins in one change, accepted together (A0, A2, A6, A7).
- **Review aids**: checks at level `aid` (such as `codeToDocs` reminders and opt-in evolutionary phrasing hints) report findings and counts without failing the gate. Measure their signal on the project before promoting any rule to a gate (A6, A7, M2).
- **Notes**: when a check, gate or aid, cannot compare as configured (for instance, a missing comparison base), it prints a note stating what it did not compare, and shows `note` instead of `ok`. A note is not a finding and does not fail; read it, because a check with a note held less than its name says (A6).
- **Periodic gardening**: mechanical checks do not prove that prose matches behaviour. Run `docaxioms garden` and follow [`GARDEN.md`](GARDEN.md) for a read-only audit of current descriptions and the stage card. When it is due, who runs it, and its `Garden:` line in the log are in that page (A0, A1, A6).

## Accept a change

- The check passes: `docaxioms check`, on every documentation commit and before a push. Where code and its documentation are separate commits, it is the pair that must pass. Run it from the project's verify command, in continuous integration and as the entry says; hooks may run it too. Under balanced or delegated, continuous integration runs `docaxioms check --require-base`: when the base cannot be read, plain `check` notes each comparison it could not make and does not fail on it, so a change that leaves a mode or weakens a floor compared with the base can pass it.
- Before you deliver: every document the change reached says what is true now, including the stage card, the plan and the log; the log says what was run and what was not; each pin on changed code was reviewed against it (A1, A2, M3).
- Copies of docaxioms are compared byte for byte. In a project's own documents, CRLF and LF line endings read the same: changing only them changes no record and no size (A4, A5).
- What changed was read against the document that owns it. No check holds that a description is right, that a decision was really the owner's, or that a landing says the right thing (A6).
- A link inside the repository points to a file or folder that exists, in a clean checkout too. The check accepts new files that version control does not ignore. It is read from its own document's folder, or from the repository root when it starts with `/`. A target starting with `//`, or with a scheme of two or more characters, is an external address and is not checked as a link; a relative path with `:` in its first part starts with `./`. A decision's landing is a document (A2, A4, A6).
- An anchor is a heading's, or the name of an `<a id>` or `<a name>`; other tags give none. One in a heading or in a paragraph with text names that heading's section or that block. One on its own names the next block with something to see, past other anchors and comments and inside the same list item or quote; when that block is a heading, its section. Within a document, a name, read without case, names one place (A2, A4).
- From the entry point, a reader finds what the software does now without opening research or history (A3). Link each new document from one an entry leads to.
- Entry documents stay concise routing maps: put detail in dedicated documents and link to them. Do not import them with `@` and a path: an import puts the whole file into every session, past the entry's budget. A file that only leads a tool to the entry imports the entry and nothing else; during a move to docaxioms it may also import the files still to retire (A3, M4).

The acceptance sheet is how the agent reports to the owner under balanced or delegated mode, and only: when the agent has done its part of a move to docaxioms, when an item is delivered, when a question that goes back to the owner comes up, and when an audit finds code that disagrees with a decision of the owner. Give it in the conversation and write it in the log's entry for the step. It takes at most ten lines, not counting the entries under line 5, and apart from what line 5 copies it is in plain words, without terms the owner does not know. Number its six lines (A0, A6):

1. What is done: the items delivered.
2. Where the owner is to try it.
3. What was not run to confirm it, and why; hooks not installed are named here too.
4. What the agent decided that the owner will notice: at most three.
5. Which checks were loosened or changed: a copy of what `docaxioms onboard` prints for line 5, its first line included.
6. What the owner is to decide: at most three, each with a default answer, or "none".

When two or three items wait under Not verified, end the sheet with one question about them. Under direct there is no sheet: the log says what was run and what was not, and the owner is shown what `docaxioms onboard` prints for line 5.

When an item closes, look through the documents it touched for what is false, broken, said twice, or finished. Verify each finding against the code before you change anything (A0, A1).

## A new rule or check

Name the axioms it follows from. Make it a failing check (`gate`) only when what it evaluates is the property itself and it is precise; otherwise start it as a review aid (`aid`) and count what it reports on the real project first. Give it its own seeded fault: a check that was never seen to fail proves nothing (A6, A7, M2).

## The profile

Every key is optional, and a check with nothing to look at passes. An unknown key, or a value of the wrong type, fails the profile check, so that a typo cannot switch a check off unnoticed. That setting is then ignored, and the other checks still run. A project's own keys, read by its project checks, start with `x-` (A6).

| Key | What it says |
|---|---|
| `autonomy` | The mode: `direct` (the default), `balanced` or `delegated`. Its rules hold at once; outside direct the check fails until a decision of the owner records the mode |
| `core` | `dir`, `source`, `version`, `commit`, `files` (name to hash): written by docaxioms, not by hand |
| `init` | Written when the project was set up, not by hand: the documents folder, and each file renamed to make room, with its new name |
| `entries`, `reachable` | Where readers enter; the pattern of documents that must be reachable from there |
| `codeExtensions`, `ignore` | What is code; files and folders to leave out, as globs from the repository root |
| `decisions` | `file`, `id` (the prefix, such as `ADR-`), `landedSection` (the heading from which rows have a status and a landing; none: all), `citeExempt` |
| `log` | Dated log file(s) of finished steps, change lists for users, and old decisions kept in files of their own, each a file or a glob, and the name of a file that is there means that file only (K1 records; excluded from K3 description checks and gardening) |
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

A setting looser than the template is confirmed by a decision: under a heading of a current document an entry leads to, the reason, the decision's id, and the setting's line copied into a `docaxioms-allow` block, then an active row that links that heading. Who may confirm depends on the mode. A changed value is confirmed again; tightening it to no looser than the template needs none. Under direct, a line no decision confirms is reported. Under balanced or delegated, once the base has a usable profile, a difference from the template that is new since the base fails until it is confirmed. A value tightened but still looser than the template is such a difference. One the base already had, or one pending again after a delegation ended, is reported. A row the base already had confirms only the lines its section held at the base. A row of the agent confirms only while its delegation is in force. `owner` in By is a claim, not a proof (A0, A6, A8).

Under balanced or delegated these floors hold, whatever is confirmed. Floors 2, 3, 4 and 6 compare with the base's usable profile, or in a first onboarding, where the base has none, with the template; floor 6 is then only reported. Floors 7 and 8 compare only with the base. Floors 1 and 5 hold with or without a base, and so does floor 7's rule that a version is set. The message of each names what it compared.

1. One active row with `owner` in By records the current mode, and no active row records another.
2. No cap of the stage card and no size budget of the base is raised or removed, and no budget exempts more.
3. `pathExempt`, `codeDocExempt` and `decisions.citeExempt` are not set or rewritten; one may be removed. `garden.exempt` lists nothing more.
4. The roles the base set are kept: `card.file`, `decisions.file`, `decisions.id`, `decisions.landedSection`, `research.dir`, `research.items`, `history.dir`, `history.banner` and `history.erratum`; a role the base left unset may be set. `init.docs` is kept. What `entries`, `reachable` and `pathPrefixes` cover does not shrink, and no log of the base leaves `log`.
5. The project is in version control; `history.base` is not counted from `HEAD` or `@`, and a base other than the default resolves. When the default does not, the floors that need a base are noted, not held.
6. No protected document, of the base or now, is newly hidden from the checks by `ignore`, by the ignore files of version control, or by becoming a log: an entry, a role file, an agent file, a file `init` renamed, or a document `reachable` matches. What the base already left out does not count, nor does a new file made a log.
7. The core's folder, source and axioms are kept, except that a source not set may become docaxioms's own; its version is set and does not go down; another pinned copy changes only with the version.
8. No code extension of the base is removed, and no code the base's checks read is ignored.

When a row of the agent confirms a difference new since the base, the same change does not edit or delete a file of the base that the difference lets through. This does not apply to `gonePaths`. A setting whose reach cannot be told counts as reaching every such file. Make two separate changes, and start the second only once the base holds the first. Otherwise, have the owner alone confirm the difference. To loosen past a floor, the owner leaves the mode in that change and confirms the setting as under direct. Without a remote, nothing stops a change made on one machine, and the owner reads the diff. Under direct the floors do not hold: most of the same weakenings are review aids, and the governance report of `onboard` lists the settings it compares (A4, A5, A6).
