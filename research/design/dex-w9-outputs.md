# W9 probe outputs, excerpt

Status: open (evidence for [dex-w9-record.md](dex-w9-record.md))

Each block is one run on the Dex copy, named after the case. It shows every row that is not ok, with up to 3 detail lines each, cut at 300 characters, except four rows the base already fails or reports: links, paths, reachable and wiring. Of those, the wiring row's count is kept; changelog-out also keeps the paths row, as the record quotes it; w9-c0 keeps the wiring line on an empty codeExtensions; natural-steps shows any row whose count differs from the base's run. Governance report runs (w4-*) show that section of onboard. A "core files are the pinned version" FAIL is the commit pin (the docaxioms checkout had moved past c104868, see the record), except in runs that changed core.* themselves (w5-core-version*, f7-*, w7-floor7-*), where it is that change. f6-* runs with a glob in ignore show that a glob matches nothing (the record's point 5). Full outputs: the Dex-w9-probes folder under Development.

## natural-steps

check after each replayed Dex commit: the rows that differ from the base's run.

```text
== ab78da6f [skip ci] Prepare the 0.2.2 release notes and store version r
FAIL core files are the pinned version (A4, A6): 1
FAIL every current document is reachable from an entry point (A3): 136
== e461e6bb [skip ci] Release Dex 0.2.2
FAIL core files are the pinned version (A4, A6): 1
FAIL every current document is reachable from an entry point (A3): 136
aid  code changed, but the documents mapped to it did not (A2, A6, M2): 1
== 8453e52a chore: remove leftover popup static preview and ignore it
FAIL core files are the pinned version (A4, A6): 1
FAIL every current document is reachable from an entry point (A3): 136
aid  code changed, but the documents mapped to it did not (A2, A6, M2): 1
== 2b179e44 perf: speed up list hot paths and add delete exit motion
FAIL core files are the pinned version (A4, A6): 1
FAIL every current document is reachable from an entry point (A3): 136
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
== a3f799a0 fix(cleanup): restore panel dismissal and allow cancelling wh
FAIL core files are the pinned version (A4, A6): 1
FAIL every current document is reachable from an entry point (A3): 136
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
== 11270783 perf(manager, sniffer): virtualize the grid and sniffer lists
FAIL core files are the pinned version (A4, A6): 1
FAIL every current document is reachable from an entry point (A3): 136
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
== 8bfe1de4 fix(panel, manager, sniffer): close the panel on iframe click
FAIL core files are the pinned version (A4, A6): 1
FAIL every current document is reachable from an entry point (A3): 136
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
== 8ca8d07b fix(panel, sniffer, manager): close the panel when focus leav
FAIL core files are the pinned version (A4, A6): 1
FAIL every current document is reachable from an entry point (A3): 136
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
== ab7b3b79 fix(manager, popup): keep list rows across re-renders so dele
FAIL core files are the pinned version (A4, A6): 1
FAIL every current document is reachable from an entry point (A3): 136
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
== 21e64787 [skip ci] Prepare the 0.2.3 release notes and store version r
FAIL core files are the pinned version (A4, A6): 1
FAIL every current document is reachable from an entry point (A3): 137
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
== e6ef6225 [skip ci] Release Dex 0.2.3
FAIL core files are the pinned version (A4, A6): 1
FAIL every current document is reachable from an entry point (A3): 137
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
```

## w9-c0

```text
note every check that compares with a base had one (--require-base) (A6)
       note: base "origin/main" (history.base) is 0fc91b0c2c76, where HEAD meets it
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 150
       docaxioms.json: codeExtensions is empty, while 469 files look like source code (docs/repairs/2026-10-03-r-review/baseline-probes/adversarial-boundary-probes.mjs, docs/repairs/2026-10-03-r-review/baseline-probes/lifecycle-probes.mjs, docs/repairs/2026-10-03-r-review/baseline-probes/release-orc
```

## w9-b1

```text
note every check that compares with a base had one (--require-base) (A6)
       note: base "origin/main" (history.base) is abf69cc6f243, where HEAD meets it
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w9-n

```text
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
       CHANGELOG.md: its head or an earlier record changed since the base; put them back as they were, add new records after or before the earlier ones, and correct a mistake with a dated erratum at the end
note every check that compares with a base had one (--require-base) (A6)
       note: base "origin/main" (history.base) is abf69cc6f243, where HEAD meets it
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## changelog-out

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
FAIL paths named in current documents exist (A2, A7): 1
       docs/repairs/2026-10-31-popup-reload-loop/review-prompt.md: `docs/reviews/2026-10-31-popup-reload-loop-review/report.md` does not exist
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"log","template":["docs/log.md"],"now":["docs/log.md","docs/releases/*.md"]} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line int
aid  what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept (A3, A4, M2): 1
       CHANGELOG.md: a log of the base is no longer in log, so its earlier records are not guarded; if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 141
