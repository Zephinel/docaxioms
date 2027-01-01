# For agents

Read [`core/AXIOMS.lock.md`](core/AXIOMS.lock.md) and [`README.md`](README.md). The axioms file is locked (AD-1). Before changing what a part of [`core/GUIDE.md`](core/GUIDE.md) or [`core/GARDEN.md`](core/GARDEN.md) describes, read that part. Before changing either file, read all of it.

- Other projects pin a copy of `core/`, the specification. `core/` must not name a project, another tool, a path of one, or a language. A test checks this for the words it lists (AD-2, AD-3, AD-4).
- The guide and the garden page can name docaxioms' own commands, profile file and formats. The axioms must not (AD-15).
- `npm run check` must pass before a commit.
- Commit only as Zephinel and credit no co-author or agent (AD-56).
- `init` puts a new project's documents in the folder it is given, `docs/` by default, and checks every place it writes to before writing anything (AD-8). `-d` takes direct and `docs/` without asking (AD-23).
- `init` renames a project's own entry, bridge, card, index or plan, and never overwrites it (AD-14).
- A project entry that links a part of `core/GUIDE.md` links every part by its second-level title, so renaming a title is a breaking change (AD-18).
- Of this repository's own check, only its links, paths, commands and axiom pin block a merge, and a test checks this. Findings of the rest are a report, but an error running it still fails (AD-7).
- The core is compared byte for byte and kept LF. History, sizes, research status and pin digests read CRLF as LF (AD-9, AD-17).
- Plan items link to their research. A future one-file-per-task layout links the other way (AD-10).
- An `<a id>` on its own names the next block. Within a document, a name names one place (AD-11).
- A withdrawn decision keeps its row and number. New projects get the prefix `D-` (AD-12).
- [Decision rows](docs/decisions.md) here summarise instead of quoting the owner's words, except for a change to the axioms. This overrides GUIDE's "in the owner's words" here only (AD-6).
