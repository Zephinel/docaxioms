# Guide

For whoever works in a project that uses docaxioms, a person or a model. The project's profile, `docaxioms.json` at its root, says where the project keeps each thing named here. The files in this folder are pinned copies from docaxioms. Change them there, never here (A4).

Every rule here names the axioms that it follows from: in brackets at the end of its paragraph or item, or in the **Why** column of a table. [`AXIOMS.lock.md`](AXIOMS.lock.md) defines them.

## Before work

Read the axioms, then the stage card, then what the index leads to for the task. Leave history alone unless you trace why something was decided. Take every claim for what it is: a record, a norm, a description or a plan (A3, M1).

At the start of a session, run `docaxioms start`, unless you were already given its report. It changes nothing. It prints uncommitted changes, the stage card, the paused and delivered items of the plan, and what `docaxioms impact` finds.

Settle uncommitted changes before anything else (A0, A1, A6, A7):

- Read them, and look in the plan, the stage card, the log and the latest commits for what they belong to.
- Continue them only when the owner asks you to, or when your task is to resume a paused item that accounts for all of them. A file can change again after the item names it.
- Leave what is not accounted for as it is, and ask the owner. Another session can still be writing it, and version control cannot show that.
- Work that does not touch these changes can continue. Do not describe the changes as finished behaviour.
- Never discard, stash or commit them, or run a command again, on a guess. In every mode, the owner decides whether to discard them.
- Once you continue them, bring the description, the plan, the stage card and the log to the same point. Leave what was not run as not run.

Read the profile's `autonomy`. Under balanced or delegated, also read the passage of the decision that records it, because that passage can say what the owner knows. Explain a choice in general concepts of architecture, and do not assume that the reader knows the stack (A0, A3).

Before you change anything, look at what the task reaches: the open item and its research, the descriptions that pin or map the code it changes, and the stage card's items not verified. Check what the task reaches, not the whole project each time (A1, A3, M2).

## Which document owns what

Each fact is kept by hand in one document, the one that owns it. Other documents link to it instead of repeating it. After a change, find the row for what changed, and update the documents that the row names, in the order given (M3).

- **What changed**: the kind of change that just happened.
- **Update**: the document that owns that fact. Where a row names more than one, update them in the order given.
- **What to write**: what the change looks like in that document.
- **Why**: the axioms that the row follows from.

Documents are named here by their role. The profile says which file plays each role in a project.

- **Decisions**: a table of what was decided, one row per decision: by the owner, or under balanced or delegated mode also by the agent, under the owner's delegation.
  - A **passage** is a part of a document. A row's **landing** is a link to the passage that now says what was decided.
  - The sixth column, **By**, says who decided. A project adds it to the header before it leaves direct. An empty cell or `owner`, in any letter case, is read as the owner. `agent (<id>)` is read as the agent under the owner's delegation `<id>`.
  - By records who decided, not who wrote. What the owner decided aloud and the agent recorded is `owner`.
- **Description**: a document that says what the software does now.
- **Log**: dated entries of finished steps.
- **Plan**: the open items, what is still to be done.
- **Research folder**: notes for an open item.
- **History**: documents that no longer describe the present, kept as records.
- **Stage card**: a short page that says what is active and what comes next.

**Who decides** depends on the mode, `autonomy` in the profile:

- **direct**, the default: the owner decides, and the agent helps.
- **balanced**: the owner decides architecture, and the agent asks before such a choice. Within a direction that the owner approved, the agent decides the conventions that bind later sessions. A choice is architectural when undoing it takes one of these, and small changes count by their sum:
  - rewriting across modules, or migrating stored data;
  - changing a contract with the outside or between modules;
  - replacing the core runtime, framework or build chain, or adding or replacing a production runtime dependency;
  - changing the target platform or the lowest system supported;
  - overturning a decision of the owner.
- **delegated**: the agent decides technical matters within the owner's delegation.

In every mode, the owner decides these. Ask in plain words, with a default answer:

- product intent, the user interface and the experience;
- where data is kept, and whether it can be lost, exported or deleted;
- network, privacy, accounts, payment, releasing to others, and what cannot be undone;
- licences and outside liability;
- governance: the axioms, this guide, the mode, the delegation and the floors ([The profile](#the-profile) lists the floors).

The test is whether the choice makes something untrue that the owner told users.

In the change where balanced or delegated mode takes effect, `docaxioms onboard` prints these questions once, as the entry asks them. Without a base it cannot tell which change that is, and only notes where the questions are.

Ask once for a direction and its scope, and then work within it. Give one recommendation and at most three real alternatives, in concepts that the owner knows. An answer that the owner did not understand is not consent (A0).

Keeping documents current without loosening a check needs nobody's decision, and no round of acceptance of its own. Dropping a constraint that an old document implies is never upkeep. Outside delegated, only the owner turns such a constraint into a decision. Under direct and balanced, the owner confirms a setting looser than the template. Under delegated the agent can also confirm one, within its delegation. Under balanced and delegated, no confirmation goes past a floor (A0, M1).

**The base** is the latest common ancestor of the current work and what `history.base` names. A **change** is all that differs from the base, over any number of commits.

**Who is recorded**: the By rules apply when the base's mode or the current one is balanced or delegated, also in the change that leaves such a mode. While they apply (A0, A5):

- Each row that the change adds or edits says `owner` or `agent (<id>)`. An empty cell is not enough.
- `<id>` is the owner's delegation in force for the current mode, so a change that returns to direct writes `owner` in every row that it adds.
- A row of the base whose status or landing alone changes keeps its By, also when that is `agent (<id>)`.

In every mode, the check reports an `agent (<id>)` whose `<id>` is missing, is the row itself, or is not a row of the owner (A0, A5).

| What changed | Update | What to write | Why |
|---|---|---|---|
| The owner decided something | 1. The passage it changes<br>2. The decisions | In the passage: what is now so, with the decision's id. In the decisions: a new row with the id, what was asked, what was decided in the owner's words, its status, its landing, and `owner` in By while the By rules apply. Record as the owner's only what the owner decided. If the owner gave a reason or ruled out an option, add it in one sentence. Do not supply one that was not given. | A0, A8 |
| The agent decided under the delegation | 1. The passage it changes<br>2. The decisions | As for the owner, with `agent (<id>)` in By. Record only a technical decision that binds later sessions and ruled out a reasonable alternative. Say what was chosen, what was ruled out, and why. A choice local to one place gets no row. Under balanced, its landing is not a section that contains a `docaxioms-allow` block. | A0, M1 |
| The owner chose balanced or delegated, or left it | 1. A current document an entry leads to<br>2. The decisions | To enter balanced or delegated, or move between them:<br>- Under a heading, write the reason, the decision's id and, in a `docaxioms-allow` block, the line for the mode, `{"set":"autonomy","now":"balanced"}` or `{"set":"autonomy","now":"delegated"}`.<br>- Add a row with `owner` in By that links that heading.<br>- Set the earlier mode's row, if there is one, to `superseded by <id>`. One active row records the mode.<br>To leave for direct, add a new row with `owner` in By that lands in a passage that says why and names its id. Set the mode's row to `superseded by <id>`. There is no line to write.<br>The value counts at once, and the check fails until its row is there. Until then the agent decides nothing under it, confirms no looser setting and installs no hooks.<br>The agent's earlier rows stay as records. The looser settings that they confirmed need a confirmation again. They are reported and do not fail, as expected. | A0, A5 |
| A decision is overturned | The old decision's row | Set its status to `superseded by <id>` or `partly superseded (<what> by <id>)`. While the By rules apply, `<id>` is a row that this change adds, and a row of the owner is superseded only by a row with `owner` in By. Leave the rest of the old row as it is. If the passage that its landing links to moved, change the link target. A row wholly superseded whose passage is gone can write `-`. A row partly superseded keeps a landing whose passage names its id. A row from before `decisions.landedSection`, or an old decision in a file that `log` lists, stays as it is: see the end of the next row. | A5 |
| The owner withdrew a decision, and none replaces it | 1. The passage it changed<br>2. The old decision's row | In the passage: what is so now. In the row: status `withdrawn (<when, why>)`, or `withdrawn (<when>, by owner: <why>)` while the By rules apply. While they apply, withdraw a row of the agent only if its delegation is still in force, and otherwise supersede it with a new row. Leave the rest as it is. If the passage that its landing links to moved, change the link target. If the passage is gone, write `-`. Never delete a row or reuse its id. A row from before `decisions.landedSection`, and an old decision in a file that `log` lists, stay as they are, whatever status they show. For these, add a new row that names the old decision and says what is in force now. In a file that `log` lists, also add a dated line at its end. | A0, A5, A8 |
| How something behaves | The one description of it | Change it in the same task as the behaviour. Say what is true now. If the passage must mention past behaviour, mark that part as a record. It is better to leave past changes to the decisions or history. | A2, A3, M1 |
| A limit became known | The document of limits, or the design | The limit, written there and not in the plan, because the plan contains only what is still to be done. | M1 |
| A step is finished | The log | One short entry for each step, under a heading of its own with its date, `## YYYY-MM-DD`. Put it after the others, or before them in a log that keeps its newest first under dated headings. Say what was run, what came out, what was not run or was replaced by a stand-in, and the id of each decision made in the step. Name the revision if it is not the one that this entry is committed with, and any input or environment that the result depends on. | A1, A2 |
| Something is to be done | The plan | One item, which links to its research and says, before work starts, what result shows that it is done and how to check it, or links to the passage that says so. | A0, A1, M1 |
| During the work, a decision or an assumption of the plan turns out not to hold | 1. The item or its research<br>2. The plan, or the decisions | Stop only the work that depends on it. Write what broke, and the evidence, in the item or its research. If only the way of doing it changes, change the plan. If a decision changes, whoever may overturn it in the current mode settles it before that work goes on, and it is recorded as a decision that is overturned. If work on the item stops, mark it as paused, as the next row says. | A0, A2, A5, A8 |
| You stop before an item is done | The plan | End the item with `(paused <date>)`, the date as YYYY-MM-DD. Say in the item what is left, which files contain changes that are not committed, and how far those changes got. If there is no item, add one. Remove the mark when work on the item goes on. When the item is delivered, end it with `(delivered <date>)` instead, the date written the same way. The mark must end a paragraph or a heading. `docaxioms start` does not find it in a table cell. | A1, A6 |
| Research starts for an open item | 1. The research folder<br>2. The plan | A note with `Status: open (<item>)` under its title, and in its open item a link to that note itself. A link to the folder does not count. | M4 |
| An item is delivered to the owner | 1. The stage card<br>2. The plan | Under Not verified: what was verified, what was not run, and what the owner is to try. In the plan, end the item with `(delivered <date>)`, and keep the item and its research. Under direct, an item that the owner runs and accepts at once, or that the agent verified itself, goes straight to the next row. Under balanced or delegated, give the [acceptance sheet](#accept-a-change). Do not deliver upkeep of documents. | A0, A1, A6 |
| An item is accepted or dropped | 1. The plan<br>2. Its research<br>3. The stage card<br>4. The log | Delete the item. Move what is still true to the document that owns it. Move its research to history only when no other open item still uses it. Clear its lines under Not verified. In the log: accepted by the owner, verified by the agent under direct, or dropped and why. Silence, or a new request, is not acceptance. When two or three items wait, ask once. | M3, A5, A6 |
| The owner says a delivered item is wrong | By its cause | A bug needs no decision. Fix it, check the description and add a test, or first make the description say what the software does and add an item to fix it. If the item missed the owner's intent, add a new row of the owner, and supersede a row of the agent that conflicts with it. If a requirement is overturned, add a new row of the owner, supersede the old one, and rewrite the description. | A0, A1, A5 |
| What is active or next | The stage card | Rewrite it, short. Leave out commit ids, counts and ranges, because another document owns them. | A3, A4 |

## Retire a document

When a document stops describing the present, first look at who cites it, because an old document can still be the authority. After that, retire it (A5):

1. Move what is still true to the document that owns it.
2. Move the file to history.
3. Put the banner under its title, with where the present is described.
4. Fix what pointed at it.

`docaxioms retire` previews the move, lists what a person has to settle first, and writes only with the digest that its preview printed. After the move the document is a record. Only a link target can change, also in the other cells of old decision rows, and an erratum with its date can be added at its end (A5).

## Code pins, review aids, and gardening

- **Code pins**: where a description depends on a specific source slice, anchor it with an invisible comment, `<!-- pin: path/to/file#Lstart-Lend@hash -->`, or `<!-- pin: path/to/file@hash -->` for a whole file. Paths resolve from the repository root unless they start with `./` or `../` (A2, A6, A7).
  - Any mismatch fails the gate, including shifted lines. If an identical hash exists at a unique new line range, the gate names the move, and `docaxioms pin --relocate` updates only the line numbers without altering hashes.
  - When the pinned content itself changes, review the passage against the code. Refresh that pin with `docaxioms pin --write --pin <doc>:<line>`, or with `--file <doc>` once you have reviewed every pin that it refreshes. The command prints the newly covered lines for verification.
  - A pin is a comment as HTML reads it. One that is never closed fails. One inside an element whose content is read as text, such as a script, is not read.
- **Anchor pins**: where a passage restates or depends on what another passage says, pin that other passage, in a current document, by its anchor. Where a link is enough, link and do not pin (A2, A6, A7, M3).
  - Write `<!-- pin: docs/x.md#anchor -->` on a line of its own between paragraphs, and read both passages. Let `docaxioms pin --write --pin <doc>:<line>` fill in the hash: `<!-- pin: docs/x.md#anchor@v1:hash -->`.
  - A heading's anchor covers its section with the subsections. An `<a id>` or `<a name>` covers what it names. `#L10` is always a line.
  - The hash is of the text written there. The section's own heading, tags that only name a place, pins, and where links lead are left out, so changing only those leaves the hash as it is. An address shown as text counts.
  - When renaming a heading changes its own anchor, a pin that uses that anchor needs the new one.
  - A pin fails the gate if it cannot be read or has no hash, if its document or anchor is missing, if its anchor names two places, or if its passage is empty.
  - A hash that no longer matches is a review aid. The pinned passage changed, which does not say that yours is wrong. Read the two, and correct yours if needed. After that, refresh the pin with `--pin <doc>:<line>`, or with `--file <doc>` once you have reviewed every pin that it refreshes.
  - Your pin waits while a pin upstream of it is unsettled (changed, moved, without a hash or broken), also through several passages. For a named block, pins in its section's own text can count too. Pins in a cycle do not wait for one another, only for what is upstream of the cycle.
  - A pin that the command would otherwise write can wait for a pin that the command does not settle. The command then leaves the waiting pin alone, writes the others, names what to settle first and exits 1.
  - `docaxioms impact` lists what to review, from the source down. Used alone, `pin --write --all` fills in only pins that have no hash. Combined with `--file` or `--pin`, it also refreshes the pins that these name.
- **After a change**: do these steps (A0, A2, A6, A7).
  1. Run `docaxioms impact`. For decision changes, for other documents to update and for who decides, follow [Which document owns what](#which-document-owns-what).
  2. Under "Settle first", run `docaxioms pin --relocate` for moved pins and fix the pins listed under "By hand". Run `docaxioms impact` again.
  3. Read each passage under "Review now" against what it depends on, a cycle as one, and fix only what the change made untrue.
  4. Before you refresh a code pin, check that its line range still covers the code that the passage describes, and correct the range if not.
  5. Refresh each reviewed pin, also when the text stays. With `--pin`, give the line where the pin comment is now. If several pins share that line, review them all first.
  6. Run `docaxioms impact` again, until no moved or broken pin and nothing under "Review now" is left.

  Apart from fixes under "Settle first" and what the part linked above requires, edit in this review only passages under "Review now". Do not reformat, and keep no list of what you reviewed. Keep code, passages and pins in one change, accepted together.
- **Review aids**: checks at level `aid` (such as `codeToDocs` reminders and opt-in evolutionary phrasing hints) report findings and counts without failing the gate. Measure their signal on the project before you promote a rule to a gate (A6, A7, M2).
- **Notes**: a check, gate or aid, sometimes cannot compare as configured, for example because there is no base. It then prints a note that says what it did not compare, and shows `note` instead of `ok`. A note is not a finding and does not fail. Read it, because a check with a note proves less than its name says (A6).
- **Periodic gardening**: mechanical checks do not prove that prose matches behaviour. Run `docaxioms garden` and follow [`GARDEN.md`](GARDEN.md) for a read-only audit of current descriptions and the stage card, a few documents at a time. That page says when the audit is due, who runs it, and what its `Garden:` line in the log says (A0, A1, A6).

## Accept a change

- The check passes: `docaxioms check`, on every documentation commit and before a push. Where code and its documentation are separate commits, it is the pair that must pass. Run it from the project's verify command, in continuous integration and as the entry says. Hooks can run it too.
- Under balanced or delegated, continuous integration runs `docaxioms check --require-base`. When the base cannot be read, plain `check` notes each comparison that it could not make and does not fail on it. A change that leaves a mode, or weakens a floor compared with the base, can then pass it.
- Before you deliver, every document that the change reached says what is true now, including the stage card, the plan and the log. The log says what was run and what was not. Each pin on changed code was reviewed against that code (A1, A2, M3).
- Copies of docaxioms are compared byte for byte. In a project's own documents, CRLF and LF line endings read the same, so changing only them changes no record and no size (A4, A5).
- What changed was read against the document that owns it. No check proves that a description is right, that a decision was really the owner's, or that a landing says the right thing (A6).
- A link inside the repository points to a file or folder that exists, in a clean checkout too. The check accepts new files that version control does not ignore. A link is read from its own document's folder, or from the repository root when it starts with `/`. A target that starts with `//`, or with a scheme of two or more characters, is an external address and is not checked as a link. A relative path with `:` in its first part starts with `./`. A decision's landing is a document (A2, A4, A6).
- An anchor is a heading's, or the name of an `<a id>` or `<a name>`. Other tags give none. One in a heading or in a paragraph with text names that heading's section or that block. One on its own names the next block with something to see, past other anchors and comments and inside the same list item or quote. When that block is a heading, it names the heading's section. Within a document, a name names one place, and letter case makes no difference (A2, A4).
- From an entry, a reader finds what the software does now without opening research or history (A3). Link each new document from one that an entry leads to.
- An entry stays a concise routing map: put detail in dedicated documents and link to them. Do not import them with `@` and a path, because an import puts the whole file into every session, past the entry's budget. A file that only leads a tool to the entry imports the entry and nothing else. During a move to docaxioms it can also import the files still to retire (A3, M4).

Under balanced or delegated mode, the agent reports to the owner on the acceptance sheet, and only in these cases:

- when the agent has done its part of a move to docaxioms;
- when an item is delivered;
- when a question comes up that the owner decides in the current mode;
- when an audit finds code that disagrees with a decision of the owner.

The acceptance sheet goes into the conversation and into the log's entry for the step. It takes at most ten lines, not counting the entries under line 5. Apart from what line 5 copies, it is in plain words, without terms that the owner does not know. Number its six lines (A0, A6):

1. What is done: the items delivered.
2. Where the owner is to try it.
3. What was not run to confirm it, and why. Also name hooks that are not installed.
4. What the agent decided that the owner will notice: at most three.
5. Which checks were loosened or changed: a copy of what `docaxioms onboard` prints for line 5, its first line included.
6. What the owner is to decide: at most three, each with a default answer, or "none".

When two or three items wait under Not verified, end the sheet with one question about them. Under direct there is no sheet. Instead, the log says what was run and what was not, and the owner is shown what `docaxioms onboard` prints for line 5.

When an item closes, look in the documents that it touched for what is false, broken, said twice, or finished. Verify each finding against the code before you change anything (A0, A1).

## A new rule or check

Name the axioms that it follows from. Make it a failing check (`gate`) only when what it evaluates is the property itself and it is precise. Otherwise start it as a review aid (`aid`), and first count what it reports on the real project. Give it its own seeded fault, because a check that was never seen to fail proves nothing (A6, A7, M2).

## The profile

Every key is optional, and a check with nothing to look at passes. An unknown key, or a value of the wrong type, fails the profile check, so that a typo cannot switch a check off unnoticed. That setting is then ignored, and the other checks still run. A profile is **usable** when docaxioms can read it and finds no problem in it. A project's own keys, read by its project checks, start with `x-` (A6).

| Key | What it says |
|---|---|
| `autonomy` | The mode: `direct` (the default), `balanced` or `delegated`. Its rules apply at once. Outside direct, the check fails until a decision of the owner records the mode |
| `core` | `dir`, `source`, `version`, `commit`, `files` (name to hash): written by docaxioms, not by hand |
| `init` | Written when the project was set up, not by hand: the documents folder, and each file renamed to make room, with its new name |
| `entries`, `reachable` | `entries`: where readers enter. `reachable`: the pattern of documents that must be reachable from there |
| `codeExtensions`, `ignore` | `codeExtensions`: what is code. `ignore`: files and folders to leave out, as globs from the repository root |
| `decisions` | `file`, `id` (the prefix, such as `ADR-`), `landedSection` (the heading from which rows have a status and a landing), `citeExempt`. Without `landedSection`, the rules for status and landing apply to every row |
| `log` | Dated log files of finished steps, change lists for users, and old decisions kept in files of their own. Each is a file or a glob. When a file with exactly that name is there, it means that file only. They are K1 records, left out of K3 description checks and gardening |
| `sections` | Citations of numbered sections in code: a list of `{ cite, files, document, rowTables }` |
| `pathPrefixes`, `pathExempt`, `gonePaths` | `pathPrefixes`: paths named in documents that must exist. `pathExempt`: documents that can name other projects' paths. `gonePaths`: paths named as gone, which must stay gone |
| `codeDocExempt` | Code that can name documents that are not there |
| `commands` | Documented command checks on descriptions: a list of `{ prefix, jsonFile, key }`, `{ prefix, makefile }` or `{ prefix, list }` rules, each with an optional `exempt`. Only inline code that starts with the prefix, as a whole word, is checked. The command is the first word after the prefix that does not start with `-`, so write an option that takes a value as one word, such as `--name=value` |
| `research` | `dir`, `items` (the document that lists open items), `openUntil` (the exact heading line where open items end, such as `## Done`) |
| `history` | `dir`, `banner`, `erratum` (the heading of an erratum, before its date), `base` (the branch to compare with) |
| `card` | `file`, `maxLines`, `maxChars` |
| `budgets` | Size limits for entry or current documents: `[{ files, maxLines, maxChars, exempt }]` |
| `codeToDocs` | Review aid mapping code globs to current documents: `[{ code, docs, base }]` (M2) |
| `evolutionary` | Opt-in review aid flagging unmarked past-tense transition phrases in descriptions: `{ phrases, exempt }` (M2) |
| `garden` | Gardening scope options: `{ exempt }` |
| `projectChecks` | A module whose default export is a list of `{ name, axioms, level?, run(project) }`: what only this project can check |

A decision confirms a setting that is looser than the template (A0, A6, A8). Under a heading of a current document that an entry leads to, write the reason, the decision's id, and the setting's line, copied into a `docaxioms-allow` block. After that, add an active row that links that heading. Who can confirm depends on the mode.

- A changed value is confirmed again. A value tightened to no looser than the template needs no confirmation.
- Under direct, a line that no decision confirms is reported.
- Under balanced or delegated, once the base has a usable profile, a difference from the template that is new since the base fails until it is confirmed. A value tightened but still looser than the template is such a difference. A difference that the base already had, or that needs a confirmation again after a delegation ended, is reported.
- A row that the base already had confirms only the lines that its section contained at the base.
- A row of the agent confirms only while its delegation is in force.
- `owner` in By is a claim, not a proof.

Under balanced or delegated these floors apply, whatever is confirmed. Floors 2, 3, 4 and 6 compare with the base's usable profile. In a first onboarding the base has none, so they compare with the template, and floor 6 is only reported. Floors 7 and 8 compare only with the base. Floors 1 and 5 apply with or without a base, and so does floor 7's rule that a version is set. The message of each names what it compared.

1. One active row with `owner` in By records the current mode, and no active row records another.
2. No cap of the stage card and no size budget of the base is raised or removed, and no budget exempts more.
3. `pathExempt`, `codeDocExempt` and `decisions.citeExempt` are not set or rewritten, but one can be removed. `garden.exempt` lists nothing more.
4. The roles that the base set are kept: `card.file`, `decisions.file`, `decisions.id`, `decisions.landedSection`, `research.dir`, `research.items`, `history.dir`, `history.banner` and `history.erratum`. A role that the base left unset can be set. `init.docs` is kept. What `entries`, `reachable` and `pathPrefixes` cover does not shrink, and no log of the base leaves `log`.
5. The project is in version control. `history.base` is not counted from `HEAD` or `@`, and a base other than the default resolves. When the default does not resolve, the floors that need a base print a note and are not checked.
6. No protected document, of the base or now, is newly hidden from the checks by `ignore`, by the ignore files of version control, or by becoming a log. Protected documents are an entry, a role file, an agent file, a file that `init` renamed, and a document that `reachable` matches. What the base already left out does not count, nor does a new file made a log.
7. The core's folder, source and axioms are kept, except that a source that was not set can become docaxioms' own. The core's version is set and does not go down. Another pinned copy changes only with the version.
8. No code extension of the base is removed, and no code that the base's checks read is ignored.

When a row of the agent confirms a difference that is new since the base, the same change does not edit or delete a file of the base that the difference lets through (A4, A5, A6). This does not apply to `gonePaths`. A setting whose reach cannot be told counts as reaching every such file. Make two separate changes, and start the second only once the base contains the first. Otherwise, have the owner alone confirm the difference.

To loosen past a floor, the owner leaves the mode in that change and confirms the setting as under direct. Without a remote, nothing stops a change made on one machine, and the owner reads the diff. Under direct the floors do not apply. Most of the same weakenings are review aids there, and the governance report of `onboard` lists the settings that it compares (A4, A5, A6).