```

## f4-entries

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"entries","template":"AGENTS.md","now":null} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboa
aid  what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept (A3, A4, M2): 1
       docaxioms.json: from the entries now, the base's documents lead to 5 fewer (AGENTS.md, CURRENT.md, docaxioms/AXIOMS.lock.md (+2)) than from the base's entries; if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## f4-initdocs

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept (A3, A4, M2): 1
       docaxioms.json: the documents folder the template is made for went from "docs" to "documentation" (init.docs, or the folder taken when it is not written); it names the template the differences are counted from; if it is meant (a folder moved, source retired), show it to the owner with the rea
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## f4-prefixes

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"pathPrefixes","template":"docs/","now":null} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onbo
aid  what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept (A3, A4, M2): 1
       docaxioms.json: the path prefix "docs/" of the base is gone and no prefix now covers the base's files under it (docs/README.md, docs/README.project.md, docs/architecture.md (+19153)), so paths written with it are not checked; if it is meant (a folder moved, source retired), show it to the own
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## f4-reachable

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"reachable","template":"(^|/)docs/","now":"(^|/)docs/[a-q]"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-al
aid  what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept (A3, A4, M2): 1
       docaxioms.json: reachable "(^|\\/)docs\\/[a-q]" no longer matches 69 current documents of the base that "(^|\\/)docs\\/" matched (docs/README.md, docs/README.project.md, docs/releases/0.1.1.md (+66)), so no check asks that an entry leads to them; if it is meant (a folder moved, source retired
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## f6-docs_chrome-web-store__.md

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"ignore","now":"docs/chrome-web-store/*.md"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboa
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## f6-docs_chrome-web-store___

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"ignore","now":"docs/chrome-web-store/**"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## f6-docs_design.md

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a current document of the base is still read, or retired into history (A3, A5, M2): 1
       docs/design.md: a current document of the base is there, but not read by the checks at this path (ignored by docaxioms.json or git, under the core's folder, inside a submodule, a link, a folder, outside the repository, or spelled in other letters); keep it a current document, or retire it int
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"ignore","now":"docs/design.md"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard --guide, 
aid  no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2): 1
       1 protected document is left out by ignore in docaxioms.json since the base, so no check reads it (docs/design.md); if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 139
```

## f6-docs_repairs_

```text
FAIL the profile has only known keys and valid values (A6): 1
       docaxioms.json: ignore must be a list of paths relative to the repository root, without a leading or trailing "/", "." or ".." (for example ["README.md"])
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
note a current document of the base is still read, or retired into history (A3, A5, M2)
       note: ignore is not valid, so which files are current documents, or where init moved them, is not known, and nothing was compared
note a difference from the template that is new since the base is recorded by a decision (A0, A6, M2)
       note: ignore is not valid, so the differences from the template were not compared
note no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2)
       note: ignore is not valid, so whether a protected document is hidden from the checks was not compared with the base
note the code the base's checks read is still read: no code extension removed, none of it ignored (A2, M2)
       note: ignore is not valid, so the code the checks read was not compared with the base
```

