# Move a project to docaxioms

For the agent, or the person, that moves a project's own documents after `init`. `docaxioms onboard --guide` prints this page. The project's profile is `docaxioms.json`.

You are done when `npx --no-install docaxioms onboard` exits 0 and the owner has had your report (step 8).

## Rules

- Do not make a setting looser to get a pass. `onboard` lists every looser setting for the owner. (A6)
- Do not lose text. `init` renamed files so that you can move what they hold. Retire them; do not delete them. (A5)
- Record only what the owner decided. If you are not sure, ask. (A0)
- Do not change the pinned specification, in the folder `core.dir` of the profile. (A4)
- Write as current only what you checked against code, tests or a run. (A0, A1)

## 1. Read, then look

1. Read the axioms and the guide in the pinned specification.
2. Start from a commit that holds what `init` did, so that each later change shows in a diff. Ask first if you may not commit.
3. Run `npx --no-install docaxioms onboard`. Its first line names the files `init` renamed. Each `FAIL` line is work to do.

While you move, the check can fail on the renamed files. `docaxioms check --report` prints its findings without failing.

## 2. Say what the check covers

Set these in the profile before you move text. The guide's section "The profile" has every key. (A6, M2)

| Key | Set it to |
|---|---|
| `codeExtensions` | The extensions of the project's code. Empty, code pins in documents still work, but no check reads code |
| `commands` | Where the project's commands are defined, so that documents name only real ones |
| `pathPrefixes` | The folders whose paths documents name |
| `history.base` | The default branch of the remote |
| `entries` | Where readers start |
| `ignore` | What is not the project's documentation: vendored code, test samples, generated files |

`ignore` takes names and paths, not patterns. These need it, or a narrower `reachable`: (A3)

- A `vendor/` folder or test samples that hold documents.
- An archive or research folder in a subfolder. The profile names one history folder and one research folder.
- A root `docs/` used for something else, such as a website, when your documents are in another folder.

`onboard` lists what you add to `ignore` for the owner.

## 3. Move what the renamed files hold

Take each `.project.md` file. Put every fact in the one document that owns it. The table "Which document owns what" in the guide says which. (M3, A4)

- **Rules that bind every task** (build and test commands, things never to do) go into `AGENTS.md` first. Keep it short: put detail in a document and link to it. A budget caps it; only the owner can raise a cap. (M4, A3)
- **How the software behaves now** goes into a description. Check it against the code first. (A0, A2)
- **Open work** goes into the plan. Finished steps go into the log, with their date. (M1)
- **Notes for an open item** go into the research folder, with `Status: open (<item>)` under the title, and a link from that item. (M4)
- **Decisions** go into the decisions table only if the owner made them. List the others for the owner. (A0)

`init` left a decisions file and a log that were already there. They are records: do not rewrite them. If the check cannot read their rows, ask the owner. The keys `decisions.id` and `decisions.landedSection` can fit the check to them. (A5)

`init` did not change links in other documents. A link to a replaced path now leads to the new file: check that it means that one. `init` also did not change `@` imports or HTML links in the renamed files. (A2)

## 4. Retire each renamed file

When all it holds has an owner:

1. Remove it from the list under **Read first** in `AGENTS.md`, and remove its `@` line from `CLAUDE.md`. Remove the whole **Read first** block with the last one. Do not point these at history: every session would load old rules again. (M4)
2. Move it to `onboarding/` in the history folder, at the path it had: `<history>/onboarding/AGENTS.project.md`, or `<history>/onboarding/<documents folder>/plan.project.md`. Keep the `.project.md` name. If a file is already there, stop and look. (A5)
3. Under its title, add a banner with the words of `history.banner` (`Out of date` unless the profile says other), and say where the present is described. The check reads the first 10 lines. (A3)
4. Change its relative links and pins so that they lead where they led. (A2)

Then no current document may link to or import what you retired. The log may: it says where things came from. (A3)

## 5. Entry files

- `AGENTS.md` links to the axioms and the guide.
- `CLAUDE.md` imports the entry with a line that is only `@AGENTS.md`. If nothing reads it, delete it.
- Every `@` import under a `CLAUDE.md` leads to a file that is there, and to nothing old.
- A budget measures every `AGENTS.md` and `CLAUDE.md`, also those in subfolders.

## 6. Documents nothing reaches

`onboard` lists each document that no entry leads to and that `reachable` does not cover. Link it from an index, or put it under `ignore`. (A3, M4)

## 7. Settings looser than the template

`onboard` prints one line for each setting that is looser than the template, or that it cannot compare. These lines do not fail. Show them to the owner, each with your reason. Undo the ones the owner does not allow. (A8)

For the ones the owner allows, record a decision. Do this only after the owner said yes. (A0)

1. Add a row to the decisions table, with the status `active`, and a link to a heading by its anchor.
2. Under that heading, before the next heading, name the decision's id and the reason.
3. In the same place, copy the lines into a `docaxioms-allow` block, for example:

```docaxioms-allow
{"set":"card.maxLines","template":45,"now":60}
```

`onboard` compares the values. A setting that changes again needs a new confirmation. `onboard` reads what the repository says; it cannot tell who approved. (A6)

## 8. Report to the owner

A pass shows that structure and settings are as expected. It does not show that what you moved is right. Give the owner: (A6)

- The first line of `onboard`: what was renamed and where it is now.
- The lines still to confirm.
- What you did not move, and what you were not sure of.
- Where to spot-check: the rules in `AGENTS.md` against the retired entry, and the facts you wrote as current.

Then make the check run by itself: in CI, or in the project's verify command. The docaxioms README, "Run the check", says what each holds. For an audit of what the descriptions say, run `docaxioms garden`. (A6)
