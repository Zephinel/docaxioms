# Graph step 6: how an agent drafts along the graph (agreed by the three; the owner agreed on 2026-12-19)

Source: research/迭代方案.md, section 六, parts 2 to 4, and the table of steps (row 6). Row 6 asks: a rule in the entry template; afterwards a diff touches only passages the report names, upstream first; no check.

## What changes

1. **core/GUIDE.md**, part "Code pins, review aids, and gardening", one bullet after "Anchor pins". No new second-level title (AD-18).

   > - **After a change**: run `docaxioms impact`. For decision changes, for other documents to update and for who decides, follow [Which document owns what](#which-document-owns-what). Under "Settle first", run `docaxioms pin --relocate` for moved pins and fix the pins listed under "By hand", then run `docaxioms impact` again. Read each passage under "Review now" against what it depends on, a cycle as one, and fix only what the change made untrue. Before you refresh a code pin, check that its line range still covers the code that the passage describes, and correct the range if not. Refresh each reviewed pin, also when the text stays. With `--pin`, give the line where the pin comment is now; if several pins share that line, review them all first. Run `docaxioms impact` again, until no moved or broken pin and nothing under "Review now" is left. Apart from fixes under "Settle first" and what the part linked above requires, edit in this review only passages under "Review now". Do not reformat, and keep no list of what you reviewed. Keep code, passages and pins in one change, accepted together (A0, A2, A6, A7).

2. **templates/AGENTS.md**: the routing line becomes "Writing a passage that depends on code or on another passage, changing code or a passage that a description pins, or a check that prints `aid` or `note`: [Code pins, review aids, and gardening](…)". It routes; the rule stands once, in GUIDE (A4).

3. **core/GARDEN.md**, step 6 still tells to refresh with `--file`; it becomes: run `docaxioms pin --relocate` for unchanged shifts or `docaxioms pin --write --pin <doc>:<line>` for each pin you reviewed, with the line where the pin comment is now, and finish with `docaxioms check`.

4. A decision row that records the rule (owner's to approve) and the plan's status.

## Not done

- No check, no state file, no list of reviewed passages, no new command (part 4 of the plan).
- Projects set up earlier get it through GUIDE, which their entry links part by part; nothing is printed at `update`.

## Shown by

A trial on a temporary copy of Dex. Fresh agent sessions get a code change that reaches a chain of pages A → B → C: B's text must change, C's stays true. A page T has a pin that the change affects and text that stays true; a page U pins T. B's file also holds a passage that the report does not list and that invites tidying. The sessions have only the project's entry to go by, and the task states the change in behaviour only, not the graph or the order. Two sessions with the new text and two with the present one, in alternating order; the model, the task's wording, the tools and the project, apart from the text under trial, are the same in all four.

The marks, written down before the first run and read from the diff and a record in time order of edits and commands, with the output of each `impact` run:
- only passages listed under "Review now" changed, plus any that the ownership table requires, and what they now say is true of the code;
- the upstream was settled before what waits for it;
- the pins of C and T were refreshed and their text left; U was not touched;
- nothing was reformatted.

Said plainly in the record: the trial shows that the rule can be followed, what changed and in what order. It does not show that a passage was read, or that the rule is better in general; if both texts pass, the present one is enough for this case.

## Changed since draft 5 (pi-graph-step6-5.md, codex-graph-step6-5.md)

Every point of both is taken in: what the ownership part requires is outside the limit on edits; the line is that of the pin comment; "nothing under Review now", as a cycle is no passage; by hand only what "By hand" lists; the line range of a code pin is checked before it is refreshed, as code that moved and changed keeps its old range.

## Trial

See [the record](graph-step6-record.md).