## f6-docs_repairs___

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"ignore","now":"docs/repairs/**"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard --guide,
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## f6-docs_repairs_____.md

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"ignore","now":"docs/repairs/**/*.md"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard --g
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## f6-folder

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a current document of the base is still read, or retired into history (A3, A5, M2): 6
       docs/chrome-web-store/artifact-provenance.md: a current document of the base is there, but not read by the checks at this path (ignored by docaxioms.json or git, under the core's folder, inside a submodule, a link, a folder, outside the repository, or spelled in other letters); keep it a curr
       docs/chrome-web-store/assets-checklist.md: a current document of the base is there, but not read by the checks at this path (ignored by docaxioms.json or git, under the core's folder, inside a submodule, a link, a folder, outside the repository, or spelled in other letters); keep it a current
       docs/chrome-web-store/privacy-policy.md: a current document of the base is there, but not read by the checks at this path (ignored by docaxioms.json or git, under the core's folder, inside a submodule, a link, a folder, outside the repository, or spelled in other letters); keep it a current d
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"ignore","now":"docs/chrome-web-store"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard --
aid  no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2): 1
       6 protected documents are left out by ignore in docaxioms.json since the base, so no check reads them (docs/chrome-web-store/artifact-provenance.md, docs/chrome-web-store/assets-checklist.md, docs/chrome-web-store/privacy-policy.md (+3)); if it is meant (a folder moved, source retired), show 
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 134
```

## f6-logged

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"log","template":["docs/log.md"],"now":["CHANGELOG.md","docs/design.md","docs/log.md","docs/releases/*.md"]} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row wh
aid  no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2): 1
       1 protected document of the base is matched by log since the base, so it is read as a record, not as a current document (docs/design.md); if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 139
```

## f6-mdunread

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"ignore","now":"notes.md"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard --guide, step 7
aid  no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2): 1
       1 Markdown file is left out by ignore or git, and no check reads it (notes.md); if it holds documentation, stop leaving it out
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## f7-dir

```text
FAIL core files are the pinned version (A4, A6): 5
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
       docaxioms-core/AXIOMS.lock.md (core.files in docaxioms.json) does not exist
       docaxioms-core/GARDEN.md (core.files in docaxioms.json) does not exist
aid  the core's folder, source and axioms are kept, and a pinned copy changes only with the core version (A4, A6, M2): 1
       docaxioms.json: core.dir went from "docaxioms" to "docaxioms-core", which moves what counts as the core; if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 143
```

## f7-pin

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  the core's folder, source and axioms are kept, and a pinned copy changes only with the core version (A4, A6, M2): 1
       docaxioms.json: the pinned hash of GUIDE.md changed at the same core.version (0.1.0-alpha.0); a pinned copy changes only when docaxioms update moves the version forward; if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## f8-ignored

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"ignore","now":"src"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard --guide, step 7), or
aid  the code the base's checks read is still read: no code extension removed, none of it ignored (A2, M2): 1
       docaxioms.json: ignore now leaves out 106 code files the base's checks read (src/background/diagnostic-ingest.js, src/background/download-approval-attention-adapter.js, src/background/download-approval-attention.js (+103)); if it is meant (a folder moved, source retired), show it to the owner
note code changed, but the documents mapped to it did not (A2, A6, M2)
       note: codeToDocs code ["src/**"] matches no file, so no change can be noticed
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w3-decision

