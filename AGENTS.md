# For agents

Read [`core/AXIOMS.lock.md`](core/AXIOMS.lock.md) and [`README.md`](README.md). The axioms file is locked (AD-1). Before changing what a part of [`core/GUIDE.md`](core/GUIDE.md) or [`core/GARDEN.md`](core/GARDEN.md) describes, read that part; before changing either file, read all of it.

- This repository is the source of the pure-text specification that other projects hold as a pinned copy, so nothing in `core/` may name a project, another tool, a path of one, or a language; a test holds that for the words it lists (AD-2, AD-3, AD-4).
- The guide and the garden page may name docaxioms' own commands, profile file and formats; the axioms name nothing of it (AD-15).
- `npm run check` must pass before a commit.
- `init` puts a new project's documents in the folder it is given, `docs/` by default, and checks every place it would write before writing anything (AD-8); `-d` takes direct and `docs/` without asking (AD-23).
- `init` renames a project's own entry, bridge, card, index or plan aside, and never overwrites it (AD-14).
- A project entry that links a part of `core/GUIDE.md` links every part by its second-level title, so renaming one is a breaking change (AD-18).
- Of this repository's own check, only its links, paths, commands and axiom pin block a merge, held by a test; findings of the rest are a report, though an error running it still fails (AD-7).
- The core is compared byte for byte and kept LF; history, sizes, research status and pin digests read CRLF as LF (AD-9, AD-17).
- Plan items link to their research; a future one-file-per-task layout links the other way (AD-10).
- An `<a id>` on its own names the next block; within a document a name names one place (AD-11).
- A withdrawn decision keeps its row and number; new projects get the prefix `D-` (AD-12).
- Decision rows here summarise instead of quoting the owner's words, except for a change to the axioms; that overrides GUIDE's "in the owner's words" in this repository only (AD-6).