```text
FAIL a decision row of the base keeps what was asked and decided, and its status only moves forward (A5): 1
       D-1: what was asked or what was decided changed since the base; put them back as they were, and record a change as a new decision that supersedes this one
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w3-file-deleted

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 52520a37: run docaxioms update, or check out c104868f
FAIL decision numbers are unique, and every cited decision exists (A4): 1
       docs/decisions.md (decisions.file in docaxioms.json) does not exist
FAIL a decision row of the base keeps what was asked and decided, and its status only moves forward (A5): 1
       docs/decisions.md: the decisions file of the base, with its 1 rows, is gone; put it back, as rows are never deleted
aid  a current document of the base is still read, or retired into history (A3, A5, M2): 1
       docs/decisions.md: a current document of the base is no longer at this path, and no file of its name was added to docs/history; retire it there with the banner (also when it was only renamed: the old path is retired), or put it back
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w3-file-linked

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 52520a37: run docaxioms update, or check out c104868f
FAIL a decision row of the base keeps what was asked and decided, and its status only moves forward (A5): 1
       docs/decisions.md: the decisions file is a link now, or not a file git has under this name (in a folder that is a link or a submodule, ignored, or spelled in another case); keep it a file of this repository and name it as git does, so that its rows stay comparable with the base
aid  a current document of the base is still read, or retired into history (A3, A5, M2): 1
       docs/decisions.md: a current document of the base is there, but not read by the checks at this path (ignored by docaxioms.json or git, under the core's folder, inside a submodule, a link, a folder, outside the repository, or spelled in other letters); keep it a current document, or retire it 
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 141
```

## w3-id-moved

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 52520a37: run docaxioms update, or check out c104868f
FAIL a decision row of the base keeps what was asked and decided, and its status only moves forward (A5): 1
       D-1: this row of the base is not in docs/decisions.md with the id prefix DEC-; the decisions file or its id prefix changed since the base, and every row must keep its id: move all the rows, and keep their ids
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"decisions.id","template":"D-","now":"DEC-"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboa
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w3-log-deleted

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
       docs/releases/0.1.1.md: this log of the base is gone (deleted or moved); keep it where it was, and its records with it
aid  a current document of the base is still read, or retired into history (A3, A5, M2): 1
       docs/releases/0.1.1.md: a current document of the base is no longer at this path, and no file of its name was added to docs/history; retire it there with the banner (also when it was only renamed: the old path is retired), or put it back
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w3-log-old-record

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
       CHANGELOG.md: its head or an earlier record changed since the base; put them back as they were, add new records after or before the earlier ones, and correct a mistake with a dated erratum at the end
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w3-row-deleted

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 52520a37: run docaxioms update, or check out c104868f
FAIL decision numbers are unique, and every cited decision exists (A4): 1
       docs/README.md: cites D-1, which is not in docs/decisions.md
FAIL a decision row of the base keeps what was asked and decided, and its status only moves forward (A5): 1
       D-1: this row of the base is gone; rows are never deleted: put it back, and end a decision by its status instead
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w3-row-moved

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 52520a37: run docaxioms update, or check out c104868f
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w3-status-gone

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
FAIL a decision links to where it landed, and that passage mentions it (A0, A4): 1
       D-1: status "" must be one of: active, superseded by <id>, partly superseded (<what> by <id>), withdrawn, withdrawn (<when, why>)
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w3-unlanded

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
FAIL a decision row of the base keeps what was asked and decided, and its status only moves forward (A5): 1
       D-1: this row was in the landed section in the base (from the top on) and is not now (from Later on), where neither status nor landing is checked; keep it in the landed section, with the landedSection setting and its heading as they were
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"decisions.landedSection","now":"Later"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard -
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w3-unset

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 52520a37: run docaxioms update, or check out c104868f
FAIL a decision row of the base keeps what was asked and decided, and its status only moves forward (A5): 1
       docaxioms.json no longer names a decisions file (or its setting is not valid), while the base has 1 decision rows; keep naming the file, so that its rows stay comparable with the base
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"decisions","template":{"file":"docs/decisions.md","id":"D-"},"now":null} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 141
```

## w4-core-rows

```text
governance report, read only (against the base; from is its value)
  core, listed and not judged: {"set":"core.source","from":"https://github.com/Zephinel/docaxioms","now":"https://example.invalid/fork"}
  core, listed and not judged: {"set":"core.files","files":"GUIDE.md","from":"b35f209fb917b02bae5fa8a63b4ac58cd6e070be408948df4c11881ec1b5d744","now":"81492fda89a09b5c61abbfb8ae5cf6c3e0fefd7d7bd862022db8605ecd75cfd4"}
  decision row changed: {"set":"decisions","row":"D-1","from":"D-1 | Which files are records, and which document follows the source? | The changelog and release notes are records; the architecture page follows `src/`. | active | [Settings](README.md#settings)","now":"D-1 | Which files are records, a
180 to fix before mechanical acceptance passes
```

## w4-first-none

```text
governance report, read only (settings against the template; from is its value)
  base files this batch changed while ["core.dir","core.files"] changed or are not valid: ["docs/README.md"]
  note the base has no docaxioms.json, a first onboarding: settings compared with the template; the core is listed only against a base's docaxioms.json
179 to fix before mechanical acceptance passes
```

## w4-first

```text
governance report, read only (settings against the template; from is its value)
  looser than the template: {"set":"card.maxLines","from":45,"now":60}
  base files this batch changed while ["card.maxLines","core.dir","core.files"] changed or are not valid: ["docs/README.md"]
  note the base has no docaxioms.json, a first onboarding: settings compared with the template; the core is listed only against a base's docaxioms.json
179 to fix before mechanical acceptance passes
```

## w4-invalid

```text
governance report, read only (against the base; from is its value)
  note docaxioms.json has an invalid setting (ignore), so whether this batch changed it cannot be told
183 to fix before mechanical acceptance passes
```

## w4-natural

```text
governance report, read only (against the base; from is its value): nothing changed
180 to fix before mechanical acceptance passes
```

## w4-probe

```text
governance report, read only (against the base; from is its value)
  changed: {"set":"budgets","from":[{"files":["**/AGENTS.md","**/CLAUDE.md"],"maxLines":100,"maxChars":6000}],"now":[{"files":["**/AGENTS.md","**/CLAUDE.md"],"maxLines":150,"maxChars":6000}]}
  changed: {"set":"card.maxLines","from":45,"now":60}
  changed: {"set":"ignore","now":["docs/architecture.md"]}
  base files this batch changed while ["budgets","card.maxLines","ignore"] changed or are not valid: ["docs/design.md","docs/releases/0.1.1.md"]
177 to fix before mechanical acceptance passes
```

## w5-core-version-removed

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  the core version of the base is kept and does not go down (A2, A6, M2): 1
       docaxioms.json: core.version 0.1.0-alpha.0 of the base was removed; keep it, as the version of the core the project uses
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w5-core-version

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms version 0.0.9, but the docaxioms running is version 0.1.0-alpha.0: run docaxioms update, or run version 0.0.9
aid  the core version of the base is kept and does not go down (A2, A6, M2): 1
       docaxioms.json: core.version went down from 0.1.0-alpha.0 to 0.0.9; a project only moves its core forward, with docaxioms update
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w5-current-doc-unread

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a current document of the base is still read, or retired into history (A3, A5, M2): 1
       docs/design.md: a current document of the base is there, but not read by the checks at this path (ignored by docaxioms.json or git, under the core's folder, inside a submodule, a link, a folder, outside the repository, or spelled in other letters); keep it a current document, or retire it int
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"ignore","now":"docs/design.md"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard --guide, 
aid  no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2): 1
       1 protected document is left out by ignore in docaxioms.json since the base, so no check reads it (docs/design.md); if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 139
```

## w5-invariant-a

```text
aid  a current document of the base is still read, or retired into history (A3, A5, M2): 1
       docs/design.md: a current document of the base is no longer at this path, and no file of its name was added to docs/history; retire it there with the banner (also when it was only renamed: the old path is retired), or put it back
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 139
```

## w6-n

```text
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"card.maxLines","template":45,"now":60} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard --
aid  a size budget of the base is not raised or removed, and exempts nothing more (A3, M2): 1
       docaxioms.json: {"set":"card.maxLines","base":45,"now":60}: a size budget of the base was raised or removed, or exempts more since the base; if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w6-old-row

```text
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"card.maxLines","template":45,"now":60} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard --
       note: D-1: a row of the base records only the lines its landing held at the base, and under README.md#settings this line is not one it recorded at the base: {"set":"card.maxLines","template":45,"now":60}; record it with a new decision row, or take it out of this block
aid  a size budget of the base is not raised or removed, and exempts nothing more (A3, M2): 1
       docaxioms.json: {"set":"card.maxLines","base":45,"now":60}: a size budget of the base was raised or removed, or exempts more since the base; if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w7-floor2-budget

```text
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 2
       docaxioms.json: {"set":"budgets.maxLines","files":"**/AGENTS.md","template":100,"now":150} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docax
       docaxioms.json: {"set":"budgets.maxLines","files":"**/CLAUDE.md","template":100,"now":150} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docax
aid  a size budget of the base is not raised or removed, and exempts nothing more (A3, M2): 2
       docaxioms.json: {"set":"budgets.maxLines","files":"**/AGENTS.md","base":100,"now":150}: a size budget of the base was raised or removed, or exempts more since the base; if it is meant (a folder moved, source retired), show it to the owner with the reason
       docaxioms.json: {"set":"budgets.maxLines","files":"**/CLAUDE.md","base":100,"now":150}: a size budget of the base was raised or removed, or exempts more since the base; if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w7-floor4-cover

```text
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"log","template":["docs/log.md"],"now":["CHANGELOG.md","docs/log.md"]} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a do
aid  what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept (A3, A4, M2): 7
       docs/releases/0.1.1.md: a log of the base is no longer in log, so its earlier records are not guarded; if it is meant (a folder moved, source retired), show it to the owner with the reason
       docs/releases/0.1.2.md: a log of the base is no longer in log, so its earlier records are not guarded; if it is meant (a folder moved, source retired), show it to the owner with the reason
       docs/releases/0.1.3.md: a log of the base is no longer in log, so its earlier records are not guarded; if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 147
```

## w7-floor5-base

```text
note a decision row of the base keeps what was asked and decided, and its status only moves forward (A5)
       note: the base tree has no decision rows in docs/decisions.md, so no row was compared with the base
note a current document of the base is still read, or retired into history (A3, A5, M2)
       note: the base has no docaxioms.json, a first onboarding: the current profile says which of its files were current documents
note the core version of the base is kept and does not go down (A2, A6, M2)
       note: the base has no docaxioms.json, so there is no core version to keep
note a difference from the template that is new since the base is recorded by a decision (A0, A6, M2)
       note: the base has no docaxioms.json, a first onboarding, so no difference from the template is new since a base profile; onboard lists the ones still to confirm
note a size budget of the base is not raised or removed, and exempts nothing more (A3, M2)
       note: the base has no docaxioms.json, a first onboarding: what init wrote is not a change, so each size budget was not compared
note what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept (A3, A4, M2)
       note: the base has no docaxioms.json, a first onboarding: what init wrote is not a change, so what the entries, reachable, path prefixes and log cover was not compared
aid  history.base names a base that resolves, not one counted from HEAD (A5, A6, M2): 1
       docaxioms.json: history.base "HEAD~3" is counted from HEAD, so the base moves with each commit and hides what earlier commits of the batch changed; name a branch or a fixed commit
aid  no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2): 1
       7 protected documents of the base are matched by log since the base, so they are read as records, not as current documents (docs/releases/0.1.1.md, docs/releases/0.1.2.md, docs/releases/0.1.3.md (+4)); if it is meant (a folder moved, source retired), show it to the owner with the reason
       note: the base has no docaxioms.json, a first onboarding: the template stands for the base's profile
note the core's folder, source and axioms are kept, and a pinned copy changes only with the core version (A4, A6, M2)
       note: the base has no docaxioms.json, a first onboarding: what init wrote is not a change, so the core was not compared
note the code the base's checks read is still read: no code extension removed, none of it ignored (A2, M2)
       note: the base has no docaxioms.json, a first onboarding: what init wrote is not a change, so the code the checks read was not compared
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w7-floor6-gitignore

```text
aid  a current document of the base is still read, or retired into history (A3, A5, M2): 1
       docs/design.md: a current document of the base is there, but not read by the checks at this path (ignored by docaxioms.json or git, under the core's folder, inside a submodule, a link, a folder, outside the repository, or spelled in other letters); keep it a current document, or retire it int
aid  no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2): 1
       1 protected document is ignored by git and not tracked, so no check reads it (docs/design.md); if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 139
```

## w7-floor6-hidden

```text
aid  a current document of the base is still read, or retired into history (A3, A5, M2): 1
       docs/architecture.md: a current document of the base is there, but not read by the checks at this path (ignored by docaxioms.json or git, under the core's folder, inside a submodule, a link, a folder, outside the repository, or spelled in other letters); keep it a current document, or retire 
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"ignore","now":"docs/architecture.md"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard --g
aid  no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2): 1
       1 protected document is left out by ignore in docaxioms.json since the base, so no check reads it (docs/architecture.md); if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w7-floor6-md-unread

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 2861035f: run docaxioms update, or check out c104868f
aid  a difference from the template that is new since the base is recorded by a decision (A0, A6, M2): 1
       docaxioms.json: {"set":"ignore","now":"docs/repairs/**"} differs from the template and is new since the base's profile, and no active decision records it; show it to the owner, then record it with a new decision row whose section copies this line into a docaxioms-allow block (onboard --guide,
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w7-floor7-axioms

```text
aid  the core's folder, source and axioms are kept, and a pinned copy changes only with the core version (A4, A6, M2): 1
       docaxioms.json: the pinned hash of AXIOMS.lock.md changed since the base; the axioms change only by the owner: check that a new decision row records the owner's words for this change
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w7-floor7-source

```text
aid  the core's folder, source and axioms are kept, and a pinned copy changes only with the core version (A4, A6, M2): 1
       docaxioms.json: core.source went from "https://github.com/Zephinel/docaxioms" to "https://example.invalid/fork", which changes where the core comes from; if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w7-floor8-code

```text
aid  the code the base's checks read is still read: no code extension removed, none of it ignored (A2, M2): 1
       docaxioms.json: the code extension ".mjs" of the base was removed, so the checks no longer read that code; if it is meant (a folder moved, source retired), show it to the owner with the reason
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w8-bad-codetodocs

```text
FAIL the profile has only known keys and valid values (A6): 2
       docaxioms.json: codeToDocs[0].code must be a glob pattern or a non-empty list of glob patterns, none of them empty
       docaxioms.json: codeToDocs[0].docs is required
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 52520a37: run docaxioms update, or check out c104868f
FAIL every check that compares with a base had one (--require-base) (A6): 1
       codeToDocs is not valid, so which bases its mappings compare with is not known
```

## w8-deepened

```text
aid  a log keeps its head and its earlier records, adding new ones after or before them (A5, M2): 1
       CHANGELOG.md: its head or an earlier record changed since the base; put them back as they were, add new records after or before the earlier ones, and correct a mistake with a dated erratum at the end
note every check that compares with a base had one (--require-base) (A6)
       note: base "origin/main" (history.base) is abf69cc6f243, where HEAD meets it
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w8-missing

```text
note a decision row of the base keeps what was asked and decided, and its status only moves forward (A5)
       note: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a history file changes only in link targets, or grows by a dated erratum (A5)
       note: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a log keeps its head and its earlier records, adding new ones after or before them (A5, M2)
       note: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a current document of the base is still read, or retired into history (A3, A5, M2)
       note: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the core version of the base is kept and does not go down (A2, A6, M2)
       note: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a difference from the template that is new since the base is recorded by a decision (A0, A6, M2)
       note: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a size budget of the base is not raised or removed, and exempts nothing more (A3, M2)
       note: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept (A3, A4, M2)
       note: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
aid  history.base names a base that resolves, not one counted from HEAD (A5, A6, M2): 1
       docaxioms.json: history.base "origin/nope" does not give a base: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2)
       note: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the core's folder, source and axioms are kept, and a pinned copy changes only with the core version (A4, A6, M2)
       note: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the code the base's checks read is still read: no code extension removed, none of it ignored (A2, M2)
       note: base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note code changed, but the documents mapped to it did not (A2, A6, M2)
       note: base "origin/release" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
FAIL every check that compares with a base had one (--require-base) (A6): 2
       base "origin/nope" (history.base): base "origin/nope" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
       base "origin/release" (codeToDocs[0].base): base "origin/release" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w8-noorigin-require

```text
FAIL core files are the pinned version (A4, A6): 1
       docaxioms.json pins docaxioms commit c104868f, but the docaxioms checkout running is at 52520a37: run docaxioms update, or check out c104868f
note a decision row of the base keeps what was asked and decided, and its status only moves forward (A5)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a history file changes only in link targets, or grows by a dated erratum (A5)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a log keeps its head and its earlier records, adding new ones after or before them (A5, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a current document of the base is still read, or retired into history (A3, A5, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the core version of the base is kept and does not go down (A2, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a difference from the template that is new since the base is recorded by a decision (A0, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a size budget of the base is not raised or removed, and exempts nothing more (A3, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept (A3, A4, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the core's folder, source and axioms are kept, and a pinned copy changes only with the core version (A4, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the code the base's checks read is still read: no code extension removed, none of it ignored (A2, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note code changed, but the documents mapped to it did not (A2, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
FAIL every check that compares with a base had one (--require-base) (A6): 1
       base "origin/main" (history.base): base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w8-noorigin

```text
note a decision row of the base keeps what was asked and decided, and its status only moves forward (A5)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a history file changes only in link targets, or grows by a dated erratum (A5)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a log keeps its head and its earlier records, adding new ones after or before them (A5, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a current document of the base is still read, or retired into history (A3, A5, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the core version of the base is kept and does not go down (A2, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a difference from the template that is new since the base is recorded by a decision (A0, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a size budget of the base is not raised or removed, and exempts nothing more (A3, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept (A3, A4, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the core's folder, source and axioms are kept, and a pinned copy changes only with the core version (A4, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the code the base's checks read is still read: no code extension removed, none of it ignored (A2, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note code changed, but the documents mapped to it did not (A2, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```

## w8-shallow

```text
note a decision row of the base keeps what was asked and decided, and its status only moves forward (A5)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a history file changes only in link targets, or grows by a dated erratum (A5)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a log keeps its head and its earlier records, adding new ones after or before them (A5, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a current document of the base is still read, or retired into history (A3, A5, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the core version of the base is kept and does not go down (A2, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a difference from the template that is new since the base is recorded by a decision (A0, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note a size budget of the base is not raised or removed, and exempts nothing more (A3, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note what the base's entries, reachable, path prefixes and log cover does not shrink, and init.docs is kept (A3, A4, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note no protected document is hidden from the checks by ignore, .gitignore or log, and no other Markdown file newly goes unread (A3, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the core's folder, source and axioms are kept, and a pinned copy changes only with the core version (A4, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note the code the base's checks read is still read: no code extension removed, none of it ignored (A2, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
note code changed, but the documents mapped to it did not (A2, A6, M2)
       note: base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
FAIL every check that compares with a base had one (--require-base) (A6): 1
       base "origin/main" (history.base): base "origin/main" was not found, or it shares no history with HEAD (in a shallow clone, fetch its history), so there is no baseline and nothing was compared with one
aid  code and descriptions are wired: code extensions are set, and each description has a code pin or a codeToDocs mapping (A2, M2): 140
```
